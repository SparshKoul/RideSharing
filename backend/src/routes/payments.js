/**
 * Payments routes: Razorpay orders and signature verification for online-paid rides.
 * Amounts always come from the ride row, never from the client.
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import supabase from '../utils/db.js';
import { razorpayConfig, createOrder, verifySignature } from '../services/razorpay.js';
import { publishRide } from '../services/rideView.js';

const router = Router();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 100;

/** The caller's completed, online-paid ride, or { code, error }. */
const payableRide = async (rideId, user) => {
  if (!UUID_RE.test(String(rideId))) return { code: 400, error: 'A valid rideId is required' };
  const { data: ride, error } = await supabase.from('rides').select('*').eq('id', rideId).maybeSingle();
  if (error) throw error;
  if (!ride || ride.rider_id !== user.id) return { code: 404, error: 'Ride not found' };
  if (ride.status !== 'completed') return { code: 409, error: 'Only completed rides can be paid' };
  if (ride.payment_status === 'paid') return { code: 409, error: 'This ride is already paid' };
  if (ride.payment_method === 'cash') return { code: 409, error: 'This ride is paid in cash to the driver' };
  return { ride };
};

router.post('/order', authenticate, async (req, res) => {
  const keys = razorpayConfig();
  if (keys.error) return res.status(503).json({ error: keys.error });
  try {
    const { ride, code, error } = await payableRide(req.body?.rideId, req.user);
    if (!ride) return res.status(code).json({ error });

    const rupees = Number(ride.final_fare ?? ride.estimated_fare);
    const amount = Math.round(rupees * 100);
    if (!Number.isFinite(amount) || amount < 100) return res.status(409).json({ error: 'This ride has no amount to pay' });

    const [{ data: pending }, { data: payer }] = await Promise.all([
      supabase
        .from('payments')
        .select('provider_order_id, amount')
        .eq('ride_id', ride.id)
        .eq('provider', 'razorpay')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from('users').select('full_name, email').eq('id', req.user.id).maybeSingle(),
    ]);

    let orderId = pending && Math.round(Number(pending.amount) * 100) === amount ? pending.provider_order_id : null;
    if (!orderId) {
      let order;
      try {
        order = await createOrder(keys, { amount, receipt: `ride_${ride.id.slice(0, 8)}`, notes: { ride_id: ride.id } });
      } catch (err) {
        console.error('[payments] order create failed:', err?.message);
        return res.status(502).json({ error: 'Could not start the payment. Please try again.' });
      }
      const { error: insertError } = await supabase.from('payments').insert({
        ride_id: ride.id,
        amount: rupees,
        currency: 'INR',
        method: ride.payment_method,
        status: 'pending',
        provider: 'razorpay',
        provider_order_id: order.id,
      });
      if (insertError) return res.status(500).json({ error: 'Failed to start payment' });
      orderId = order.id;
    }

    res.json({
      keyId: keys.keyId,
      orderId,
      amount,
      currency: 'INR',
      name: 'RideEzz',
      description: `Ride payment #${ride.id.slice(0, 8)}`,
      prefill: { name: payer?.full_name || '', email: payer?.email || req.user.email || '' },
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/verify', authenticate, async (req, res) => {
  const keys = razorpayConfig();
  if (keys.error) return res.status(503).json({ error: keys.error });
  const { rideId, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
  if (!UUID_RE.test(String(rideId)) || !isId(orderId) || !isId(paymentId) || !isId(signature)) {
    return res.status(400).json({ error: 'Payment details are missing' });
  }
  try {
    const { data: ride, error: rideError } = await supabase.from('rides').select('*').eq('id', rideId).maybeSingle();
    if (rideError) throw rideError;
    if (!ride || ride.rider_id !== req.user.id) return res.status(404).json({ error: 'Ride not found' });

    const { data: payment } = await supabase
      .from('payments')
      .select('id, status')
      .eq('provider_order_id', orderId)
      .eq('ride_id', ride.id)
      .maybeSingle();
    if (!payment) return res.status(404).json({ error: 'Payment order not found' });
    if (!verifySignature({ orderId, paymentId, signature, secret: keys.keySecret })) {
      return res.status(400).json({ error: 'Payment verification failed' });
    }

    const now = new Date().toISOString();
    if (payment.status !== 'succeeded') {
      const { error } = await supabase
        .from('payments')
        .update({ status: 'succeeded', provider_payment_id: paymentId, updated_at: now })
        .eq('id', payment.id);
      if (error) return res.status(500).json({ error: 'Failed to record payment' });
    }
    const { data: updated, error } = await supabase
      .from('rides')
      .update({ payment_status: 'paid', updated_at: now })
      .eq('id', ride.id)
      .select('*')
      .maybeSingle();
    if (error || !updated) return res.status(500).json({ error: 'Failed to record payment' });

    res.json(await publishRide(updated, req.user));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
