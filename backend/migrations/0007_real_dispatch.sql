-- ============================================================
-- 0007: real dispatch
--   * rides at any address (coordinates + road distance stored on the ride)
--   * random trip PIN stored per ride
--   * driver presence (online/offline) and live location
--   * payment method / status on rides, Razorpay ids on payments
--   * stable category slugs used to match riders with drivers
-- Safe to run more than once. Run it in the Supabase SQL editor.
-- ============================================================

-- Categories: stable slugs (frontend ids)
ALTER TABLE categories ADD COLUMN IF NOT EXISTS slug TEXT;
UPDATE categories SET slug = 'moto'     WHERE id = '20000000-0000-0000-0000-000000000001' AND slug IS NULL;
UPDATE categories SET slug = 'economy'  WHERE id = '20000000-0000-0000-0000-000000000002' AND slug IS NULL;
UPDATE categories SET slug = 'comfort'  WHERE id = '20000000-0000-0000-0000-000000000003' AND slug IS NULL;
UPDATE categories SET slug = 'xl'       WHERE id = '20000000-0000-0000-0000-000000000004' AND slug IS NULL;
UPDATE categories SET slug = 'electric' WHERE id = '20000000-0000-0000-0000-000000000005' AND slug IS NULL;
UPDATE categories SET slug = 'black'    WHERE id = '20000000-0000-0000-0000-000000000006' AND slug IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);

-- Rides: any address, stored route, PIN, live driver location, payment state
ALTER TABLE rides ALTER COLUMN pickup_location_id DROP NOT NULL;
ALTER TABLE rides ALTER COLUMN destination_location_id DROP NOT NULL;

ALTER TABLE rides
  ADD COLUMN IF NOT EXISTS pickup_name         TEXT,
  ADD COLUMN IF NOT EXISTS pickup_address      TEXT,
  ADD COLUMN IF NOT EXISTS pickup_lat          DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS pickup_lng          DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS destination_name    TEXT,
  ADD COLUMN IF NOT EXISTS destination_address TEXT,
  ADD COLUMN IF NOT EXISTS destination_lat     DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS destination_lng     DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS distance_km         NUMERIC,
  ADD COLUMN IF NOT EXISTS duration_mins       NUMERIC,
  ADD COLUMN IF NOT EXISTS route_geometry      JSONB,
  ADD COLUMN IF NOT EXISTS otp                 TEXT,
  ADD COLUMN IF NOT EXISTS driver_lat          DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS driver_lng          DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS driver_location_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_method      TEXT NOT NULL DEFAULT 'upi',
  ADD COLUMN IF NOT EXISTS payment_status      TEXT NOT NULL DEFAULT 'unpaid';

DO $$ BEGIN
  ALTER TABLE rides ADD CONSTRAINT rides_payment_method_check CHECK (payment_method IN ('upi', 'card', 'cash'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE rides ADD CONSTRAINT rides_payment_status_check CHECK (payment_status IN ('unpaid', 'paid'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Backfill address/coordinates/distance for rides booked against the fixed locations
UPDATE rides r SET pickup_name = l.name, pickup_address = l.address, pickup_lat = l.lat, pickup_lng = l.lng
FROM locations l WHERE r.pickup_location_id = l.id AND r.pickup_lat IS NULL;
UPDATE rides r SET destination_name = l.name, destination_address = l.address, destination_lat = l.lat, destination_lng = l.lng
FROM locations l WHERE r.destination_location_id = l.id AND r.destination_lat IS NULL;
UPDATE rides r SET distance_km = m.distance_km, duration_mins = m.duration_mins
FROM route_metrics m
WHERE m.pickup_id = r.pickup_location_id AND m.destination_id = r.destination_location_id AND r.distance_km IS NULL;
-- Trips finished before this migration had no payment tracking: treat them as settled.
UPDATE rides SET payment_status = 'paid' WHERE status = 'completed' AND payment_status = 'unpaid';

CREATE INDEX IF NOT EXISTS idx_rides_driver ON rides(driver_id);

-- Drivers: presence and last known position
ALTER TABLE drivers
  ADD COLUMN IF NOT EXISTS is_online    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_lat     DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS last_lng     DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

-- Payments: provider references (Razorpay)
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS provider            TEXT,
  ADD COLUMN IF NOT EXISTS provider_order_id   TEXT,
  ADD COLUMN IF NOT EXISTS provider_payment_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_order
  ON payments(provider_order_id) WHERE provider_order_id IS NOT NULL;
