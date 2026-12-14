import { useEffect } from 'react';
import { useRideStore } from '../store/rideStore';
import { useAuthStore } from '../store/authStore';
import * as api from '../utils/api';

const TRIP_EVERY_MS = 5000;
const IDLE_EVERY_MS = 60000;
const ON_TRIP = ['driver_assigned', 'driver_arriving', 'in_progress'];

/**
 * While the driver is online, share GPS: every ≤5 s to the active trip (the rider's map),
 * otherwise every ≤60 s with the online status (for matching). Stops when offline or signed out.
 */
export function useDriverTracking() {
  const online = useRideStore((s) => s.driverOnline);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    if (!online || !isAuthenticated || !navigator.geolocation) return undefined;
    let lastTrip = 0;
    let lastIdle = Date.now(); // going online already sent a position

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const position = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const now = Date.now();
        const myId = useAuthStore.getState().rider?.id;
        const trip = useRideStore.getState().rides.find((r) => r.driverId === myId && ON_TRIP.includes(r.status));
        if (trip && now - lastTrip >= TRIP_EVERY_MS) {
          lastTrip = now;
          api.postDriverLocation(trip.id, position).catch(() => {});
        } else if (!trip && now - lastIdle >= IDLE_EVERY_MS) {
          lastIdle = now;
          api.updateDriverStatus({ online: true, ...position }).catch(() => {});
        }
      },
      () => {}, // permission denied or no fix: the driver can still work without live location
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [online, isAuthenticated]);
}
