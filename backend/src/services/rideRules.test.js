// Run with: node --test src/services/rideRules.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTransition, ridePin } from './rideRules.js';

const rider = { id: 'rider-1', role: 'rider' };
const driver = { id: 'driver-1', role: 'driver' };
const otherDriver = { id: 'driver-2', role: 'driver' };
const ride = (status, extra = {}) => ({ id: 'ride-abc', rider_id: rider.id, driver_id: driver.id, status, ...extra });

test('assigned driver walks the happy path', () => {
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: driver, status: 'driver_arriving' }), null);
  assert.equal(checkTransition({ ride: ride('driver_arriving'), user: driver, status: 'in_progress', otp: ridePin('ride-abc') }), null);
  assert.equal(checkTransition({ ride: ride('in_progress'), user: driver, status: 'completed' }), null);
});

test('wrong PIN blocks the trip start', () => {
  const pin = ridePin('ride-abc');
  const wrong = pin === '0000' ? '1111' : '0000';
  assert.equal(checkTransition({ ride: ride('driver_arriving'), user: driver, status: 'in_progress', otp: wrong }).code, 422);
});

test('other drivers and skipped steps are rejected', () => {
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: otherDriver, status: 'driver_arriving' }).code, 403);
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: driver, status: 'completed' }).code, 409);
  assert.equal(checkTransition({ ride: ride('searching', { driver_id: null }), user: driver, status: 'driver_assigned' }).code, 403);
});

test('rider can cancel early but not mid-trip; simulation only for the owner', () => {
  assert.equal(checkTransition({ ride: ride('searching'), user: rider, status: 'cancelled' }), null);
  assert.equal(checkTransition({ ride: ride('in_progress'), user: rider, status: 'cancelled' }).code, 409);
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: rider, status: 'driver_arriving' }).code, 403);
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: rider, status: 'driver_arriving', simulate: true }), null);
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: rider, status: 'driver_arriving', simulate: true, allowSimulation: false }).code, 403);
});

test('PIN is a stable 4-digit string', () => {
  assert.match(ridePin('57819b5a-83d1-49ec-a3ad-6bf5dad6fbaa'), /^\d{4}$/);
  assert.equal(ridePin('x'), ridePin('x'));
});
