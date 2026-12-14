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

/**
 * 4-digit trip PIN. Must stay identical to getRidePin() in frontend/src/utils/formatters.js.
 * shortcut: derived from the ride id instead of a stored random OTP; add an `otp` column when real security matters.
 */
export const ridePin = (rideId) =>
  String([...String(rideId ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 10000, 7)).padStart(4, '0');

/**
 * Decide whether `user` may move `ride` to `status`.
 * Returns null when allowed, otherwise { code, error } for the HTTP response.
 * `simulate` lets the ride's own rider drive the demo forward without a real driver.
 */
export const checkTransition = ({ ride, user, status, otp, simulate = false, allowSimulation = true }) => {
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
    if (status === 'in_progress' && String(otp ?? '') !== ridePin(ride.id)) {
      return { code: 422, error: "That PIN doesn't match. Ask the rider for their ride PIN." };
    }
    return null;
  }

  return ownerSimulating ? null : { code: 403, error: 'Only the assigned driver can update this ride' };
};
