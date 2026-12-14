// Run with: node --test src/services/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifySignature, razorpayConfig, NOT_CONFIGURED, LIVE_DISABLED } from './razorpay.js';

test('live keys are refused unless RAZORPAY_ALLOW_LIVE=true', () => {
  const live = { RAZORPAY_KEY_ID: 'rzp_live_FAKE', RAZORPAY_KEY_SECRET: 'fake' };
  assert.deepEqual(razorpayConfig(live), { error: LIVE_DISABLED });
  assert.deepEqual(razorpayConfig({ ...live, RAZORPAY_ALLOW_LIVE: 'false' }), { error: LIVE_DISABLED });
  assert.deepEqual(razorpayConfig({ ...live, RAZORPAY_ALLOW_LIVE: 'true' }), { keyId: 'rzp_live_FAKE', keySecret: 'fake' });
  assert.deepEqual(razorpayConfig({ RAZORPAY_KEY_ID: 'rzp_test_FAKE', RAZORPAY_KEY_SECRET: 'fake' }), { keyId: 'rzp_test_FAKE', keySecret: 'fake' });
  assert.deepEqual(razorpayConfig({ RAZORPAY_KEY_ID: 'rzp_test_FAKE' }), { error: NOT_CONFIGURED });
  assert.deepEqual(razorpayConfig({}), { error: NOT_CONFIGURED });
});

const secret = 'test_secret_not_real';
const orderId = 'order_ABC123';
const paymentId = 'pay_XYZ789';
const sign = (o, p, s = secret) => createHmac('sha256', s).update(`${o}|${p}`).digest('hex');

test('accepts a valid checkout signature', () => {
  assert.equal(verifySignature({ orderId, paymentId, signature: sign(orderId, paymentId), secret }), true);
});

test('rejects tampered ids, wrong secret, and malformed signatures', () => {
  const good = sign(orderId, paymentId);
  assert.equal(verifySignature({ orderId: 'order_OTHER', paymentId, signature: good, secret }), false);
  assert.equal(verifySignature({ orderId, paymentId: 'pay_OTHER', signature: good, secret }), false);
  assert.equal(verifySignature({ orderId, paymentId, signature: sign(orderId, paymentId, 'other'), secret }), false);
  assert.equal(verifySignature({ orderId, paymentId, signature: good.slice(0, 10), secret }), false);
  assert.equal(verifySignature({ orderId, paymentId, signature: '', secret }), false);
  assert.equal(verifySignature({ orderId, paymentId, signature: good, secret: undefined }), false);
  assert.equal(verifySignature({ orderId, paymentId, signature: 123, secret }), false);
});
