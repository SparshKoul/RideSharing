/**
 * Payments routes - uses Supabase client
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';

const router = Router();
const METHODS = new Set(['upi', 'card', 'cash', 'wallet']);

// Record the (simulated) payment for the rider's own completed ride.
// The amount always comes from the ride, never from the client.
router.post('/process', authenticate, async (req, res) => {
  const { rideId, method } = req.body;
  if (!rideId) return res.status(400).json({ error: 'rideId required' });
  const payMethod = String(method || 'upi').toLowerCase();
  if (!METHODS.has(payMethod)) return res.status(400).json({ error: 'Unsupported payment method' });

  try {
    const { data: ride, error: rideError } = await supabase
      .from('rides')
      .select('id, rider_id, status, final_fare, estimated_fare')
      .eq('id', rideId)
      .maybeSingle();
    if (rideError) return res.status(500).json({ error: 'Failed to load ride' });
    if (!ride || ride.rider_id !== req.user.id) return res.status(404).json({ error: 'Ride not found' });
    if (ride.status !== 'completed') return res.status(409).json({ error: 'Only completed rides can be paid' });

    const { data: existing } = await supabase
      .from('payments')
      .select('id, amount, status')
      .eq('ride_id', ride.id)
      .eq('status', 'succeeded')
      .maybeSingle();
    if (existing) return res.json(existing);

    const { data, error } = await supabase
      .from('payments')
      .insert({
        ride_id: ride.id,
        amount: ride.final_fare ?? ride.estimated_fare,
        currency: 'INR',
        method: payMethod,
        status: 'succeeded',
      })
      .select('id, amount, status')
      .single();
    if (error) return res.status(500).json({ error: 'Failed to process payment' });
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
