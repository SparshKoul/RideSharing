/**
 * Analytics routes - uses Supabase client. Every response is scoped to the signed-in user.
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';

const router = Router();

const ownRides = (user) =>
  user.role === 'driver'
    ? supabase.from('rides').select('*').eq('driver_id', user.id)
    : supabase.from('rides').select('*').eq('rider_id', user.id);

// Earnings summary for the signed-in driver
router.get('/earnings', authenticate, async (req, res) => {
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Drivers only' });
  try {
    const { data, error } = await ownRides(req.user).eq('status', 'completed');
    if (error) return res.status(500).json({ error: 'Failed to retrieve earnings' });
    const today = new Date().toDateString();
    const total = data.reduce((sum, r) => sum + Number(r.driver_earnings || 0), 0);
    const todayTotal = data
      .filter((r) => r.completed_at && new Date(r.completed_at).toDateString() === today)
      .reduce((sum, r) => sum + Number(r.driver_earnings || 0), 0);
    res.json({ trips: data.length, total, today: todayTotal });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Trip history for the signed-in rider or driver
router.get('/trips', authenticate, async (req, res) => {
  try {
    const { data, error } = await ownRides(req.user).order('created_at', { ascending: false }).limit(200);
    if (error) return res.status(500).json({ error: 'Failed to retrieve rides' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
