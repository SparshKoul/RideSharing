import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bike, Car, Clock, X } from 'lucide-react';
import { useRide } from '../hooks/useRide';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, formatDistance, formatDuration } from '../utils/formatters';

const RESPOND_SECONDS = 20;
const DRIVER_ACTIVE = ['driver_assigned', 'driver_arriving', 'in_progress'];

/**
 * Uber-style "new ride request" pop-up for online drivers. Shown on every driver page
 * whenever an open request appears (rides are refreshed by the poll in App.jsx).
 */
export default function IncomingRequestModal() {
  const { rides, driverOnline, rejectedRideIds = [], driverRejectRide, driverAcceptRide } = useRide();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const onTrip = rides.some((r) => r.driverId === currentUser?.id && DRIVER_ACTIVE.includes(r.status));
  const request = !driverOnline || onTrip
    ? null
    : rides.find((r) => r.status === 'searching' && !rejectedRideIds.includes(r.id));

  if (!request) return null;
  return (
    <RequestCard
      key={request.id}
      ride={request}
      busy={busy}
      onDecline={() => driverRejectRide(request.id)}
      onAccept={async () => {
        setBusy(true);
        const ok = await driverAcceptRide(request.id);
        setBusy(false);
        if (ok) navigate('/driver/active');
        else driverRejectRide(request.id); // taken by someone else: stop showing it
      }}
    />
  );
}

function RequestCard({ ride, busy, onAccept, onDecline }) {
  const [left, setLeft] = useState(RESPOND_SECONDS);

  useEffect(() => {
    const id = window.setInterval(() => setLeft((s) => s - 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (left <= 0 && !busy) onDecline();
  }, [left, busy, onDecline]);

  const Icon = ride.category?.id === 'moto' ? Bike : Car;
  const earnings = ride.driverEarnings || Math.round((ride.estimatedFare || 0) * 0.82);

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="incoming-title"
        aria-describedby="incoming-route"
        className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white text-black shadow-[0_4px_16px_rgba(0,0,0,0.24)] sm:rounded-2xl"
      >
        <div className="h-1 bg-[#efefef]" aria-hidden="true">
          <div
            className="h-full bg-black transition-[width] duration-1000 ease-linear"
            style={{ width: `${(Math.max(left, 0) / RESPOND_SECONDS) * 100}%` }}
          />
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#efefef]">
                <Icon size={22} aria-hidden="true" />
              </span>
              <div>
                <h2 id="incoming-title" className="text-xl font-bold">New ride request</h2>
                <p className="text-sm text-[#5e5e5e]">
                  {ride.category?.name || 'Ride'} · {ride.riderName || 'Rider'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDecline}
              className="rounded-full p-2 hover:bg-[#efefef]"
              aria-label="Dismiss request"
            >
              <X size={20} />
            </button>
          </div>

          <div className="mt-5 flex items-end justify-between">
            <div>
              <div className="text-4xl font-bold">{formatCurrency(earnings)}</div>
              <div className="text-sm text-[#5e5e5e]">Your earnings · fare {formatCurrency(ride.estimatedFare)}</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-[#efefef] px-3 py-1.5 text-sm font-medium" aria-live="off">
              <Clock size={14} aria-hidden="true" /> {Math.max(left, 0)}s
            </div>
          </div>

          <ol id="incoming-route" className="relative mt-5 space-y-4 rounded-xl bg-[#f6f6f6] p-4">
            <span className="absolute left-[21px] top-[26px] bottom-[26px] w-px bg-black" aria-hidden="true" />
            <li className="relative flex items-start gap-3">
              <span className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-black ring-4 ring-[#f6f6f6]" aria-hidden="true" />
              <span>
                <span className="block text-xs text-[#5e5e5e]">Pickup</span>
                <span className="font-medium">{ride.pickup?.name || 'Pickup'}</span>
              </span>
            </li>
            <li className="relative flex items-start gap-3">
              <span className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 bg-black ring-4 ring-[#f6f6f6]" aria-hidden="true" />
              <span>
                <span className="block text-xs text-[#5e5e5e]">Dropoff</span>
                <span className="font-medium">{ride.destination?.name || 'Dropoff'}</span>
              </span>
            </li>
          </ol>
          <p className="mt-3 text-sm text-[#5e5e5e]">
            {formatDistance(ride.distanceKm)} · {formatDuration(ride.durationMins)} trip
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={onDecline} className="uber-btn uber-btn-ghost" disabled={busy}>
              Decline
            </button>
            <button type="button" onClick={onAccept} className="uber-btn uber-btn-primary" disabled={busy} autoFocus>
              {busy ? 'Accepting…' : 'Accept'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
