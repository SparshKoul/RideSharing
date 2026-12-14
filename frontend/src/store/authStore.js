import { create } from 'zustand';
import * as api from '../utils/api';

const DEMO_EMAIL = 'demo.rider@rideezz.demo';
const DEMO_PASSWORD = 'demo1234';

/** Acquire a JWT and restore the server-side profile. */
export const useAuthStore = create((set, get) => ({
  role: 'rider',
  customer: null,
  rider: null,
  driver: null,
  isAuthenticated: false,
  token: api.getAuthToken(),
  isBootstrapping: Boolean(api.getAuthToken()),
  authError: null,

  /** Load profile + favorites from Supabase into the session. */
  loadProfile: async () => {
    try {
      const state = await api.getState();
      const saved = state?.profile;
      if (saved) {
        const rider = { ...get().rider, ...saved, id: get().rider?.id, email: get().rider?.email };
        set({ rider, customer: rider });
      }
    } catch {
      // Offline - keep the identity from the token
    }
  },

  /** Restore a session only from an existing DB-issued JWT - never auto-login. */
  bootstrap: async () => {
    if (!api.getAuthToken()) {
      set({ isAuthenticated: false, isBootstrapping: false });
      return false;
    }
    set({ isBootstrapping: true });
    try {
      const user = await api.me();
      // Restore the real role/identity from the DB, not the hardcoded fallback
      set({
        role: user.role || 'rider',
        rider: user,
        customer: user,
      });
      await get().loadProfile();
      set({ isAuthenticated: true, token: api.getAuthToken(), authError: null });
      return true;
    } catch (err) {
      // Only a real auth failure should discard the token. A network blip must not.
      if (err.status === 401 || err.status === 403) {
        api.setAuthToken(null);
        set({ isAuthenticated: false, token: null, authError: 'Session expired, please sign in again' });
      } else {
        set({ isAuthenticated: false, authError: 'Offline - could not verify session' });
      }
      return false;
    } finally {
      set({ isBootstrapping: false });
    }
  },

  login: async (email, password, role) => {
    set({ authError: null });
    try {
      const { user } = await api.login(email, password, role);
      const rider = { ...user, name: user.name || email.split('@')[0] };
      set({ role: user.role || 'rider', customer: rider, rider, isAuthenticated: true, token: api.getAuthToken() });
      await get().loadProfile();
      return user;
    } catch (err) {
      set({ authError: err.message });
      throw err;
    }
  },

  register: async (payload) => {
    set({ authError: null });
    try {
      const { user } = await api.register(payload);
      const rider = {
        ...user,
        name: user.name || payload.fullName || user.email.split('@')[0],
        phone: user.phone || payload.phone || '',
      };
      set({ role: user.role || 'rider', customer: rider, rider, isAuthenticated: true, token: api.getAuthToken() });
      await get().loadProfile();
      return user;
    } catch (err) {
      set({ authError: err.message });
      throw err;
    }
  },

  loginAsRider: async () => {
    try {
      await get().login(DEMO_EMAIL, DEMO_PASSWORD);
    } catch {
      /* offline demo */
    }
  },
  switchRole: () => {},

  // Persist profile edits (including saved places) to Supabase
  updateRiderProfile: (updates) => {
    let next;
    set((state) => {
      next = { ...state.rider, ...updates };
      return { rider: next, customer: next };
    });
    api.saveState({ profile: next, favorites: next.savedPlaces }).catch(() => set({ authError: 'Could not save profile' }));
  },

  resetAuthData: () => {
    api.setAuthToken(null);
    set({
      role: 'rider',
      customer: null,
      rider: null,
      isAuthenticated: false,
      token: null,
    });
  },

  logout: () => {
    // Best effort: stop sending requests to a driver who signed out (the token is read before it is cleared)
    if (get().role === 'driver') api.updateDriverStatus({ online: false }).catch(() => {});
    api.setAuthToken(null);
    set({
      role: 'rider',
      customer: null,
      rider: null,
      isAuthenticated: false,
      token: null,
      authError: null,
    });
  },
}));
