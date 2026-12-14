import React from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useRide } from '../../hooks/useRide';
import StatusBadge from '../../components/StatusBadge';
import DriverCard from '../../components/DriverCard';
import MapPanel from '../../components/MapPanel';
import { formatCurrency, formatDistance, formatDuration, formatDateTime, paymentLabel, shortRideId } from '../../utils/formatters';

export default function TripDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { rides, ridesLoaded, updateBookingDraft } = useRide();

  const trip = rides.find((r) => r.id === id);

  if (!trip && !ridesLoaded) {
    return (
      <p className="mx-auto max-w-md rounded-2xl bg-[#f6f6f6] px-6 py-12 text-center text-base text-[#5e5e5e]" role="status">
        Loading your trip…
      </p>
    );
  }

  if (!trip) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-[#f6f6f6] px-6 py-12 text-center">
        <h1 className="text-3xl font-bold">Trip not found</h1>
        <p className="mt-2 text-base text-[#5e5e5e]">We couldn't find this trip in your history.</p>
        <Link to="/rider/trips" className="uber-btn uber-btn-primary mt-6">
          Back to trips
        </Link>
      </div>
    );
  }

  const isCancelled = trip.status === 'cancelled';
  const total = trip.finalFare || trip.estimatedFare;
  const isPaid = trip.paymentStatus === 'paid';
  const fareRows = [
    ['Ride', trip.category?.name || 'Ride'],
    ['Distance', trip.distanceKm != null ? formatDistance(trip.distanceKm) : '—'],
    ['Time', trip.durationMins != null ? formatDuration(trip.durationMins) : '—'],
    ['Payment', `${paymentLabel(trip.paymentMethod)}${trip.status === 'completed' && trip.paymentStatus ? ` · ${isPaid ? 'Paid' : 'Awaiting payment'}` : ''}`],
  ];
  const dateLabel = isCancelled
    ? `Cancelled · ${formatDateTime(trip.createdAt)}`
    : trip.status === 'completed'
      ? `Completed · ${formatDateTime(trip.completedAt || trip.createdAt)}`
      : `Booked · ${formatDateTime(trip.createdAt)}`;

  const handleBookAgain = () => {
    updateBookingDraft({ pickup: trip.pickup, destination: trip.destination, category: trip.category });
    navigate('/rider/book');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          to="/rider/trips"
          className="inline-flex items-center gap-1.5 rounded-full py-1 text-sm font-medium text-[#5e5e5e] hover:text-black"
        >
          <ArrowLeft size={16} />
          Your trips
        </Link>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Trip to {trip.destination?.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#5e5e5e]">
          <StatusBadge status={trip.status} />
          <span>{dateLabel}</span>
          <span aria-hidden="true">·</span>
          <span>Trip {shortRideId(trip.id)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5 lg:order-last">
          <MapPanel
            pickup={trip.pickup}
            destination={trip.destination}
            routeGeometry={trip.routeGeometry}
            height="h-64 sm:h-80 lg:h-[28rem]"
          />
        </div>

        <div className="space-y-6 lg:col-span-7">
          {/* Route */}
          <section className="relative space-y-4 rounded-2xl bg-[#f6f6f6] p-5" aria-label="Route">
            <span className="absolute left-[24px] top-[30px] bottom-[30px] w-px bg-black" aria-hidden="true" />
            <div className="flex items-start gap-4">
              <span className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-black ring-4 ring-[#f6f6f6]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-sm text-[#757575]">Pickup</div>
                <div className="text-base font-medium">{trip.pickup?.name}</div>
                {trip.pickup?.address && <div className="text-sm text-[#5e5e5e]">{trip.pickup.address}</div>}
              </div>
            </div>
            <div className="flex items-start gap-4">
              <span className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 bg-black ring-4 ring-[#f6f6f6]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-sm text-[#757575]">Dropoff</div>
                <div className="text-base font-medium">{trip.destination?.name}</div>
                {trip.destination?.address && <div className="text-sm text-[#5e5e5e]">{trip.destination.address}</div>}
              </div>
            </div>
          </section>

          {/* Receipt */}
          <section className="rounded-2xl border border-[#e2e2e2] p-5" aria-labelledby="receipt-title">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="receipt-title" className="text-xl font-bold">Receipt</h2>
              <span className="text-sm text-[#757575]">{paymentLabel(trip.paymentMethod)}</span>
            </div>

            {isCancelled ? (
              <p className="mt-3 text-base text-[#5e5e5e]">
                This trip was cancelled{trip.cancellationReason ? ` (${trip.cancellationReason.toLowerCase()})` : ''}. You
                weren't charged.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#e2e2e2]">
                {fareRows.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-3 text-base">
                    <span className="text-[#5e5e5e]">{label}</span>
                    <span className="text-right">{value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-2 flex items-center justify-between gap-4 border-t-2 border-black pt-4">
              <span className="text-base font-bold">{isCancelled ? 'Total charged' : 'Total'}</span>
              <span className="text-2xl font-bold">{formatCurrency(isCancelled ? 0 : total)}</span>
            </div>
            {trip.status === 'completed' && trip.paymentStatus && (
              <p className={`mt-2 text-sm font-medium ${isPaid ? 'text-[#05944f]' : 'text-[#8a5300]'}`}>
                {isPaid
                  ? `Paid with ${paymentLabel(trip.paymentMethod)}.`
                  : trip.paymentMethod === 'cash'
                    ? `Pay ${formatCurrency(total)} in cash to your driver.`
                    : 'Awaiting payment.'}
                {!isPaid && trip.paymentMethod !== 'cash' && (
                  <Link to={`/rider/ride/${trip.id}`} className="uber-link ml-1">Pay now</Link>
                )}
              </p>
            )}
          </section>

          {trip.assignedDriver && (
            <section aria-labelledby="driver-title">
              <h2 id="driver-title" className="mb-3 text-xl font-bold">Your driver</h2>
              <DriverCard driver={trip.assignedDriver} />
            </section>
          )}

          <button type="button" onClick={handleBookAgain} className="uber-btn uber-btn-primary uber-btn-block sm:w-auto">
            <RotateCcw size={16} />
            Book again
          </button>
        </div>
      </div>
    </div>
  );
}
