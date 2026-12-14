/**
 * Drivers routes - uses Supabase client
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';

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

export default router;
