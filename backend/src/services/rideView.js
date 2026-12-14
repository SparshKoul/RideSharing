/**
 * Turns ride rows into the API `Ride` shape and pushes them to the right people.
 */

import supabase from '../utils/db.js';
import { tripPin } from './rideRules.js';
import { sendToUser, sendToMatchingDrivers } from './events.js';

const byId = (list) => Object.fromEntries((list || []).map((item) => [item.id, item]));
const unique = (values) => [...new Set(values.filter(Boolean))];
const numOrNull = (v) => (v === null || v === undefined ? null : Number(v));

/** Place from the ride's own columns, or from the legacy fixed location row. */
const placeOf = (ride, prefix, legacy) => {
  if (ride[`${prefix}_lat`] !== null && ride[`${prefix}_lat`] !== undefined) {
    return {
      name: ride[`${prefix}_name`] || '',
      address: ride[`${prefix}_address`] || '',
      lat: Number(ride[`${prefix}_lat`]),
      lng: Number(ride[`${prefix}_lng`]),
    };
  }
  return legacy ? { name: legacy.name, address: legacy.address, lat: legacy.lat, lng: legacy.lng } : null;
};

/** Full Ride objects including `otp`; call forViewer() before sending one to anybody. */
export const enrichRides = async (rows) => {
  if (!rows || rows.length === 0) return [];

  const legacyLocationIds = unique(
    rows.flatMap((r) => [r.pickup_lat == null && r.pickup_location_id, r.destination_lat == null && r.destination_location_id])
  );
  const driverIds = unique(rows.map((r) => r.driver_id));
  const [locationsRes, categoriesRes, driversRes, ridersRes] = await Promise.all([
    legacyLocationIds.length ? supabase.from('locations').select('*').in('id', legacyLocationIds) : { data: [] },
    supabase.from('categories').select('id, slug, name, base_fare, rate_per_km, rate_per_min, capacity'),
    driverIds.length
      ? supabase.from('drivers').select('id, name, phone, rating, vehicle_jsonb, trips_completed').in('id', driverIds)
      : { data: [] },
    supabase.from('users').select('id, full_name, email').in('id', unique(rows.map((r) => r.rider_id))),
  ]);
  // Only the rider's display name leaves the server, never their email.
  const riderNames = Object.fromEntries(
    (ridersRes.data || []).map((u) => [u.id, u.full_name || u.email?.split('@')[0] || 'Rider'])
  );
  const locations = byId(locationsRes.data);
  const categories = byId(categoriesRes.data);
  const drivers = byId(driversRes.data);

  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    rider_id: r.rider_id,
    driver_id: r.driver_id,
    riderName: riderNames[r.rider_id] || 'Rider',
    pickup: placeOf(r, 'pickup', locations[r.pickup_location_id]),
    destination: placeOf(r, 'destination', locations[r.destination_location_id]),
    category: categories[r.category_id] || null,
    distance_km: numOrNull(r.distance_km),
    duration_mins: numOrNull(r.duration_mins),
    route_geometry: r.route_geometry ?? null,
    estimated_fare: numOrNull(r.estimated_fare),
    final_fare: numOrNull(r.final_fare),
    driver_earnings: numOrNull(r.driver_earnings),
    payment_method: r.payment_method || 'upi',
    payment_status: r.payment_status || 'unpaid',
    otp: tripPin(r),
    driver_location:
      r.driver_lat != null && r.driver_lng != null ? { lat: r.driver_lat, lng: r.driver_lng, at: r.driver_location_at } : null,
    assignedDriver: drivers[r.driver_id] || null,
    rating: r.rating ?? null,
    rating_feedback: r.rating_feedback ?? null,
    cancellation_reason: r.cancellation_reason ?? null,
    created_at: r.created_at,
    updated_at: r.updated_at,
    completed_at: r.completed_at ?? null,
  }));
};

export const withoutOtp = ({ otp, ...rest }) => rest;

/** The trip PIN is only ever shown to the ride's own rider. */
export const forViewer = (ride, user) => (ride.rider_id === user.id ? ride : withoutOtp(ride));

export const enrichOne = async (row, user) => {
  const [ride] = await enrichRides([row]);
  return forViewer(ride, user);
};

/**
 * Push `row` as a `ride` event to its rider (and assigned driver unless riderOnly).
 * Returns the enriched ride shaped for `viewer`.
 */
export const publishRide = async (row, viewer, { riderOnly = false } = {}) => {
  const [ride] = await enrichRides([row]);
  sendToUser(ride.rider_id, 'ride', ride);
  if (ride.driver_id && !riderOnly) sendToUser(ride.driver_id, 'ride', withoutOtp(ride));
  return forViewer(ride, viewer);
};

/** New open request → matching online drivers. */
export const announceRequest = (ride) =>
  sendToMatchingDrivers(ride.category?.slug, 'request', withoutOtp(ride));

/** Request taken or cancelled → remove it from the other matching drivers' lists. */
export const closeRequest = (ride, exceptDriverId = null) =>
  sendToMatchingDrivers(ride.category?.slug, 'request_closed', { id: ride.id }, exceptDriverId);
