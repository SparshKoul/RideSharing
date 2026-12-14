import { create } from 'zustand';
import { MOCK_LOCATIONS, DEFAULT_PICKUP, DEFAULT_DESTINATION } from '../data/locations';
import { RIDE_CATEGORIES } from '../data/rideCategories';
import { getRouteMetrics, calculateFare, calculateDriverEarnings } from '../utils/fareCalculator';
import { DEFAULT_DEMO_DRIVER } from '../data/drivers';
import { HARDCODED_CUSTOMER } from '../data/riders';
import * as api from '../utils/api';


// Seed initial realistic completed/cancelled trips for the customer
const SEED_RIDES = [
  {
    id: 'RF-7821',
    riderId: HARDCODED_CUSTOMER.id,
    riderName: HARDCODED_CUSTOMER.name,
    riderRating: HARDCODED_CUSTOMER.rating,
    pickup: MOCK_LOCATIONS[0], // Chitkara University
    destination: MOCK_LOCATIONS[3], // Elante Mall
    category: RIDE_CATEGORIES[1], // Comfort
    distanceKm: 28.5,
    durationMins: 38,
    estimatedFare: 605,
    finalFare: 605,
    driverEarnings: 496,
    paymentMethod: 'UPI',
    status: 'completed',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    completedAt: new Date(Date.now() - 86400000 * 2 + 2400000).toISOString(),
    assignedDriver: DEFAULT_DEMO_DRIVER,
    rating: 5,
    ratingFeedback: 'Very smooth highway drive and clean car!',
  },
  {
    id: 'RF-6432',
    riderId: HARDCODED_CUSTOMER.id,
    riderName: HARDCODED_CUSTOMER.name,
    riderRating: HARDCODED_CUSTOMER.rating,
    pickup: MOCK_LOCATIONS[1], // Rajpura Bus Stand
    destination: MOCK_LOCATIONS[0], // Chitkara University
    category: RIDE_CATEGORIES[0], // Economy
    distanceKm: 8.4,
    durationMins: 14,
    estimatedFare: 162,
    finalFare: 162,
    driverEarnings: 133,
    paymentMethod: 'Cash',
    status: 'completed',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    completedAt: new Date(Date.now() - 86400000 * 3 + 900000).toISOString(),
    assignedDriver: DEFAULT_DEMO_DRIVER,
    rating: 5,
  },
  {
    id: 'RF-5119',
    riderId: HARDCODED_CUSTOMER.id,
    riderName: HARDCODED_CUSTOMER.name,
    riderRating: HARDCODED_CUSTOMER.rating,
    pickup: MOCK_LOCATIONS[4], // Sector 17
    destination: MOCK_LOCATIONS[5], // Airport
    category: RIDE_CATEGORIES[2], // XL
    distanceKm: 12.4,
    durationMins: 24,
    estimatedFare: 440,
    finalFare: 440,
    driverEarnings: 361,
    paymentMethod: 'Card',
    status: 'completed',
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    completedAt: new Date(Date.now() - 86400000 * 5 + 1600000).toISOString(),
    assignedDriver: DEFAULT_DEMO_DRIVER,
    rating: 4,
  },
  {
    id: 'RF-4091',
    riderId: HARDCODED_CUSTOMER.id,
    riderName: HARDCODED_CUSTOMER.name,
    riderRating: HARDCODED_CUSTOMER.rating,
    pickup: MOCK_LOCATIONS[0], // Chitkara University
    destination: MOCK_LOCATIONS[2], // CDG Station
    category: RIDE_CATEGORIES[0], // Economy
    distanceKm: 31.2,
    durationMins: 42,
    estimatedFare: 477,
    finalFare: null,
    driverEarnings: 0,
    paymentMethod: 'UPI',
    status: 'cancelled',
    cancellationReason: 'Driver was taking too long',
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    completedAt: null,
    assignedDriver: null,
  },
];

const defaultMetrics = getRouteMetrics(DEFAULT_PICKUP.id, DEFAULT_DESTINATION.id);
const defaultFare = calculateFare(RIDE_CATEGORIES[0], defaultMetrics.distanceKm, defaultMetrics.durationMins);

const defaultDraft = {
  pickup: DEFAULT_PICKUP,
  destination: DEFAULT_DESTINATION,
  category: RIDE_CATEGORIES[0],
  paymentMethod: 'UPI',
  distanceKm: defaultMetrics.distanceKm,
  durationMins: defaultMetrics.durationMins,
  estimatedFare: defaultFare,
};

/** Toast text for a status change made by the other party (seen via polling). */
const statusChangeMessage = (ride) => {
  const driverName = ride.assignedDriver?.name || 'Your driver';
  return {
    driver_assigned: `${driverName} accepted your ride and is on the way.`,
    driver_arriving: `${driverName} has arrived at your pickup.`,
    in_progress: 'Your trip has started. Enjoy the ride!',
    completed: `You've arrived. Fare: ₹${Math.round(ride.finalFare || ride.estimatedFare || 0)}.`,
    cancelled: 'This ride was cancelled.',
  }[ride.status];
};

export const useRideStore = create((set, get) => ({
  rides: SEED_RIDES,
  activeRideId: null, // ID of currently active ride in progress
  driverOnline: true,
  bookingDraft: defaultDraft,
  notifications: [],
  rejectedRideIds: [],

  // Backend connection state
  locations: MOCK_LOCATIONS,
  categories: RIDE_CATEGORIES,
  drivers: [DEFAULT_DEMO_DRIVER],
  isLoading: false,
  isConnected: false,

  /** Load catalog + trips from Supabase. Falls back to local mocks offline. */
  loadCatalog: async () => {
    try {
      const [locations, categories, drivers] = await Promise.all([
        api.getLocations(),
        api.getCategories(),
        api.getDrivers(),
      ]);
      set({ locations, categories, drivers, isConnected: true });
    } catch (err) {
      set({ isConnected: false });
    }
  },

  /**
   * Fetch rides from the server (it scopes them by role). `silent` is used by the
   * background poll: no loading flag, and toasts announce status changes made by the other side.
   */
  loadRides: async ({ silent = false } = {}) => {
    if (!silent) set({ isLoading: true });
    try {
      const fresh = await api.getRides();
      const before = Object.fromEntries(get().rides.map((r) => [r.id, r.status]));
      set((state) => ({
        isConnected: true,
        rides: fresh.map((ride) => {
          const local = state.rides.find((r) => r.id === ride.id);
          return local?.ratingFeedback && !ride.ratingFeedback ? { ...ride, ratingFeedback: local.ratingFeedback } : ride;
        }),
      }));
      if (silent) {
        fresh.forEach((ride) => {
          const message = before[ride.id] && before[ride.id] !== ride.status && statusChangeMessage(ride);
          if (message) get().addToast(message, ride.status === 'cancelled' ? 'error' : 'success');
        });
      }
    } catch {
      set({ isConnected: false });
    } finally {
      if (!silent) set({ isLoading: false });
    }
  },

  /** Load the persisted booking draft from Supabase. */
  loadState: async () => {
    try {
      const state = await api.getState();
      if (state?.draft) {
        // Saved drafts carry stale copies (old names/rates); re-resolve them by id from current data
        const byId = (list, item) => (item?.id && list.find((x) => x.id === item.id)) || item;
        const draft = {
          ...state.draft,
          pickup: byId(MOCK_LOCATIONS, state.draft.pickup),
          destination: byId(MOCK_LOCATIONS, state.draft.destination),
          category: byId(RIDE_CATEGORIES, state.draft.category),
        };
        const metrics = getRouteMetrics(draft.pickup?.id, draft.destination?.id);
        draft.distanceKm = metrics.distanceKm;
        draft.durationMins = metrics.durationMins;
        if (draft.category) draft.estimatedFare = calculateFare(draft.category, metrics.distanceKm, metrics.durationMins);
        set({ bookingDraft: draft });
      }
      set({ isConnected: true });
      return state;
    } catch (err) {
      set({ isConnected: false });
      return null;
    }
  },

  // Set booking draft fields
  updateBookingDraft: (partialDraft) => {
    let next;
    set((state) => {
      const merged = { ...state.bookingDraft, ...partialDraft };
      if (partialDraft.pickup || partialDraft.destination || partialDraft.category) {
        const metrics = getRouteMetrics(merged.pickup?.id, merged.destination?.id);
        merged.distanceKm = metrics.distanceKm;
        merged.durationMins = metrics.durationMins;
        if (merged.category) {
          merged.estimatedFare = calculateFare(merged.category, metrics.distanceKm, metrics.durationMins);
        }
      }
      next = merged;
      return { bookingDraft: merged };
    });
    api.saveState({ draft: next }).catch(() => set({ isConnected: false }));
  },

  // Swap pickup & destination
  swapPickupAndDestination: () => {
    let next;
    set((state) => {
      const current = state.bookingDraft;
      const swapped = {
        ...current,
        pickup: current.destination,
        destination: current.pickup,
      };
      const metrics = getRouteMetrics(swapped.pickup?.id, swapped.destination?.id);
      swapped.distanceKm = metrics.distanceKm;
      swapped.durationMins = metrics.durationMins;
      if (swapped.category) {
        swapped.estimatedFare = calculateFare(swapped.category, metrics.distanceKm, metrics.durationMins);
      }
      next = swapped;
      return { bookingDraft: swapped };
    });
    api.saveState({ draft: next }).catch(() => set({ isConnected: false }));
  },

  setDriverOnline: (isOnline) => {
    set({ driverOnline: isOnline });
  },

  // Customer creates a ride booking - written to Supabase when online
  createRideRequest: async (draftOverrides = null) => {
    const draft = draftOverrides || get().bookingDraft;
    let newRide;

    try {
      newRide = await api.bookRide(draft);
      set({ isConnected: true });
    } catch (err) {
      // Backend unavailable - keep the demo usable offline
      set({ isConnected: false });
      newRide = {
        id: `RF-${Math.floor(1000 + Math.random() * 9000)}`,
        riderId: HARDCODED_CUSTOMER.id,
        riderName: HARDCODED_CUSTOMER.name,
        riderPhone: HARDCODED_CUSTOMER.phone,
        riderRating: HARDCODED_CUSTOMER.rating,
        pickup: draft.pickup,
        destination: draft.destination,
        category: draft.category,
        distanceKm: draft.distanceKm,
        durationMins: draft.durationMins,
        estimatedFare: draft.estimatedFare,
        finalFare: draft.estimatedFare,
        driverEarnings: calculateDriverEarnings(draft.estimatedFare),
        paymentMethod: draft.paymentMethod || 'UPI',
        status: 'searching',
        createdAt: new Date().toISOString(),
        completedAt: null,
        assignedDriver: null,
        rating: null,
      };
    }

    set((state) => {
      const updatedRides = [newRide, ...state.rides];
      return { rides: updatedRides, activeRideId: newRide.id };
    });

    get().addToast('Ride requested. Finding a driver near you…', 'success');
    return newRide;
  },

  /** Put a ride returned by the API into the list (replace by id, or prepend). */
  upsertRide: (ride) => {
    if (!ride?.id) return;
    set((state) => {
      const exists = state.rides.some((r) => r.id === ride.id);
      const keep = (old) => (old?.ratingFeedback && !ride.ratingFeedback ? { ratingFeedback: old.ratingFeedback } : {});
      return {
        rides: exists
          ? state.rides.map((r) => (r.id === ride.id ? { ...ride, ...keep(r) } : r))
          : [ride, ...state.rides],
      };
    });
  },

  /**
   * Run a server-side ride change; the server enforces who may do what.
   * Returns the updated ride, or null after showing the server's reason.
   */
  runRideAction: async (call, successMessage) => {
    try {
      const ride = await call();
      set({ isConnected: true });
      if (ride?.id) get().upsertRide(ride);
      if (successMessage) get().addToast(successMessage, 'success');
      return ride || true;
    } catch (err) {
      if (!err.status) set({ isConnected: false });
      get().addToast(err.message || 'Something went wrong. Try again.', 'error');
      get().loadRides({ silent: true });
      return null;
    }
  },

  // Demo for riders without a second device: the rider's own ride is moved forward by the
  // server in "simulate" mode (a seeded driver is attached when one is needed).
  advanceRideSimulation: async (rideId) => {
    const ride = get().rides.find((r) => r.id === rideId);
    if (!ride) return null;
    const next = {
      searching: ['driver_assigned', { driverId: api.toApiId(DEFAULT_DEMO_DRIVER.id, 'drivers') }],
      driver_assigned: ['driver_arriving'],
      driver_arriving: ['in_progress'],
      in_progress: ['completed'],
    }[ride.status];
    if (!next) return null;
    const [status, extra = {}] = next;
    return get().runRideAction(() => api.updateRideStatus(rideId, status, { ...extra, simulate: true }));
  },

  // Kept for older callers
  autoAssignDriver: (rideId) => get().advanceRideSimulation(rideId),

  // Driver takes an open request; the first driver to accept wins.
  driverAcceptRide: async (rideId) =>
    get().runRideAction(() => api.acceptRide(rideId), 'Ride accepted. Head to the pickup.'),

  driverRejectRide: (rideId) => set((state) => ({ rejectedRideIds: [...state.rejectedRideIds, rideId] })),

  driverMarkArriving: async (rideId) =>
    get().runRideAction(() => api.updateRideStatus(rideId, 'driver_arriving'), 'Rider notified that you have arrived.'),

  driverStartTrip: async (rideId, otp) =>
    get().runRideAction(() => api.updateRideStatus(rideId, 'in_progress', { otp }), 'Trip started.'),

  driverCompleteTrip: async (rideId) =>
    get().runRideAction(() => api.updateRideStatus(rideId, 'completed'), 'Trip completed. Earnings added.'),

  // Rider (or assigned driver) cancels the ride
  cancelRide: async (rideId, reason = 'Changed my mind') => {
    const ride = await get().runRideAction(() => api.updateRideStatus(rideId, 'cancelled'), 'Ride cancelled.');
    if (ride) {
      set((state) => ({
        rides: state.rides.map((r) => (r.id === rideId ? { ...r, cancellationReason: reason } : r)),
        activeRideId: state.activeRideId === rideId ? null : state.activeRideId,
      }));
    }
    return ride;
  },

  // Submit feedback/rating for completed ride
  submitRideRating: async (rideId, rating, comment = '') => {
    set((state) => ({
      rides: state.rides.map((r) => (r.id === rideId ? { ...r, rating, ratingFeedback: comment } : r)),
    }));
    return get().runRideAction(() => api.submitRating(rideId, rating, comment).then(() => null), 'Thanks for your rating!');
  },

  // Quick sample request
  createSampleRequest: () => {
    const randomCategory = RIDE_CATEGORIES[Math.floor(Math.random() * RIDE_CATEGORIES.length)];
    const pIndex = Math.floor(Math.random() * MOCK_LOCATIONS.length);
    let dIndex = (pIndex + 2) % MOCK_LOCATIONS.length;
    const pickup = MOCK_LOCATIONS[pIndex];
    const destination = MOCK_LOCATIONS[dIndex];
    const metrics = getRouteMetrics(pickup.id, destination.id);
    const estimatedFare = calculateFare(randomCategory, metrics.distanceKm, metrics.durationMins);

    return get().createRideRequest({
      pickup,
      destination,
      category: randomCategory,
      distanceKm: metrics.distanceKm,
      durationMins: metrics.durationMins,
      estimatedFare,
      paymentMethod: 'UPI',
    });
  },

  // Notification Toast Helper
  addToast: (message, type = 'info') => {
    const id = Date.now() + Math.random();
    set((state) => ({
      notifications: [...state.notifications, { id, message, type }],
    }));
    setTimeout(() => {
      set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
      }));
    }, 4500);
  },

  removeToast: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    }));
  },

  // Reset local view and reload everything from the database
  resetAllRideData: async () => {
    set({ rides: [], activeRideId: null, rejectedRideIds: [] });
    await Promise.all([get().loadCatalog(), get().loadRides(), get().loadState()]);
    get().addToast(get().isConnected ? 'Your data was reloaded from the server.' : "Couldn't reach the server. Try again.", get().isConnected ? 'success' : 'error');
  },
}));
