// Run with: node --test src/services/rideRules.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkTransition,
  ridePin,
  tripPin,
  pinMatches,
  matchesCategory,
  canDriverSee,
  acceptDenied,
  CATEGORY_SLUGS,
} from './rideRules.js';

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
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: rider, status: 'driver_arriving', simulate: true, allowSimulation: true }), null);
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: rider, status: 'driver_arriving', simulate: true, allowSimulation: false }).code, 403);
  // Simulation is off unless explicitly allowed.
  assert.equal(checkTransition({ ride: ride('driver_assigned'), user: rider, status: 'driver_arriving', simulate: true }).code, 403);
});

test('PIN is a stable 4-digit string', () => {
  assert.match(ridePin('57819b5a-83d1-49ec-a3ad-6bf5dad6fbaa'), /^\d{4}$/);
  assert.equal(ridePin('x'), ridePin('x'));
});

test('stored otp wins over the legacy derived PIN', () => {
  const withOtp = ride('driver_arriving', { otp: '4821' });
  assert.equal(tripPin(withOtp), '4821');
  assert.equal(checkTransition({ ride: withOtp, user: driver, status: 'in_progress', otp: '4821' }), null);
  const legacy = ridePin('ride-abc');
  if (legacy !== '4821') assert.equal(checkTransition({ ride: withOtp, user: driver, status: 'in_progress', otp: legacy }).code, 422);
  assert.equal(pinMatches(ride('driver_arriving', { otp: null }), legacy), true);
  assert.equal(pinMatches(withOtp, undefined), false);
});

test('drivers only see open requests while online in a matching vehicle', () => {
  const open = ride('searching', { driver_id: null });
  const online = { id: 'driver-2', is_online: true, vehicle_jsonb: { category: 'economy' } };
  assert.equal(matchesCategory(online, 'economy'), true);
  assert.equal(matchesCategory(online, 'xl'), false);
  assert.equal(matchesCategory({ vehicle_jsonb: null }, 'economy'), false);
  assert.equal(matchesCategory(online, null), false);
  assert.equal(canDriverSee(open, online, 'economy'), true);
  assert.equal(canDriverSee(open, online, 'comfort'), false);
  assert.equal(canDriverSee(open, { ...online, is_online: false }, 'economy'), false);
  // Own trips stay visible regardless of presence or category.
  assert.equal(canDriverSee(ride('in_progress'), { id: driver.id, is_online: false }, 'xl'), true);
  assert.equal(canDriverSee(ride('driver_assigned'), online, 'economy'), false);
});

test('accept rules: online, matching category, still open', () => {
  const open = ride('searching', { driver_id: null });
  const online = { id: 'driver-2', is_online: true, vehicle_jsonb: { category: 'economy' } };
  assert.equal(acceptDenied(open, online, 'economy'), null);
  assert.equal(acceptDenied(open, { ...online, is_online: false }, 'economy').code, 409);
  assert.equal(acceptDenied(open, online, 'black').code, 403);
  assert.equal(acceptDenied(open, null, 'economy').code, 403);
  assert.equal(acceptDenied(ride('driver_assigned'), online, 'economy').code, 409);
  assert.deepEqual(CATEGORY_SLUGS, ['moto', 'economy', 'comfort', 'xl', 'electric', 'black']);
});
