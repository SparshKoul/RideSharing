# RideEzz API contract (v2: real dispatch)

Base URL: `/api`. JSON in/out. Auth: `Authorization: Bearer <JWT>` (from `/auth/login`), JWT payload `{ id, email, name, role }`.
Errors: non-2xx with `{ "error": "<human readable message>" }` — the frontend shows this text to the user.
Database changes: `backend/migrations/0007_real_dispatch.sql` (run manually in Supabase).

## Shared shapes

`Place` = `{ name: string, address: string, lat: number, lng: number }`

`Ride` (what every ride endpoint and event returns, built by `enrichRides`):
```
{
  id, status,                      // searching | driver_assigned | driver_arriving | in_progress | completed | cancelled
  rider_id, driver_id, riderName,
  pickup: Place, destination: Place,
  category: { id(uuid), slug, name, base_fare, rate_per_km, rate_per_min, capacity },
  distance_km, duration_mins,
  route_geometry: [[lat, lng], ...] | null,   // road path for the map
  estimated_fare, final_fare, driver_earnings,
  payment_method: 'upi'|'card'|'cash', payment_status: 'unpaid'|'paid',
  otp: '4821' | undefined,         // ONLY included when the caller is the ride's rider
  driver_location: { lat, lng, at } | null,
  assignedDriver: { id, name, phone, rating, vehicle_jsonb, trips_completed } | null,
  rating, rating_feedback, cancellation_reason,
  created_at, updated_at, completed_at
}
```
Legacy rides (booked against fixed `locations`) get `pickup`/`destination` from the location rows.
If `ride.otp` is null (legacy), the PIN check falls back to `ridePin(ride.id)` from `services/rideRules.js`.

Category slugs: `moto, economy, comfort, xl, electric, black` (same as frontend `RIDE_CATEGORIES[].id`).
Driver vehicle category = `drivers.vehicle_jsonb.category` (one of the slugs).

## Geo (public, rate limited)

| Method | Path | Body / query | Response |
|---|---|---|---|
| GET | `/geo/search?q=<text>&lat=&lng=` | `q` ≥ 3 chars; `lat/lng` optional bias | `Place[]` (max 6, `id` = `osm:<type><id>`) |
| GET | `/geo/reverse?lat=&lng=` | | `Place` |
| POST | `/rides/quote` | `{ pickup: {lat,lng}, destination: {lat,lng} }` | `{ distanceKm, durationMins, geometry: [[lat,lng]...], estimated: bool, options: [{ categoryId, slug, name, capacity, fare }] }` |

Backend proxies OpenStreetMap: Nominatim (`https://nominatim.openstreetmap.org`, `format=jsonv2`, `countrycodes=in`) and OSRM (`https://router.project-osrm.org/route/v1/driving/...?overview=simplified&geometries=geojson`).
Nominatim policy: identify with `User-Agent` (env `GEO_USER_AGENT`, default `RideEzz/1.0`), max ~1 request/second (serialize + cache 10 min).
If OSRM fails: straight-line distance × 1.3, 25 km/h, `estimated: true`, `geometry` = the two points.
Fare = `round(base_fare + distanceKm * rate_per_km + durationMins * rate_per_min)`; driver earnings = `round(fare * 0.82)`.

## Rides

| Method | Path | Who | Body | Notes |
|---|---|---|---|---|
| GET | `/rides` | any | | rider → own rides; driver → own assigned rides + `searching` rides whose category matches the driver's vehicle, only while the driver is online |
| GET | `/rides/:id` | rider/assigned driver/matching online driver for `searching` | | 404 otherwise |
| POST | `/rides/quote` | public | see Geo | |
| POST | `/rides/book` | rider | `{ pickup: Place, destination: Place, categoryId: uuid\|slug, paymentMethod: 'upi'\|'card'\|'cash' }` | server recomputes route + fare (never trusts client numbers), stores a random 4-digit `otp` (`crypto.randomInt`), 409 if rider already has a live ride, 400 if pickup ≈ destination (< 100 m). Notifies matching online drivers. |
| POST | `/rides/:id/accept` | driver | | must be online, vehicle category = ride category, no other active trip; first driver wins (409 otherwise) |
| POST | `/rides/:id/status` | rider/assigned driver | `{ status, otp? }` | rules in `services/rideRules.js`; `in_progress` requires the stored PIN; `completed` sets `final_fare` |
| POST | `/rides/:id/location` | assigned driver | `{ lat, lng }` | only while `driver_assigned`/`driver_arriving`/`in_progress`; stores `driver_lat/lng/location_at`, pushes `ride` event to the rider |
| POST | `/rides/:id/cash-collected` | assigned driver | | ride `completed` + `payment_method = cash` → payments row (succeeded, cash) and `payment_status = paid` |
| POST | `/rides/:id/rate` | rider | `{ rating 1-5, feedback? }` | completed rides only |

Rider simulation (`simulate: true`) is OFF unless `ALLOW_RIDER_SIMULATION=true`.

## Drivers

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/drivers` | | public driver fields list (auth) |
| GET | `/drivers/me` | | full own profile incl. `is_online`, `vehicle_jsonb`, `last_lat/lng` |
| PATCH | `/drivers/me` | `{ name?, phone?, vehicle?: { category(slug), model, plateNumber, color } }` | updated profile |
| POST | `/drivers/me/status` | `{ online: bool, lat?, lng? }` | updated profile; going online pushes currently open matching requests as `request` events |

A driver whose event stream disconnects and does not reconnect within 60 s is set offline.

## Live events (Server-Sent Events)

`GET /api/events?token=<JWT>` → `text/event-stream` (token in query because `EventSource` can't send headers). Comment heartbeat every 25 s.

| event | data | sent to |
|---|---|---|
| `ride` | `Ride` (otp only for the rider) | the ride's rider and assigned driver on every change |
| `request` | `Ride` (no otp) | online drivers whose vehicle category matches, when a ride is booked (or when a driver goes online and requests are open) |
| `request_closed` | `{ id }` | those drivers when the request is accepted by someone else or cancelled |

Frontend keeps a slow fallback poll of `GET /rides` (every 20 s) in case the stream drops.

## Payments (Razorpay, test mode)

Env: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`. If missing, payment endpoints return 503 `{ error: 'Online payments are not configured yet' }`.

| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| POST | `/payments/order` | rider | `{ rideId }` | ride must be the caller's, `completed`, `unpaid`, method `upi`/`card`. Creates a Razorpay order (REST `POST https://api.razorpay.com/v1/orders`, Basic auth, amount in paise) and a `payments` row (`pending`, `provider='razorpay'`, `provider_order_id`). → `{ keyId, orderId, amount, currency, name, description, prefill: { name, email } }` |
| POST | `/payments/verify` | rider | `{ rideId, razorpay_order_id, razorpay_payment_id, razorpay_signature }` | HMAC-SHA256(`order_id|payment_id`, key secret), timing-safe compare → payment `succeeded`, ride `payment_status = paid`, `ride` event. 400 on bad signature. |

Frontend loads `https://checkout.razorpay.com/v1/checkout.js` on demand and opens `new Razorpay({ key, order_id, amount, currency, name, description, prefill, handler })`.
Cash rides: the rider sees "Pay ₹X in cash"; the driver taps "Cash collected".
