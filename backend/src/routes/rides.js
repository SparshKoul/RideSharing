/**
 * Rides routes: quote, book, dispatch to drivers, trip lifecycle, live location, cash settlement.
 */

import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';
import { checkTransition, DRIVER_ACTIVE, CATEGORY_SLUGS, canDriverSee, acceptDenied } from '../services/rideRules.js';
import { toLatLng, isSamePlace, routeBetween, fareFor, driverEarningsFor } from '../services/geo.js';
import { enrichRides, enrichOne, forViewer, publishRide, announceRequest, closeRequest } from '../services/rideView.js';

const router = Router();

// Riders may push their own ride through the lifecycle with `simulate: true` (testing without a driver).
// Off unless ALLOW_RIDER_SIMULATION=true.
const ALLOW_SIMULATION = process.env.ALLOW_RIDER_SIMULATION === 'true';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAYMENT_METHODS = new Set(['upi', 'card', 'cash']);
const CATEGORY_FIELDS = 'id, slug, name, base_fare, rate_per_km, rate_per_min, capacity';
const RACE_ERROR = 'This ride was just updated by someone else. Refresh and try again.';

/** Wrap a handler so unexpected errors become a 500 without leaking details. */
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(`[rides] ${req.method} ${req.path}:`, err?.message);
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
  }
};

// Background pushes must never fail the request that triggered them.
const quietly = (promise) => Promise.resolve(promise).catch((err) => console.error('[rides] event push failed:', err?.message));

const fetchRide = async (id) => {
  if (!UUID_RE.test(String(id))) return null;
  const { data, error } = await supabase.from('rides').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
};

const fetchDriver = async (id) => {
  const { data, error } = await supabase.from('drivers').select('id, is_online, vehicle_jsonb').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
};

/** Category by uuid or slug; null when unknown. */
const findCategory = async (ref) => {
  const key = String(ref ?? '');
  const column = UUID_RE.test(key) ? 'id' : CATEGORY_SLUGS.includes(key) ? 'slug' : null;
  if (!column) return null;
  const { data, error } = await supabase.from('categories').select(CATEGORY_FIELDS).eq(column, key).maybeSingle();
  if (error) throw error;
  return data;
};

const slugOf = async (categoryId) => {
  const { data } = await supabase.from('categories').select('slug').eq('id', categoryId).maybeSingle();
  return data?.slug ?? null;
};

/** Validate a client Place; coordinates are required, text is trimmed and capped. */
const parsePlace = (p) => {
  if (!p || typeof p !== 'object') return null;
  const pos = toLatLng(p.lat, p.lng);
  if (!pos) return null;
  const address = typeof p.address === 'string' ? p.address.trim().slice(0, 300) : '';
  const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 120) : address.split(',')[0] || 'Pinned location';
  return { name, address, ...pos };
};

/** Older clients book with fixed location ids; turn those rows into Places. */
const legacyPlaces = async (pickupId, destinationId) => {
  if (!UUID_RE.test(String(pickupId)) || !UUID_RE.test(String(destinationId))) return [null, null];
  const { data, error } = await supabase.from('locations').select('*').in('id', [pickupId, destinationId]);
  if (error) throw error;
  const find = (id) => {
    const loc = (data || []).find((l) => l.id === id);
    return loc && parsePlace(loc);
  };
  return [find(pickupId), find(destinationId)];
};

// Public price check. Registered before the /:id routes.
router.post(
  '/quote',
  handle(async (req, res) => {
    const from = toLatLng(req.body?.pickup?.lat, req.body?.pickup?.lng);
    const to = toLatLng(req.body?.destination?.lat, req.body?.destination?.lng);
    if (!from || !to) return res.status(400).json({ error: 'Valid pickup and destination coordinates are required' });
    if (isSamePlace(from, to)) return res.status(400).json({ error: "Pickup and destination can't be the same place" });

    const [route, cats] = await Promise.all([
      routeBetween(from, to),
      supabase.from('categories').select(CATEGORY_FIELDS).order('base_fare', { ascending: true }),
    ]);
    if (cats.error) return res.status(500).json({ error: 'Failed to load ride categories' });

    res.json({
      ...route,
      options: (cats.data || []).map((c) => ({
        categoryId: c.id,
        slug: c.slug,
        name: c.name,
        capacity: c.capacity,
        fare: fareFor(c, route.distanceKm, route.durationMins),
      })),
    });
  })
);

// Riders: their own rides. Drivers: their trips plus open requests for their vehicle while online.
router.get(
  '/',
  authenticate,
  handle(async (req, res) => {
    let query = supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(100);
    if (req.user.role === 'driver') {
      const driver = await fetchDriver(req.user.id);
      const slug = driver?.vehicle_jsonb?.category;
      let filter = `driver_id.eq.${req.user.id}`;
      if (driver?.is_online && CATEGORY_SLUGS.includes(slug)) {
        const category = await findCategory(slug);
        if (category) filter += `,and(status.eq.searching,category_id.eq.${category.id})`;
      }
      query = query.or(filter);
    } else {
      query = query.eq('rider_id', req.user.id);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to retrieve rides' });
    res.json((await enrichRides(data)).map((ride) => forViewer(ride, req.user)));
  })
);

router.get(
  '/:id',
  authenticate,
  handle(async (req, res) => {
    const row = await fetchRide(req.params.id);
    let allowed = Boolean(row) && row.rider_id === req.user.id;
    if (row && !allowed && req.user.role === 'driver') {
      const [driver, slug] = await Promise.all([fetchDriver(req.user.id), slugOf(row.category_id)]);
      allowed = canDriverSee(row, driver ?? { id: req.user.id }, slug);
    }
    if (!allowed) return res.status(404).json({ error: 'Ride not found' });
    res.json(await enrichOne(row, req.user));
  })
);

router.post(
  '/book',
  authenticate,
  handle(async (req, res) => {
    if (req.user.role === 'driver') return res.status(403).json({ error: 'Switch to a rider account to book a ride' });
    const body = req.body || {};

    let pickup;
    let destination;
    let legacyIds = null;
    if (body.pickup || body.destination) {
      pickup = parsePlace(body.pickup);
      destination = parsePlace(body.destination);
    } else if (body.pickupLocationId && body.destinationLocationId) {
      legacyIds = { pickup: body.pickupLocationId, destination: body.destinationLocationId };
      [pickup, destination] = await legacyPlaces(legacyIds.pickup, legacyIds.destination);
    }
    if (!pickup || !destination) return res.status(400).json({ error: 'Valid pickup and destination are required' });
    if (isSamePlace(pickup, destination)) {
      return res.status(400).json({ error: "Pickup and destination can't be the same place" });
    }

    const paymentMethod = body.paymentMethod === undefined ? 'upi' : String(body.paymentMethod).toLowerCase();
    if (!PAYMENT_METHODS.has(paymentMethod)) return res.status(400).json({ error: 'Payment method must be upi, card or cash' });

    const category = await findCategory(body.categoryId);
    if (!category) return res.status(400).json({ error: 'Choose a valid ride category' });

    const { data: live } = await supabase
      .from('rides')
      .select('id')
      .eq('rider_id', req.user.id)
      .in('status', ['searching', ...DRIVER_ACTIVE])
      .limit(1);
    if (live?.length) return res.status(409).json({ error: 'You already have a ride in progress', rideId: live[0].id });

    // Distance, time and fare are always recomputed here; client numbers are ignored.
    const route = await routeBetween(pickup, destination);
    const fare = fareFor(category, route.distanceKm, route.durationMins);

    const { data, error } = await supabase
      .from('rides')
      .insert({
        rider_id: req.user.id,
        driver_id: null,
        created_by: req.user.id,
        category_id: category.id,
        status: 'searching',
        pickup_location_id: legacyIds?.pickup ?? null,
        destination_location_id: legacyIds?.destination ?? null,
        pickup_name: pickup.name,
        pickup_address: pickup.address,
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        destination_name: destination.name,
        destination_address: destination.address,
        destination_lat: destination.lat,
        destination_lng: destination.lng,
        distance_km: route.distanceKm,
        duration_mins: route.durationMins,
        route_geometry: route.geometry,
        otp: String(randomInt(0, 10000)).padStart(4, '0'),
        estimated_fare: fare,
        final_fare: null,
        driver_earnings: driverEarningsFor(fare),
        payment_method: paymentMethod,
        payment_status: 'unpaid',
      })
      .select('*')
      .single();
    if (error || !data) return res.status(500).json({ error: 'Failed to book ride' });

    const ride = await publishRide(data, req.user);
    quietly(announceRequest(ride));
    res.status(201).json(ride);
  })
);

/** Apply a lifecycle change after checking the rules; responds with the enriched ride. */
const applyTransition = async (req, res, status) => {
  const ride = await fetchRide(req.params.id);
  const denied = checkTransition({
    ride,
    user: req.user,
    status,
    otp: req.body?.otp,
    simulate: req.body?.simulate === true,
    allowSimulation: ALLOW_SIMULATION,
  });
  if (denied) return res.status(denied.code).json({ error: denied.error });

  const now = new Date().toISOString();
  const updates = { status, updated_at: now };
  if (status === 'completed') {
    updates.completed_at = now;
    updates.final_fare = ride.estimated_fare;
  }
  // Only a rider simulating may pick the driver; real drivers use /accept.
  if (status === 'driver_assigned') updates.driver_id = UUID_RE.test(String(req.body?.driverId)) ? req.body.driverId : null;

  // Conditional on the status we checked, so two concurrent updates can't both win.
  const { data, error } = await supabase
    .from('rides')
    .update(updates)
    .eq('id', ride.id)
    .eq('status', ride.status)
    .select('*')
    .maybeSingle();
  if (error) return res.status(500).json({ error: 'Failed to update ride' });
  if (!data) return res.status(409).json({ error: RACE_ERROR });

  if (status === 'completed' && data.driver_id) {
    const { data: drv } = await supabase.from('drivers').select('trips_completed').eq('id', data.driver_id).maybeSingle();
    if (drv) await supabase.from('drivers').update({ trips_completed: (drv.trips_completed || 0) + 1 }).eq('id', data.driver_id);
  }

  const enriched = await publishRide(data, req.user);
  if (ride.status === 'searching') quietly(closeRequest(enriched));
  return res.json(enriched);
};

router.post(
  '/:id/status',
  authenticate,
  handle(async (req, res) => {
    const { status } = req.body || {};
    if (!status || typeof status !== 'string') return res.status(400).json({ error: 'Status required' });
    return applyTransition(req, res, status);
  })
);

// Driver takes an open request. First driver wins; others get 409.
router.post(
  '/:id/accept',
  authenticate,
  handle(async (req, res) => {
    if (req.user.role !== 'driver') return res.status(403).json({ error: 'Only drivers can accept rides' });
    const row = await fetchRide(req.params.id);
    if (!row) return res.status(404).json({ error: 'Ride not found' });

    const [driver, slug] = await Promise.all([fetchDriver(req.user.id), slugOf(row.category_id)]);
    const denied = acceptDenied(row, driver, slug);
    if (denied) return res.status(denied.code).json({ error: denied.error });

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
      .eq('id', row.id)
      .eq('status', 'searching')
      .is('driver_id', null)
      .select('*')
      .maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to accept ride' });
    if (!data) return res.status(409).json({ error: 'This request is no longer available' });

    const ride = await publishRide(data, req.user);
    quietly(closeRequest(ride, req.user.id));
    return res.json(ride);
  })
);

// Assigned driver shares their position during the trip.
router.post(
  '/:id/location',
  authenticate,
  handle(async (req, res) => {
    const pos = toLatLng(req.body?.lat, req.body?.lng);
    if (!pos) return res.status(400).json({ error: 'Valid lat and lng are required' });
    const row = await fetchRide(req.params.id);
    if (!row || req.user.role !== 'driver' || row.driver_id !== req.user.id) {
      return res.status(404).json({ error: 'Ride not found' });
    }
    if (!DRIVER_ACTIVE.includes(row.status)) return res.status(409).json({ error: 'Location is only shared during an active trip' });

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('rides')
      .update({ driver_lat: pos.lat, driver_lng: pos.lng, driver_location_at: now })
      .eq('id', row.id)
      .eq('driver_id', req.user.id)
      .in('status', DRIVER_ACTIVE)
      .select('*')
      .maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to save location' });
    if (!data) return res.status(409).json({ error: 'Location is only shared during an active trip' });
    await supabase.from('drivers').update({ last_lat: pos.lat, last_lng: pos.lng, last_seen_at: now }).eq('id', req.user.id);

    res.json(await publishRide(data, req.user, { riderOnly: true }));
  })
);

// Assigned driver confirms the rider paid in cash.
router.post(
  '/:id/cash-collected',
  authenticate,
  handle(async (req, res) => {
    const row = await fetchRide(req.params.id);
    if (!row || req.user.role !== 'driver' || row.driver_id !== req.user.id) {
      return res.status(404).json({ error: 'Ride not found' });
    }
    if (row.status !== 'completed') return res.status(409).json({ error: 'Collect cash after the trip is completed' });
    if (row.payment_method !== 'cash') return res.status(409).json({ error: 'This ride is paid online, not in cash' });
    if (row.payment_status === 'paid') return res.json(await enrichOne(row, req.user));

    // Flip the ride first (conditionally) so a double tap can't create two payment rows.
    const { data, error } = await supabase
      .from('rides')
      .update({ payment_status: 'paid', updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .eq('payment_status', 'unpaid')
      .select('*')
      .maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to record payment' });
    if (!data) return res.json(await enrichOne(await fetchRide(row.id), req.user));

    const { error: payError } = await supabase.from('payments').insert({
      ride_id: row.id,
      amount: row.final_fare ?? row.estimated_fare,
      currency: 'INR',
      method: 'cash',
      status: 'succeeded',
      provider: 'cash',
    });
    if (payError) {
      await supabase.from('rides').update({ payment_status: 'unpaid' }).eq('id', row.id);
      return res.status(500).json({ error: 'Failed to record payment' });
    }

    res.json(await publishRide(data, req.user));
  })
);

// Driver completes the trip (kept for older clients; same rules as /status completed)
router.post(
  '/:id/driverComplete',
  authenticate,
  handle((req, res) => applyTransition(req, res, 'completed'))
);

// Rider rates their own completed ride
router.post(
  '/:id/rate',
  authenticate,
  handle(async (req, res) => {
    const rating = Number(req.body?.rating);
    const feedback = req.body?.feedback;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }
    const ride = await fetchRide(req.params.id);
    if (!ride || ride.rider_id !== req.user.id) return res.status(404).json({ error: 'Ride not found' });
    if (ride.status !== 'completed') return res.status(409).json({ error: 'Only completed rides can be rated' });

    const { data, error } = await supabase
      .from('rides')
      .update({
        rating,
        rating_feedback: feedback ? String(feedback).slice(0, 500) : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ride.id)
      .select('*')
      .maybeSingle();
    if (error || !data) return res.status(500).json({ error: 'Failed to save rating' });

    res.json(await publishRide(data, req.user));
  })
);

export default router;
