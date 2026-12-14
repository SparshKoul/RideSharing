import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  Car,
  Bike,
  Clock,
  DollarSign,
  CheckCircle2,
  MapPin,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useRide } from '../../hooks/useRide';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDistance, formatDateTime, paymentLabel, shortRideId } from '../../utils/formatters';
import { placeFromSaved } from '../../data/locations';

export default function RiderDashboard() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const {
    activeRide,
    completedTrips,
    cancelledTrips,
    riderTotalSpent,
    riderCompletedTripsCount,
    bookingDraft,
    categories,
    ridesLoaded,
    updateBookingDraft,
  } = useRide();

  const recentTrips = [...completedTrips, ...cancelledTrips]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 4);

  const savedPlaces = (currentUser?.savedPlaces || []).slice(0, 4);
  const rideOptions = (categories || []).slice(0, 4);

  const pickCategory = (category) => {
    updateBookingDraft({ category });
    navigate('/rider/book');
  };

  const pickPlace = (place) => {
    const destination = placeFromSaved(place);
    if (destination) updateBookingDraft({ destination });
    navigate('/rider/book');
  };

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-3xl font-bold sm:text-4xl">
          Hello, {currentUser?.name?.split(' ')[0] || 'there'}
        </h1>
        <p className="mt-2 text-base text-[#5e5e5e]">Where would you like to go today?</p>

        <Link
          to="/rider/book"
          className="mt-6 flex items-center gap-4 rounded-2xl bg-[#f6f6f6] px-5 py-4 transition-colors hover:bg-[#efefef] focus-visible:outline-2 focus-visible:outline-black"
        >
          <Search size={22} aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block text-xl font-bold">Where to?</span>
            {bookingDraft?.pickup && bookingDraft?.destination && bookingDraft.estimatedFare != null && (
              <span className="block truncate text-sm text-[#5e5e5e]">
                {bookingDraft.pickup?.name} → {bookingDraft.destination?.name} · {formatDistance(bookingDraft.distanceKm)} · from {formatCurrency(bookingDraft.estimatedFare)}
              </span>
            )}
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-white">
            <ArrowRight size={18} aria-hidden="true" />
          </span>
        </Link>
      </section>

      {activeRide && (
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e2e2e2] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]">
              <Car size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-[#757575]">Trip {shortRideId(activeRide.id)}</span>
                <StatusBadge status={activeRide.status} size="sm" />
              </div>
              <h2 className="mt-1 text-xl font-bold">Trip to {activeRide.destination?.name}</h2>
              <p className="text-sm text-[#5e5e5e]">
                {activeRide.assignedDriver
                  ? `${activeRide.assignedDriver.name} · ${activeRide.assignedDriver.vehicle?.model || ''}`
                  : 'Finding a nearby driver…'}
              </p>
            </div>
          </div>
          <Link to={`/rider/ride/${activeRide.id}`} className="uber-btn uber-btn-primary shrink-0">
            Track ride
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      )}

      {rideOptions.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Suggestions</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {rideOptions.map((cat) => {
              const Icon = cat.iconType === 'bike' ? Bike : Car;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => pickCategory(cat)}
                  className="flex flex-col items-start gap-3 rounded-2xl bg-[#f6f6f6] p-4 text-left transition-colors hover:bg-[#efefef] focus-visible:outline-2 focus-visible:outline-black cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-base font-bold">{cat.name}</span>
                    <span className="block text-sm text-[#5e5e5e]">{cat.tagline}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {savedPlaces.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Saved places</h2>
          <ul className="mt-2 divide-y divide-[#e2e2e2]">
            {savedPlaces.map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  onClick={() => pickPlace(place)}
                  className="flex w-full items-center gap-4 py-3 text-left hover:bg-[#f6f6f6] focus-visible:outline-2 focus-visible:outline-black cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#efefef]">
                    <MapPin size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium">{place.title}</span>
                    <span className="block truncate text-sm text-[#5e5e5e]">{place.address}</span>
                  </span>
                  <ChevronRight size={18} className="text-[#757575]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard title="Total rides" value={completedTrips.length + cancelledTrips.length} subtitle="All bookings" icon={Car} />
        <StatCard title="Completed" value={riderCompletedTripsCount} subtitle="Safe arrivals" icon={CheckCircle2} />
        <StatCard title="Cancelled" value={cancelledTrips.length} subtitle="No penalty fees" icon={Clock} />
        <StatCard title="Total spent" value={formatCurrency(riderTotalSpent)} subtitle="Completed trips" icon={DollarSign} />
      </section>

      <section>
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">Recent trips</h2>
          <Link to="/rider/trips" className="uber-link text-sm">View all</Link>
        </div>

        {recentTrips.length > 0 ? (
          <ul className="mt-2 divide-y divide-[#e2e2e2]">
            {recentTrips.map((trip) => (
              <li key={trip.id}>
                <Link
                  to={`/rider/trips/${trip.id}`}
                  className="flex items-center gap-4 py-4 hover:bg-[#f6f6f6] focus-visible:outline-2 focus-visible:outline-black"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#efefef] text-sm font-bold">
                    {trip.category?.name?.[0] || 'R'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-medium">{trip.destination?.name}</span>
                      <StatusBadge status={trip.status} />
                    </span>
                    <span className="block truncate text-sm text-[#5e5e5e]">
                      From {trip.pickup?.name} · {formatDateTime(trip.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-base font-bold">{formatCurrency(trip.finalFare || trip.estimatedFare)}</span>
                    <span className="block text-xs text-[#757575]">
                      {paymentLabel(trip.paymentMethod)}
                      {trip.status === 'completed' && trip.paymentStatus === 'unpaid' ? ' · Awaiting payment' : ''}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl bg-[#f6f6f6] p-6 text-center text-base text-[#5e5e5e]" role="status">
            {ridesLoaded ? 'No trips yet. Book your first ride to see it here.' : 'Loading your trips…'}
          </p>
        )}
      </section>
    </div>
  );
}
