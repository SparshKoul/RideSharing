/**
 * Ride lifecycle rules shared by the rides routes: who may move a ride to which status.
 * Pure functions (no DB) so they can be unit-tested.
 */

export const DRIVER_ACTIVE = ['driver_assigned', 'driver_arriving', 'in_progress'];

const NEXT = {
  searching: 'driver_assigned',
  driver_assigned: 'driver_arriving',
  driver_arriving: 'in_progress',
  in_progress: 'completed',
};

const CANCELLABLE = new Set(['searching', 'driver_assigned', 'driver_arriving']);

export const CATEGORY_SLUGS = ['moto', 'economy', 'comfort', 'xl', 'electric', 'black'];

/**
 * Legacy 4-digit PIN derived from the ride id, for rides booked before rides.otp existed.
 * Must stay identical to getRidePin() in frontend/src/utils/formatters.js.
 */
export const ridePin = (rideId) =>
  String([...String(rideId ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 10000, 7)).padStart(4, '0');

/** The PIN the rider must tell the driver: the stored random one, else the legacy derived one. */
export const tripPin = (ride) => ride.otp ?? ridePin(ride.id);

export const pinMatches = (ride, otp) => String(otp ?? '') === tripPin(ride);

/** Driver row (drivers.vehicle_jsonb.category) drives a vehicle of this category slug. */
export const matchesCategory = (driver, slug) => Boolean(slug) && driver?.vehicle_jsonb?.category === slug;

/** A driver sees their own trips, and open requests only while online in a matching vehicle. */
export const canDriverSee = (ride, driver, rideSlug) =>
  ride.driver_id === driver?.id ||
  (ride.status === 'searching' && driver?.is_online === true && matchesCategory(driver, rideSlug));

/** Why a driver may not accept a request (null when they may). Busy/first-wins is checked against the DB. */
export const acceptDenied = (ride, driver, rideSlug) => {
  if (!ride || ride.status !== 'searching' || ride.driver_id) return { code: 409, error: 'This request is no longer available' };
  if (!driver) return { code: 403, error: 'Driver profile not found' };
  if (driver.is_online !== true) return { code: 409, error: 'Go online to accept rides' };
  if (!matchesCategory(driver, rideSlug)) return { code: 403, error: "This request is for a different vehicle category than yours" };
  return null;
};

/**
 * Decide whether `user` may move `ride` to `status`.
 * Returns null when allowed, otherwise { code, error } for the HTTP response.
 * `simulate` lets the ride's own rider drive the trip forward without a driver (only when allowed).
 */
export const checkTransition = ({ ride, user, status, otp, simulate = false, allowSimulation = false }) => {
  if (!ride) return { code: 404, error: 'Ride not found' };

  const isOwner = ride.rider_id === user.id;
  const isAssignedDriver = user.role === 'driver' && ride.driver_id === user.id;
  const ownerSimulating = isOwner && simulate && allowSimulation;

  if (status === 'cancelled') {
    if (!isOwner && !isAssignedDriver) return { code: 403, error: 'You cannot cancel this ride' };
    if (!CANCELLABLE.has(ride.status)) return { code: 409, error: `A ride that is ${ride.status} can't be cancelled` };
    return null;
  }

  if (NEXT[ride.status] !== status) {
    return { code: 409, error: `Can't move a ${ride.status} ride to ${status}` };
  }

  if (status === 'driver_assigned') {
    return ownerSimulating ? null : { code: 403, error: 'Drivers take rides with the accept action' };
  }

  if (isAssignedDriver) {
    if (status === 'in_progress' && !pinMatches(ride, otp)) {
      return { code: 422, error: "That PIN doesn't match. Ask the rider for their ride PIN." };
    }
    return null;
  }

  return ownerSimulating ? null : { code: 403, error: 'Only the assigned driver can update this ride' };
};
