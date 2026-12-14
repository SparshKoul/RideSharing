/**
 * Razorpay (test or live mode) over its REST API, without the SDK.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const NOT_CONFIGURED = 'Online payments are not configured yet';
export const LIVE_DISABLED =
  'Live Razorpay keys are disabled. Use rzp_test_ keys for development, or set RAZORPAY_ALLOW_LIVE=true in production.';

/** { keyId, keySecret } when payments may run, otherwise { error } for a 503. Live keys need an explicit opt-in. */
export const razorpayConfig = (env = process.env) => {
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return { error: NOT_CONFIGURED };
  if (keyId.startsWith('rzp_live_') && env.RAZORPAY_ALLOW_LIVE !== 'true') return { error: LIVE_DISABLED };
  return { keyId, keySecret };
};

/** Checkout signature = HMAC-SHA256(`order_id|payment_id`, key secret) as hex. */
export const verifySignature = ({ orderId, paymentId, signature, secret }) => {
  if (![orderId, paymentId, signature, secret].every((s) => typeof s === 'string' && s.length > 0)) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/** Create an order; `amount` is in paise. Throws on any non-2xx (without echoing credentials). */
export const createOrder = async ({ keyId, keySecret }, { amount, receipt, notes }) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount, currency: 'INR', receipt, notes }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Razorpay order failed with HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};
