/**
 * Drivers routes - uses Supabase client
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';
import { CATEGORY_SLUGS } from '../services/rideRules.js';
import { toLatLng } from '../services/geo.js';
import { invalidateDrivers, sendToUser } from '../services/events.js';
import { enrichRides, withoutOtp } from '../services/rideView.js';

const router = Router();

// Public driver profile fields only; emails stay private.
// Phone is kept so a rider can call their assigned driver.
const PUBLIC_FIELDS = 'id, name, phone, rating, vehicle_jsonb, trips_completed';

// List drivers (signed-in users only)
router.get('/', authenticate, async (_req, res) => {
  try {
    const { data, error } = await supabase
      .from('drivers')
      .select(PUBLIC_FIELDS)
      .order('rating', { ascending: false });
    if (error) return res.status(500).json({ error: 'Failed to retrieve drivers' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// The signed-in driver's own profile
router.get('/me', authenticate, async (req, res) => {
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Drivers only' });
  try {
    const { data, error } = await supabase.from('drivers').select('*').eq('id', req.user.id).maybeSingle();
    if (error) return res.status(500).json({ error: 'Failed to retrieve profile' });
    if (!data) return res.status(404).json({ error: 'Driver profile not found' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

const driversOnly = (req, res, next) =>
  req.user.role === 'driver' ? next() : res.status(403).json({ error: 'Drivers only' });

/** Trimmed string within `max` chars; undefined when absent; throws a message when invalid. */
const text = (value, label, max, { min = 0, pattern } = {}) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new Error(`${label} must be text`);
  const v = value.trim();
  if (v.length < min || v.length > max) throw new Error(`${label} must be ${min ? `${min}-` : 'up to '}${max} characters`);
  if (pattern && v && !pattern.test(v)) throw new Error(`${label} is not valid`);
  return v;
};

const updateProfile = async (id, updates) => {
  const { data, error } = await supabase
    .from('drivers')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data;
};

// Edit own name / phone / vehicle
router.patch('/me', authenticate, driversOnly, async (req, res) => {
  const body = req.body || {};
  const updates = {};
  let vehicle;
  try {
    updates.name = text(body.name, 'Name', 80, { min: 1 });
    updates.phone = text(body.phone, 'Phone', 20, { pattern: /^\+?[\d\s-]{6,20}$/ });
    if (body.vehicle !== undefined) {
      if (!body.vehicle || typeof body.vehicle !== 'object') throw new Error('Vehicle details are not valid');
      const v = body.vehicle;
      if (v.category !== undefined && !CATEGORY_SLUGS.includes(v.category)) throw new Error('Choose a valid vehicle category');
      vehicle = {
        category: v.category,
        model: text(v.model, 'Vehicle model', 60),
        plateNumber: text(v.plateNumber, 'Plate number', 20),
        color: text(v.color, 'Vehicle colour', 30),
      };
    }
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);

  try {
    const { data: current } = await supabase.from('drivers').select('vehicle_jsonb').eq('id', req.user.id).maybeSingle();
    if (!current) return res.status(404).json({ error: 'Driver profile not found' });
    if (vehicle) {
      const defined = Object.fromEntries(Object.entries(vehicle).filter(([, val]) => val !== undefined));
      updates.vehicle_jsonb = { ...(current.vehicle_jsonb || {}), ...defined };
    }
    if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'Nothing to update' });
    const data = await updateProfile(req.user.id, updates);
    invalidateDrivers();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

/** Push every open request for the driver's vehicle category to that driver. */
const pushOpenRequests = async (driver) => {
  const slug = driver.vehicle_jsonb?.category;
  if (!CATEGORY_SLUGS.includes(slug)) return;
  const { data: category } = await supabase.from('categories').select('id').eq('slug', slug).maybeSingle();
  if (!category) return;
  const { data: rows } = await supabase
    .from('rides')
    .select('*')
    .eq('status', 'searching')
    .eq('category_id', category.id)
    .order('created_at', { ascending: false })
    .limit(20);
  for (const ride of await enrichRides(rows || [])) sendToUser(driver.id, 'request', withoutOtp(ride));
};

// Go online / offline, optionally with the current position
router.post('/me/status', authenticate, driversOnly, async (req, res) => {
  const { online, lat, lng } = req.body || {};
  if (typeof online !== 'boolean') return res.status(400).json({ error: 'online must be true or false' });
  const hasPos = lat !== undefined || lng !== undefined;
  const pos = hasPos ? toLatLng(lat, lng) : null;
  if (hasPos && !pos) return res.status(400).json({ error: 'Valid lat and lng are required' });

  try {
    const updates = { is_online: online, last_seen_at: new Date().toISOString() };
    if (pos) Object.assign(updates, { last_lat: pos.lat, last_lng: pos.lng });
    const data = await updateProfile(req.user.id, updates);
    if (!data) return res.status(404).json({ error: 'Driver profile not found' });
    invalidateDrivers();
    if (online) pushOpenRequests(data).catch((err) => console.error('[drivers] request push failed:', err?.message));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

export default router;
