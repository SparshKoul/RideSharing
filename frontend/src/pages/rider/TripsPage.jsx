import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, ChevronRight, Navigation } from 'lucide-react';
import { useRide } from '../../hooks/useRide';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { formatCurrency, formatDistance, formatDuration, formatDateTime } from '../../utils/formatters';

const FILTERS = [
  ['all', 'All'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
];

const LIVE = ['searching', 'driver_assigned', 'driver_arriving', 'in_progress'];

export default function TripsPage() {
  const navigate = useNavigate();
  const { rides, ridesLoaded } = useRide();
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'completed', 'cancelled'

  const filteredTrips = rides.filter((trip) => {
    if (filterStatus === 'all') return true;
    return trip.status === filterStatus;
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">Your trips</h1>
        <p className="mt-2 text-base text-[#5e5e5e]">Past rides, receipts and routes.</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter trips">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilterStatus(value)}
            aria-pressed={filterStatus === value}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              filterStatus === value ? 'bg-black text-white' : 'bg-[#efefef] text-black hover:bg-[#e2e2e2]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!ridesLoaded && rides.length === 0 ? (
        <p className="rounded-2xl bg-[#f6f6f6] p-6 text-center text-base text-[#5e5e5e]" role="status">
          Loading your trips…
        </p>
      ) : filteredTrips.length > 0 ? (
        <ul className="divide-y divide-[#e2e2e2] border-y border-[#e2e2e2]">
          {filteredTrips.map((trip) => {
            // live rides open the tracking screen, finished ones open the receipt
            const to = LIVE.includes(trip.status) ? `/rider/ride/${trip.id}` : `/rider/trips/${trip.id}`;
            return (
              <li key={trip.id}>
                <Link
                  to={to}
                  className="flex items-center gap-4 py-4 transition-colors hover:bg-[#f6f6f6] focus-visible:outline-2 focus-visible:outline-black sm:px-3"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]" aria-hidden="true">
                    <Car size={20} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-medium">{trip.destination?.name}</div>
                    <div className="truncate text-sm text-[#5e5e5e]">From {trip.pickup?.name}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#757575]">
                      <span>{formatDateTime(trip.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{trip.category?.name || 'Ride'}</span>
                      <StatusBadge status={trip.status} />
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-base font-bold">
                      {trip.status === 'cancelled' ? formatCurrency(0) : formatCurrency(trip.finalFare || trip.estimatedFare)}
                    </div>
                    <div className="hidden text-sm text-[#757575] sm:block">
                      {formatDistance(trip.distanceKm)} · {formatDuration(trip.durationMins)}
                    </div>
                  </div>
                  <ChevronRight size={18} className="hidden shrink-0 text-[#757575] sm:block" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title="No trips yet"
          description={`You don't have any ${filterStatus !== 'all' ? `${filterStatus} ` : ''}trips yet.`}
          actionLabel="Request a ride"
          onAction={() => navigate('/rider/book')}
          icon={Navigation}
        />
      )}
    </div>
  );
}
