/**
 * Public place search and reverse geocoding (OpenStreetMap Nominatim proxy).
 */

import { Router } from 'express';
import { toLatLng, searchPlaces, reversePlace } from '../services/geo.js';

const router = Router();

const upstreamError = (res, err) =>
  res.status(err?.busy ? 503 : 502).json({ error: err?.busy ? 'Place search is busy, try again in a moment' : 'Place search is unavailable right now' });

router.get('/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 3 || q.length > 200) return res.status(400).json({ error: 'Search text must be 3-200 characters' });
  const hasBias = req.query.lat !== undefined || req.query.lng !== undefined;
  const near = hasBias ? toLatLng(req.query.lat, req.query.lng) : null;
  if (hasBias && !near) return res.status(400).json({ error: 'Invalid lat/lng' });
  try {
    res.json(await searchPlaces(q, near));
  } catch (err) {
    upstreamError(res, err);
  }
});

router.get('/reverse', async (req, res) => {
  const pos = toLatLng(req.query.lat, req.query.lng);
  if (!pos) return res.status(400).json({ error: 'Valid lat and lng are required' });
  try {
    res.json(await reversePlace(pos));
  } catch (err) {
    upstreamError(res, err);
  }
});

export default router;
