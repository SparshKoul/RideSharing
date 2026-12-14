import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import Toast from './components/Toast';
import { useAuthStore } from './store/authStore';
import { useRideStore } from './store/rideStore';
import { openEventStream } from './utils/api';

// Live updates arrive over the event stream; this slow poll only covers a dropped stream.
const FALLBACK_POLL_MS = 20000;

export default function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.role);

  useEffect(() => {
    (async () => {
      // Restore a real DB session, then load catalog + trips.
      const authenticated = await useAuthStore.getState().bootstrap();
      if (authenticated) {
        await Promise.all([
          useRideStore.getState().loadCatalog(),
          useRideStore.getState().loadRides(),
          useRideStore.getState().loadState(),
        ]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const store = useRideStore.getState;
    if (role === 'driver') store().loadDriverProfile();

    let connectedOnce = false;
    const close = openEventStream({
      // Riders get toasts for what the driver did; drivers only hear about cancellations.
      onRide: (ride) => store().upsertRide(ride, { announce: role === 'rider' || ride.status === 'cancelled' }),
      onRequest: (ride) => store().upsertRide(ride),
      onRequestClosed: (id) => store().removeRequest(id),
      // After a reconnect, catch up on anything missed while the stream was down.
      onOpen: () => {
        if (connectedOnce) store().loadRides({ silent: true });
        connectedOnce = true;
      },
    });

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') store().loadRides({ silent: true, announce: role === 'rider' });
    }, FALLBACK_POLL_MS);

    return () => {
      close();
      window.clearInterval(poll);
      // Stop tracking and forget this user's rides when they sign out
      if (!useAuthStore.getState().isAuthenticated) store().clearSession();
    };
  }, [isAuthenticated, role]);

  return (
    <>
      <RouterProvider router={router} />
      <Toast />
    </>
  );
}
