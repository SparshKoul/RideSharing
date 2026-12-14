import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Check, CheckCircle2, Share2, Star, Compass, Banknote, CreditCard } from 'lucide-react';
import { useRide } from '../../hooks/useRide';
import { useAuth } from '../../hooks/useAuth';
import MapPanel from '../../components/MapPanel';
import StatusBadge from '../../components/StatusBadge';
import DriverCard from '../../components/DriverCard';
import ConfirmModal from '../../components/ConfirmModal';
import { formatCurrency, formatDistance, formatDuration, formatDateTime, paymentLabel, shortRideId } from '../../utils/formatters';

const CANCELLATION_REASONS = [
  'Wait time is too long',
  'Driver not moving toward pickup',
  'Changed my travel plans',
  'Booked by mistake',
  'Found alternative transit',
];

const STEPS = [
  { key: 'searching', title: 'Finding your driver', desc: 'Matching with verified drivers nearby' },
  { key: 'driver_assigned', title: 'Driver assigned', desc: 'Your driver is heading to pickup' },
  { key: 'driver_arriving', title: 'Driver at pickup', desc: 'Meet your driver and share your PIN' },
  { key: 'in_progress', title: 'On the way', desc: 'Heading to your destination' },
  { key: 'completed', title: 'Arrived', desc: 'You have reached your destination' },
];
const STATUS_ORDER = STEPS.map((s) => s.key);

function headlineFor(ride) {
  const driver = ride.assignedDriver?.name?.split(' ')[0] || 'Your driver';
  switch (ride.status) {
    case 'searching':
      return ['Finding your driver', 'This usually takes a few seconds'];
    case 'driver_assigned':
      return [`${driver} is on the way`, 'Heading to your pickup'];
    case 'driver_arriving':
      return [`${driver} has arrived`, 'Meet at the pickup point and share your PIN'];
    case 'in_progress':
      return [`Heading to ${ride.destination?.name ?? 'your destination'}`, `About ${formatDuration(ride.durationMins)} to go`];
    case 'completed':
      return ["You've arrived", `Dropped off at ${ride.destination?.name ?? 'your destination'}`];
    case 'cancelled':
      return ['Ride cancelled', ride.cancellationReason || 'This ride was cancelled'];
    default:
      return ['Your ride', ''];
  }
}

export default function ActiveRidePage() {
  const { id } = useParams();
  const { rides, ridesLoaded, activeRide, cancelRide, submitRideRating, payForRide, addToast } = useRide();
  const { currentUser } = useAuth();

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [paying, setPaying] = useState(false);

  // /rider/ride/:id shows that ride only; /rider/active falls back to the live ride, then the latest one
  const ride = id ? rides.find((r) => r.id === id) : activeRide || rides[0];

  if (!ride && !ridesLoaded) {
    return (
      <p className="mx-auto max-w-md rounded-2xl bg-[#f6f6f6] px-6 py-12 text-center text-base text-[#5e5e5e]" role="status">
        Loading your trip…
      </p>
    );
  }

  if (!ride) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-[#f6f6f6] px-6 py-12 text-center">
        <h1 className="text-3xl font-bold">Ride not found</h1>
        <p className="mt-2 text-base text-[#5e5e5e]">We couldn't find this trip. It may have been removed.</p>
        <Link to="/rider/dashboard" className="uber-btn uber-btn-primary mt-6">
          Return to home
        </Link>
      </div>
    );
  }

  const isCancellable = ['searching', 'driver_assigned', 'driver_arriving'].includes(ride.status);
  const isLive = ride.status !== 'completed' && ride.status !== 'cancelled';
  const showPin = Boolean(ride.otp) && (ride.status === 'driver_assigned' || ride.status === 'driver_arriving');
  const fare = ride.finalFare || ride.estimatedFare;
  const unpaid = ride.status === 'completed' && ride.paymentStatus === 'unpaid';
  const alreadyRated = ratingSubmitted || ride.rating != null;
  const currentIndex = STATUS_ORDER.indexOf(ride.status);
  const [headline, subline] = headlineFor(ride);

  const handleConfirmCancel = () => {
    cancelRide(ride.id, selectedReason);
  };

  const handleSubmitRating = (e) => {
    e.preventDefault();
    submitRideRating(ride.id, ratingVal, ratingComment);
    setRatingSubmitted(true);
  };

  const handlePay = async () => {
    setPaying(true);
    await payForRide(ride.id);
    setPaying(false);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/rider/ride/${ride.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My RideEzz trip', text: `Track my ride to ${ride.destination?.name}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        addToast('Trip link copied to clipboard', 'success');
      }
    } catch {
      // share sheet dismissed or clipboard blocked; nothing to do
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-8">
      {/* Map: top on mobile, right on desktop */}
      <div className="lg:sticky lg:top-20 lg:order-last">
        <MapPanel
          pickup={ride.pickup}
          destination={ride.destination}
          routeGeometry={ride.routeGeometry}
          driverLocation={isLive ? ride.driverLocation : null}
          height="h-72 sm:h-96 lg:h-[calc(100vh-7rem)]"
        />
      </div>

      {/* Trip panel */}
      <div className="space-y-6">
        <section aria-live="polite">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#5e5e5e]">
            <StatusBadge status={ride.status} />
            <span>Trip {shortRideId(ride.id)}</span>
            {ride.category?.name && (
              <>
                <span aria-hidden="true">·</span>
                <span>{ride.category.name}</span>
              </>
            )}
          </div>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{headline}</h1>
          {subline && <p className="mt-2 text-base text-[#5e5e5e]">{subline}</p>}
          <p className="mt-1 text-sm text-[#757575]">
            Booked {currentUser?.name ? `by ${currentUser.name} ` : ''}· {formatDateTime(ride.createdAt)}
          </p>
        </section>

        {showPin && (
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#f6f6f6] p-5">
            <div>
              <div className="text-base font-bold">Your ride PIN</div>
              <div className="text-sm text-[#5e5e5e]">Share it with your driver to start the trip</div>
            </div>
            <div
              className="shrink-0 rounded-full bg-black px-5 py-2.5 text-2xl font-bold tracking-[0.3em] text-white"
              aria-label={`Ride PIN ${String(ride.otp).split('').join(' ')}`}
            >
              {ride.otp}
            </div>
          </div>
        )}

        {/* Driver */}
        {ride.assignedDriver ? (
          <DriverCard driver={ride.assignedDriver} />
        ) : (
          ride.status === 'searching' && (
            <div className="flex items-center gap-4 rounded-2xl bg-[#f6f6f6] p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]">
                <Compass size={20} className="uber-pulse-soft" />
              </span>
              <p className="text-sm text-[#5e5e5e]">
                Looking for highly rated drivers near your pickup. One will be assigned automatically.
              </p>
            </div>
          )
        )}

        {/* Progress timeline */}
        {ride.status !== 'cancelled' && (
          <section aria-labelledby="timeline-title">
            <h2 id="timeline-title" className="text-xl font-bold">Trip progress</h2>
            <ol className="mt-4">
              {STEPS.map((step, index) => {
                const isPassed = currentIndex > index || ride.status === 'completed';
                const isCurrent = ride.status === step.key && ride.status !== 'completed';
                return (
                  <li key={step.key} className="relative flex gap-4 pb-5 last:pb-0" aria-current={isCurrent ? 'step' : undefined}>
                    {index < STEPS.length - 1 && (
                      <span
                        className={`absolute left-[11px] top-7 bottom-1 w-0.5 ${isPassed ? 'bg-black' : 'bg-[#e2e2e2]'}`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        isPassed
                          ? 'bg-black text-white'
                          : isCurrent
                            ? 'border-2 border-black bg-white'
                            : 'border-2 border-[#e2e2e2] bg-white'
                      }`}
                      aria-hidden="true"
                    >
                      {isPassed && <Check size={14} strokeWidth={3} />}
                      {isCurrent && <span className="h-2 w-2 rounded-full bg-[#05944f] uber-pulse-soft" />}
                    </span>
                    <div className="-mt-0.5">
                      <div className={`text-base font-medium ${isPassed || isCurrent ? 'text-black' : 'text-[#757575]'}`}>
                        {step.title}
                        <span className="sr-only">{isPassed ? ' (done)' : isCurrent ? ' (current)' : ''}</span>
                      </div>
                      <div className="text-sm text-[#5e5e5e]">{step.desc}</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Route + fare */}
        <section className="rounded-2xl border border-[#e2e2e2]">
          <div className="relative space-y-4 p-5">
            <span className="absolute left-[24px] top-[30px] bottom-[30px] w-px bg-black" aria-hidden="true" />
            <div className="flex items-start gap-4">
              <span className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-black ring-4 ring-white" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-sm text-[#757575]">Pickup</div>
                <div className="truncate text-base font-medium">{ride.pickup?.name}</div>
                {ride.pickup?.address && <div className="truncate text-sm text-[#5e5e5e]">{ride.pickup.address}</div>}
              </div>
            </div>
            <div className="flex items-start gap-4">
              <span className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 bg-black ring-4 ring-white" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-sm text-[#757575]">Dropoff</div>
                <div className="truncate text-base font-medium">{ride.destination?.name}</div>
                {ride.destination?.address && <div className="truncate text-sm text-[#5e5e5e]">{ride.destination.address}</div>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 border-t border-[#e2e2e2] p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]">
              <Banknote size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-base font-medium">
                {paymentLabel(ride.paymentMethod)}
                {ride.status === 'completed' && ride.paymentStatus && (
                  <span className={`ml-2 text-sm font-medium ${unpaid ? 'text-[#8a5300]' : 'text-[#05944f]'}`}>
                    {unpaid ? 'Awaiting payment' : 'Paid'}
                  </span>
                )}
              </div>
              <div className="text-sm text-[#5e5e5e]">
                {formatDistance(ride.distanceKm)} · {formatDuration(ride.durationMins)}
              </div>
            </div>
            <div className="text-xl font-bold">{formatCurrency(fare)}</div>
          </div>
        </section>

        {/* Actions */}
        {isLive && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleShare} className="uber-btn uber-btn-ghost">
              <Share2 size={16} />
              Share trip
            </button>
            {isCancellable && (
              <button type="button" onClick={() => setIsCancelModalOpen(true)} className="uber-btn uber-btn-danger">
                Cancel ride
              </button>
            )}
          </div>
        )}

        {/* Payment after completion */}
        {unpaid &&
          (ride.paymentMethod === 'cash' ? (
            <div className="flex items-center gap-4 rounded-2xl bg-[#f6f6f6] p-5" role="status">
              <Banknote size={22} className="shrink-0" aria-hidden="true" />
              <p className="text-base font-medium">Pay {formatCurrency(fare)} in cash to your driver</p>
            </div>
          ) : (
            <section className="rounded-2xl bg-[#f6f6f6] p-5" aria-labelledby="pay-title">
              <h2 id="pay-title" className="text-xl font-bold">Pay for your trip</h2>
              <p className="mt-1 text-sm text-[#5e5e5e]">Pay securely with {paymentLabel(ride.paymentMethod)} through Razorpay.</p>
              <button
                type="button"
                onClick={handlePay}
                disabled={paying}
                aria-busy={paying}
                className="uber-btn uber-btn-primary uber-btn-block mt-4"
              >
                <CreditCard size={16} aria-hidden="true" />
                {paying ? 'Opening payment…' : `Pay ${formatCurrency(fare)}`}
              </button>
            </section>
          ))}

        {/* Rating after completion */}
        {ride.status === 'completed' && (
          <section className="rounded-2xl border border-[#e2e2e2] p-5" aria-labelledby="rating-title">
            <h2 id="rating-title" className="text-xl font-bold">How was your ride?</h2>

            {!alreadyRated ? (
              <form onSubmit={handleSubmitRating} className="mt-4 space-y-4">
                <fieldset>
                  <legend className="uber-label">Rating</legend>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingVal(star)}
                        className="rounded-full p-1.5 transition-colors hover:bg-[#efefef]"
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        aria-pressed={star === ratingVal}
                      >
                        <Star size={28} fill={star <= ratingVal ? '#000000' : 'none'} strokeWidth={1.5} />
                      </button>
                    ))}
                    <span className="ml-2 text-sm text-[#5e5e5e]">{ratingVal} of 5</span>
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="rating-comment" className="uber-label">
                    Add a note (optional)
                  </label>
                  <input
                    id="rating-comment"
                    type="text"
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="e.g. Smooth drive and on-time pickup"
                    className="uber-input"
                  />
                </div>

                <button type="submit" className="uber-btn uber-btn-primary uber-btn-block">
                  Submit rating
                </button>
              </form>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-base text-[#5e5e5e]">
                <CheckCircle2 size={20} className="shrink-0 text-[#05944f]" />
                Thanks! Your feedback has been saved.
              </p>
            )}

            <Link to={`/rider/trips/${ride.id}`} className="uber-btn uber-btn-ghost uber-btn-block mt-3">
              View receipt
            </Link>
          </section>
        )}

        {ride.status === 'cancelled' && (
          <Link to="/rider/book" className="uber-btn uber-btn-primary uber-btn-block">
            Request a new ride
          </Link>
        )}
      </div>

      {/* Cancellation Modal */}
      <ConfirmModal
        isOpen={isCancelModalOpen}
        title="Cancel this ride?"
        description="You won't be charged a cancellation fee."
        confirmLabel="Cancel ride"
        cancelLabel="Keep ride"
        isDanger={true}
        onConfirm={handleConfirmCancel}
        onClose={() => setIsCancelModalOpen(false)}
      >
        <div>
          <label htmlFor="cancel-reason" className="uber-label">
            Reason for cancelling
          </label>
          <select
            id="cancel-reason"
            value={selectedReason}
            onChange={(e) => setSelectedReason(e.target.value)}
            className="uber-input"
          >
            {CANCELLATION_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </ConfirmModal>
    </div>
  );
}
