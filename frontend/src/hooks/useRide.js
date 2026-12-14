import { useRideStore } from '../store/rideStore';

export function useRide() {
  const rides = useRideStore((s) => s.rides);
  const activeRideId = useRideStore((s) => s.activeRideId);
  const driverOnline = useRideStore((s) => s.driverOnline);
  const rejectedRideIds = useRideStore((s) => s.rejectedRideIds);
  const bookingDraft = useRideStore((s) => s.bookingDraft);
  const notifications = useRideStore((s) => s.notifications);
  const locations = useRideStore((s) => s.locations);
  const categories = useRideStore((s) => s.categories);
  const driverProfile = useRideStore((s) => s.driverProfile);
  const ridesLoaded = useRideStore((s) => s.ridesLoaded);
  const isLoading = useRideStore((s) => s.isLoading);
  const isConnected = useRideStore((s) => s.isConnected);
  const loadCatalog = useRideStore((s) => s.loadCatalog);
  const loadRides = useRideStore((s) => s.loadRides);
  const loadState = useRideStore((s) => s.loadState);

  const updateBookingDraft = useRideStore((s) => s.updateBookingDraft);
  const swapPickupAndDestination = useRideStore((s) => s.swapPickupAndDestination);
  const setDriverOnline = useRideStore((s) => s.setDriverOnline);
  const createRideRequest = useRideStore((s) => s.createRideRequest);
  const driverAcceptRide = useRideStore((s) => s.driverAcceptRide);
  const driverRejectRide = useRideStore((s) => s.driverRejectRide);
  const driverMarkArriving = useRideStore((s) => s.driverMarkArriving);
  const driverStartTrip = useRideStore((s) => s.driverStartTrip);
  const driverCompleteTrip = useRideStore((s) => s.driverCompleteTrip);
  const cancelRide = useRideStore((s) => s.cancelRide);
  const submitRideRating = useRideStore((s) => s.submitRideRating);
  const driverCashCollected = useRideStore((s) => s.driverCashCollected);
  const payForRide = useRideStore((s) => s.payForRide);
  const saveDriverProfile = useRideStore((s) => s.saveDriverProfile);
  const addToast = useRideStore((s) => s.addToast);
  const removeToast = useRideStore((s) => s.removeToast);
  const resetAllRideData = useRideStore((s) => s.resetAllRideData);

  // Active ride currently assigned or tracked for the customer
  // Only live rides count; a finished ride must not keep the "Live trip" UI around.
  const LIVE = ['searching', 'driver_assigned', 'driver_arriving', 'in_progress'];
  const activeRide = rides.find((r) => r.id === activeRideId && LIVE.includes(r.status)) ||
    rides.find((r) => LIVE.includes(r.status)) ||
    null;

  // Completed trips
  const completedTrips = rides.filter((r) => r.status === 'completed');
  const cancelledTrips = rides.filter((r) => r.status === 'cancelled');

  // Customer metrics
  const riderCompletedTrips = rides.filter((r) => r.status === 'completed');
  const riderTotalSpent = riderCompletedTrips.reduce((sum, r) => sum + (r.finalFare || 0), 0);

  return {
    rides,
    activeRide,
    activeRideId: activeRide?.id || null,
    completedTrips,
    cancelledTrips,
    bookingDraft,
    notifications,
    locations,
    categories,
    driverProfile,
    ridesLoaded,
    isLoading,
    isConnected,
    loadCatalog,
    loadRides,
    loadState,
    riderTotalSpent,
    riderCompletedTripsCount: riderCompletedTrips.length,
    driverOnline,
    rejectedRideIds,
    updateBookingDraft,
    swapPickupAndDestination,
    setDriverOnline,
    createRideRequest,
    driverAcceptRide,
    driverRejectRide,
    driverMarkArriving,
    driverStartTrip,
    driverCompleteTrip,
    cancelRide,
    submitRideRating,
    driverCashCollected,
    payForRide,
    saveDriverProfile,
    addToast,
    removeToast,
    resetAllRideData,
  };
}
