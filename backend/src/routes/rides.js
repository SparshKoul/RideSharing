/**
 * Rides routes - backed by Supabase.
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';
import { checkTransition, DRIVER_ACTIVE } from '../services/rideRules.js';

const router = Router();

// Riders may push their own ride through the lifecycle with `simulate: true` (demo without a driver).
// Set ALLOW_RIDER_SIMULATION=false to require a real driver for every step.
const ALLOW_SIMULATION = process.env.ALLOW_RIDER_SIMULATION !== 'false';

const fetchRide = async (id) => {
  const { data, error } = await supabase.from('rides').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
};

/** Who can see a ride: its rider, its driver, or any driver while it is still looking for one. */
const canView = (ride, user) =>
  ride.rider_id === user.id ||
  (user.role === 'driver' && (ride.driver_id === user.id || ride.status === 'searching'));

/** Attach location / category / driver objects so the UI can render rides directly. */
const enrichRides = async (rows) => {
  if (!rows || rows.length === 0) return [];

  const riderIds = [...new Set(rows.map((r) => r.rider_id).filter(Boolean))];
  const [locationsRes, categoriesRes, driversRes, ridersRes] = await Promise.all([
    supabase.from('locations').select('*'),
    supabase.from('categories').select('*'),
    supabase.from('drivers').select('id, name, phone, rating, vehicle_jsonb, trips_completed'),
    supabase.from('users').select('id, full_name, email').in('id', riderIds),
  ]);
  // Only the rider's display name leaves the server, never their email.
  const riderNames = Object.fromEntries(
    (ridersRes.data || []).map((u) => [u.id, u.full_name || u.email?.split('@')[0] || 'Rider'])
  );

  const byId = (list) =>
    Object.fromEntries((list || []).map((item) => [item.id, item]));

  const locations = byId(locationsRes.data);
  const categories = byId(categoriesRes.data);
  const drivers = byId(driversRes.data);

  return rows.map((ride) => ({
    ...ride,
    pickup: locations[ride.pickup_location_id] || null,
    destination: locations[ride.destination_location_id] || null,
    category: categories[ride.category_id] || null,
    assignedDriver: drivers[ride.driver_id] || null,
    riderName: riderNames[ride.rider_id] || 'Rider',
  }));
};

// List rides: riders get their own; drivers get open requests plus the trips they took.
router.get('/', authenticate, async (req, res) => {
  try {
    let query = supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(100);
    query =
      req.user.role === 'driver'
        ? query.or(`status.eq.searching,driver_id.eq.${req.user.id}`)
        : query.eq('rider_id', req.user.id);

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to retrieve rides' });
    res.json(await enrichRides(data));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Single ride
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('rides')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to retrieve ride' });
    if (!data || !canView(data, req.user)) return res.status(404).json({ error: 'Ride not found' });

    const [ride] = await enrichRides([data]);
    res.json(ride);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Book a ride
router.post('/book', authenticate, async (req, res) => {
  const { pickupLocationId, destinationLocationId, categoryId } = req.body;
  if (!pickupLocationId || !destinationLocationId || !categoryId) {
    return res.status(400).json({ error: 'Pickup, destination, and category required' });
  }
  if (pickupLocationId === destinationLocationId) {
    return res.status(400).json({ error: "Pickup and destination can't be the same place" });
  }
  try {
    const { data: live } = await supabase
      .from('rides')
      .select('id')
      .eq('rider_id', req.user.id)
      .in('status', ['searching', ...DRIVER_ACTIVE])
      .limit(1);
    if (live?.length) {
      return res.status(409).json({ error: 'You already have a ride in progress', rideId: live[0].id });
    }

    const [metricRes, categoryRes] = await Promise.all([
      supabase
        .from('route_metrics')
        .select('distance_km, duration_mins')
        .eq('pickup_id', pickupLocationId)
        .eq('destination_id', destinationLocationId)
        .maybeSingle(),
      supabase
        .from('categories')
        .select('base_fare, rate_per_km, rate_per_min')
        .eq('id', categoryId)
        .maybeSingle(),
    ]);

    const distanceKm = Number(metricRes.data?.distance_km) || 0;
    const durationMins = Number(metricRes.data?.duration_mins) || 0;
    const cat = categoryRes.data || {};
    const finalFare = Math.round(
      (Number(cat.base_fare) || 0) +
        distanceKm * (Number(cat.rate_per_km) || 0) +
        durationMins * (Number(cat.rate_per_min) || 0)
    );
    const driverEarnings = Math.round(finalFare * 0.82);

    const { data, error } = await supabase
      .from('rides')
      .insert({
        rider_id: req.user.id,
        driver_id: null,
        pickup_location_id: pickupLocationId,
        destination_location_id: destinationLocationId,
        category_id: categoryId,
        status: 'searching',
        created_by: req.user.id,
        estimated_fare: finalFare,
        final_fare: null,
        driver_earnings: driverEarnings,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to book ride' });
    }

    const [ride] = await enrichRides([data]);
    res.status(201).json(ride);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

/** Apply a lifecycle change after checking the rules; responds with the enriched ride. */
const applyTransition = async (req, res, status, extraUpdates = {}) => {
  const ride = await fetchRide(req.params.id);
  const denied = checkTransition({
    ride,
    user: req.user,
    status,
    otp: req.body.otp,
    simulate: req.body.simulate === true,
    allowSimulation: ALLOW_SIMULATION,
  });
  if (denied) return res.status(denied.code).json({ error: denied.error });

  const now = new Date().toISOString();
  const updates = { status, updated_at: now, ...extraUpdates };
  if (status === 'completed') {
    updates.completed_at = now;
    updates.final_fare = ride.estimated_fare;
  }
  // Only a rider simulating the demo may pick the driver; real drivers use /accept.
  if (status === 'driver_assigned') updates.driver_id = req.body.driverId || null;

  // Conditional on the status we checked, so two concurrent updates can't both win.
  const { data, error } = await supabase
    .from('rides')
    .update(updates)
    .eq('id', ride.id)
    .eq('status', ride.status)
    .select('*')
    .maybeSingle();
  if (error) return res.status(500).json({ error: 'Failed to update ride' });
  if (!data) return res.status(409).json({ error: 'This ride was just updated by someone else. Refresh and try again.' });

  if (status === 'completed' && data.driver_id) {
    const { data: drv } = await supabase.from('drivers').select('trips_completed').eq('id', data.driver_id).maybeSingle();
    if (drv) await supabase.from('drivers').update({ trips_completed: (drv.trips_completed || 0) + 1 }).eq('id', data.driver_id);
  }

  const [enriched] = await enrichRides([data]);
  return res.json(enriched);
};

// Move a ride to its next status (driver steps, rider cancel, or rider demo simulation)
router.post('/:id/status', authenticate, async (req, res) => {
  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'Status required' });
  try {
    return await applyTransition(req, res, status);
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Driver takes an open request. First driver wins; others get 409.
router.post('/:id/accept', authenticate, async (req, res) => {
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Only drivers can accept rides' });
  try {
    const { data: busy } = await supabase
      .from('rides')
      .select('id')
      .eq('driver_id', req.user.id)
      .in('status', DRIVER_ACTIVE)
      .limit(1);
    if (busy?.length) return res.status(409).json({ error: 'Finish your current trip before accepting another' });

    const { data, error } = await supabase
      .from('rides')
      .update({ status: 'driver_assigned', driver_id: req.user.id, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('status', 'searching')
      .is('driver_id', null)
      .select('*')
      .maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to accept ride' });
    if (!data) return res.status(409).json({ error: 'This request is no longer available' });

    const [ride] = await enrichRides([data]);
    return res.json(ride);
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Driver completes the trip (kept for older clients; same rules as /status completed)
router.post('/:id/driverComplete', authenticate, async (req, res) => {
  try {
    return await applyTransition(req, res, 'completed');
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Rider rates their own completed ride
router.post('/:id/rate', authenticate, async (req, res) => {
  const rating = Number(req.body.rating);
  const { feedback } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5' });
  }
  try {
    const ride = await fetchRide(req.params.id);
    if (!ride || ride.rider_id !== req.user.id) return res.status(404).json({ error: 'Ride not found' });
    if (ride.status !== 'completed') return res.status(409).json({ error: 'Only completed rides can be rated' });

    const { data, error } = await supabase
      .from('rides')
      .update({ rating, rating_feedback: feedback ? String(feedback).slice(0, 500) : null, updated_at: new Date().toISOString() })
      .eq('id', ride.id)
      .select('*')
      .maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to save rating' });

    const [enriched] = await enrichRides(data ? [data] : []);
    return res.json(enriched || { message: 'Rating saved' });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
