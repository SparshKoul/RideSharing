// Run with: node --test src/services/  (no network: only the pure helpers are exercised)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toLatLng, haversineKm, isSamePlace, fallbackRoute, fareFor, driverEarningsFor, toPlace } from './geo.js';

const amritsar = { lat: 31.634, lng: 74.8723 };
const jalandhar = { lat: 31.326, lng: 75.5762 };

test('coordinates are validated and coerced', () => {
  assert.deepEqual(toLatLng('31.5', '74.8'), { lat: 31.5, lng: 74.8 });
  assert.equal(toLatLng('', '74'), null);
  assert.equal(toLatLng(undefined, 10), null);
  assert.equal(toLatLng(91, 0), null);
  assert.equal(toLatLng(0, -181), null);
  assert.equal(toLatLng('abc', 1), null);
  assert.deepEqual(toLatLng(0, 0), { lat: 0, lng: 0 });
});

test('haversine distance is about right', () => {
  const km = haversineKm(amritsar, jalandhar);
  assert.ok(km > 70 && km < 80, `got ${km}`);
  assert.equal(haversineKm(amritsar, amritsar), 0);
});

test('points under 100 m apart are the same place', () => {
  assert.equal(isSamePlace(amritsar, { lat: amritsar.lat + 0.0005, lng: amritsar.lng }), true); // ~55 m
  assert.equal(isSamePlace(amritsar, { lat: amritsar.lat + 0.002, lng: amritsar.lng }), false); // ~220 m
});

test('fallback route: straight line x1.3 at 25 km/h, flagged as estimated', () => {
  const r = fallbackRoute(amritsar, jalandhar);
  const expectedKm = Math.round(haversineKm(amritsar, jalandhar) * 1.3 * 10) / 10;
  assert.equal(r.distanceKm, expectedKm);
  assert.equal(r.durationMins, Math.round((expectedKm / 25) * 60));
  assert.equal(r.estimated, true);
  assert.deepEqual(r.geometry, [[amritsar.lat, amritsar.lng], [jalandhar.lat, jalandhar.lng]]);
  assert.equal(fallbackRoute(amritsar, amritsar).durationMins, 1);
});

test('fare and driver earnings', () => {
  const economy = { base_fare: 40, rate_per_km: '12', rate_per_min: 1.5 };
  assert.equal(fareFor(economy, 10, 20), 190);
  assert.equal(fareFor(economy, 3.3, 7), Math.round(40 + 3.3 * 12 + 7 * 1.5));
  assert.equal(fareFor(null, 10, 10), 0);
  assert.equal(driverEarningsFor(190), 156);
});

test('nominatim rows become Places', () => {
  const place = toPlace({ osm_type: 'way', osm_id: 42, lat: '31.62', lon: '74.87', name: 'Golden Temple', display_name: 'Golden Temple, Amritsar, Punjab, India' });
  assert.deepEqual(place, { id: 'osm:W42', name: 'Golden Temple', address: 'Golden Temple, Amritsar, Punjab, India', lat: 31.62, lng: 74.87 });
  assert.equal(toPlace({ osm_type: 'node', osm_id: 1, lat: '1', lon: '2', name: '', display_name: 'Street 5, Town' }).name, 'Street 5');
});
