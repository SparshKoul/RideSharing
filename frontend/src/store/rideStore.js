import { create } from 'zustand';
import { MOCK_LOCATIONS } from '../data/locations';
import { RIDE_CATEGORIES } from '../data/rideCategories';
import { getCurrentPosition } from '../utils/geolocation';
import * as api from '../utils/api';

const PAYMENT_METHODS = ['upi', 'card', 'cash'];

/** Distance, time and fare on the draft always come from the server quote. */
const withQuote = (draft) => {
  const fare = draft.quote?.options?.find((o) => o.slug === draft.category?.id)?.fare;
  return {
    ...draft,
    distanceKm: draft.quote?.distanceKm ?? null,
    durationMins: draft.quote?.durationMins ?? null,
    estimatedFare: fare ?? null,
  };
};

const defaultDraft = withQuote({
  pickup: null,
  destination: null,
  category: RIDE_CATEGORIES[0],
  paymentMethod: 'upi',
  quote: null,
});

/** Toast text for a status change made by the other party (seen via the live stream or poll). */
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

let checkoutPromise = null;
/** Load Razorpay Checkout once, on demand. */
const loadCheckout = () => {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  checkoutPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(window.Razorpay);
    script.onerror = () => {
      checkoutPromise = null;
      script.remove();
      reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  return checkoutPromise;
};

export const useRideStore = create((set, get) => ({
  rides: [],
  ridesLoaded: false,
  activeRideId: null, // ID of currently active ride in progress
  driverOnline: false,
  driverProfile: null,
  bookingDraft: defaultDraft,
  notifications: [],
  rejectedRideIds: [],

  // Backend connection state
  locations: MOCK_LOCATIONS, // suggested places only; riders can book any address
  categories: RIDE_CATEGORIES,
  isLoading: false,
  isConnected: false,

  loadCatalog: async () => {
    try {
      const categories = await api.getCategories();
      set({ categories, isConnected: true });
    } catch {
      set({ isConnected: false });
    }
  },

  /** The signed-in driver's profile: online flag and vehicle. */
  loadDriverProfile: async () => {
    try {
      const driverProfile = await api.getMyDriverProfile();
      set({ driverProfile, driverOnline: driverProfile.isOnline, isConnected: true });
      return driverProfile;
    } catch (err) {
      if (!err.status) set({ isConnected: false });
      return null;
    }
  },

  saveDriverProfile: async (patch) => {
    try {
      const driverProfile = await api.updateMyDriverProfile(patch);
      set({ driverProfile });
      get().addToast('Driver profile saved.', 'success');
      return driverProfile;
    } catch (err) {
      get().addToast(err.message || "Couldn't save your details. Try again.", 'error');
      return null;
    }
  },

  /**
   * Fetch rides from the server (it scopes them by role). `silent` is used by the
   * background poll: no loading flag, and toasts announce status changes made by the other side.
   */
  loadRides: async ({ silent = false, announce = true } = {}) => {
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
      if (silent && announce) {
        fresh.forEach((ride) => {
          const message = before[ride.id] && before[ride.id] !== ride.status && statusChangeMessage(ride);
          if (message) get().addToast(message, ride.status === 'cancelled' ? 'error' : 'success');
        });
      }
    } catch {
      set({ isConnected: false });
    } finally {
      set({ ridesLoaded: true, ...(silent ? {} : { isLoading: false }) });
    }
  },

  /** Load the persisted booking draft. */
  loadState: async () => {
    try {
      const state = await api.getState();
      if (state?.draft) {
        const saved = state.draft;
        // Drafts saved before any-address booking hold fixed location ids without coordinates
        const place = (p) =>
          Number.isFinite(p?.lat) ? p : MOCK_LOCATIONS.find((l) => l.id === p?.id) || null;
        const method = String(saved.paymentMethod || '').toLowerCase();
        set({
          bookingDraft: withQuote({
            pickup: place(saved.pickup),
            destination: place(saved.destination),
            category: RIDE_CATEGORIES.find((c) => c.id === saved.category?.id) || RIDE_CATEGORIES[0],
            paymentMethod: PAYMENT_METHODS.includes(method) ? method : 'upi',
            quote: saved.quote || null,
          }),
        });
      }
      set({ isConnected: true });
      return state;
    } catch {
      set({ isConnected: false });
      return null;
    }
  },

  updateBookingDraft: (partialDraft) => {
    let next;
    set((state) => {
      const merged = { ...state.bookingDraft, ...partialDraft };
      // A new pickup or dropoff invalidates the old quote until a fresh one arrives
      if (('pickup' in partialDraft || 'destination' in partialDraft) && !('quote' in partialDraft)) merged.quote = null;
      next = withQuote(merged);
      return { bookingDraft: next };
    });
    api.saveState({ draft: next }).catch(() => set({ isConnected: false }));
  },

  swapPickupAndDestination: () => {
    const { pickup, destination } = get().bookingDraft;
    get().updateBookingDraft({ pickup: destination, destination: pickup });
  },

  /** Go online/offline on the server, sending the current position when the browser allows it. */
  setDriverOnline: async (online) => {
    const position = online ? await getCurrentPosition({ timeout: 8000 }).catch(() => null) : null;
    try {
      const driverProfile = await api.updateDriverStatus({ online, ...(position || {}) });
      set({ driverProfile, driverOnline: driverProfile?.isOnline ?? online, isConnected: true });
      get().addToast(online ? 'You are online and ready for requests.' : 'You are now offline.', 'info');
      if (online) get().loadRides({ silent: true });
      else set((state) => ({ rides: state.rides.filter((r) => r.status !== 'searching') }));
      return true;
    } catch (err) {
      if (!err.status) set({ isConnected: false });
      get().addToast(err.message || "Couldn't change your status. Try again.", 'error');
      return false;
    }
  },

  /** Book with the draft. Throws the server's error so the caller can show it. */
  createRideRequest: async (draft = get().bookingDraft) => {
    try {
      const newRide = await api.bookRide(draft);
      set((state) => ({ rides: [newRide, ...state.rides], activeRideId: newRide.id, isConnected: true }));
      get().addToast('Ride requested. Finding a driver near you…', 'success');
      return newRide;
    } catch (err) {
      if (!err.status) set({ isConnected: false });
      throw err;
    }
  },

  /** Put a ride into the list (replace by id, or prepend). `announce` toasts a status change. */
  upsertRide: (ride, { announce = false } = {}) => {
    if (!ride?.id) return;
    const previous = get().rides.find((r) => r.id === ride.id);
    set((state) => {
      const keep = (old) => (old?.ratingFeedback && !ride.ratingFeedback ? { ratingFeedback: old.ratingFeedback } : {});
      return {
        rides: previous
          ? state.rides.map((r) => (r.id === ride.id ? { ...ride, ...keep(r) } : r))
          : [ride, ...state.rides],
      };
    });
    const message = announce && previous && previous.status !== ride.status && statusChangeMessage(ride);
    if (message) get().addToast(message, ride.status === 'cancelled' ? 'error' : 'success');
  },

  /** Drop an open request another driver took (or the rider cancelled). */
  removeRequest: (id) =>
    set((state) => ({ rides: state.rides.filter((r) => !(r.id === id && r.status === 'searching')) })),

  /**
   * Run a server-side ride change; the server enforces who may do what.
   * Returns the updated ride (or true), or null after showing the server's reason.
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

  /** Mark a ride paid locally once the server confirmed it but did not return the ride. */
  markPaid: (rideId) =>
    set((state) => ({ rides: state.rides.map((r) => (r.id === rideId ? { ...r, paymentStatus: 'paid' } : r)) })),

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

  driverCashCollected: async (rideId) => {
    const result = await get().runRideAction(() => api.cashCollected(rideId), 'Cash payment recorded.');
    if (result && !result.id) get().markPaid(rideId);
    return result;
  },

  /** Rider pays a completed UPI/card ride through Razorpay Checkout. Returns true when paid. */
  payForRide: async (rideId) => {
    const { addToast } = get();
    try {
      const order = await api.createPaymentOrder(rideId);
      const Razorpay = await loadCheckout();
      const result = await new Promise((resolve) => {
        const checkout = new Razorpay({
          key: order.keyId,
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency,
          name: order.name,
          description: order.description,
          prefill: order.prefill,
          theme: { color: '#000000' },
          handler: resolve,
          modal: { ondismiss: () => resolve(null) },
        });
        // Checkout stays open after a failed attempt so the rider can retry; just say what happened.
        checkout.on('payment.failed', (r) => addToast(r?.error?.description || 'Payment failed. Try again.', 'error'));
        checkout.open();
      });
      if (!result) {
        addToast('Payment not completed. You can pay any time from this screen.', 'info');
        return false;
      }
      const ride = await api.verifyPayment({
        rideId,
        razorpay_order_id: result.razorpay_order_id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_signature: result.razorpay_signature,
      });
      if (ride) get().upsertRide(ride);
      else get().markPaid(rideId);
      addToast('Payment received. Thank you!', 'success');
      return true;
    } catch (err) {
      addToast(err.message || 'Payment failed. Try again.', 'error');
      return false;
    }
  },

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

  /** Forget the signed-in user's data (on logout). */
  clearSession: () =>
    set({ rides: [], ridesLoaded: false, activeRideId: null, rejectedRideIds: [], driverOnline: false, driverProfile: null, bookingDraft: defaultDraft }),

  // Reset local view and reload everything from the database
  resetAllRideData: async () => {
    set({ rides: [], ridesLoaded: false, activeRideId: null, rejectedRideIds: [] });
    await Promise.all([get().loadCatalog(), get().loadRides(), get().loadState()]);
    get().addToast(get().isConnected ? 'Your data was reloaded from the server.' : "Couldn't reach the server. Try again.", get().isConnected ? 'success' : 'error');
  },
}));
