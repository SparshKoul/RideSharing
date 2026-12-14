import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import Toast from './components/Toast';
import { useAuthStore } from './store/authStore';
import { useRideStore } from './store/rideStore';

const POLL_MS = 4000;

export default function App() {
  useEffect(() => {
    (async () => {
      // Restore a real DB session, then load catalog + trips from Supabase.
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

  // Keep rider and driver screens in sync: drivers see new requests, riders see driver progress.
  // shortcut: polling every few seconds; switch to Supabase Realtime / websockets for many users.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && useAuthStore.getState().isAuthenticated) {
        useRideStore.getState().loadRides({ silent: true });
      }
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      <RouterProvider router={router} />
      <Toast />
    </>
  );
}
