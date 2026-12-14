import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Users, Route, Wallet } from 'lucide-react';
import { useRide } from '../../hooks/useRide';
import { formatCurrency, formatDistance, formatDuration, paymentLabel } from '../../utils/formatters';

export default function BookingConfirmation() {
  const navigate = useNavigate();
  const { bookingDraft, createRideRequest } = useRide();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const { pickup, destination, category } = bookingDraft;
  // Guards a direct visit to /rider/confirm with an incomplete or unpriced draft
  const draftReady = pickup && destination && category && pickup.id !== destination.id && bookingDraft.estimatedFare != null;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const createdRide = await createRideRequest({ ...bookingDraft });
      navigate(`/rider/ride/${createdRide.id}`);
    } catch (err) {
      setSubmitError(err.message || 'We could not request your ride. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const details = [
    { icon: Users, label: 'Ride', value: category?.name, meta: category?.capacity ? `Up to ${category.capacity} seats` : null },
    { icon: Route, label: 'Trip', value: formatDistance(bookingDraft.distanceKm), meta: `About ${formatDuration(bookingDraft.durationMins)}` },
    {
      icon: Wallet,
      label: 'Payment',
      value: paymentLabel(bookingDraft.paymentMethod),
      meta: bookingDraft.paymentMethod === 'cash' ? 'Pay the driver at drop-off' : 'Pay online after the trip',
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          to="/rider/book"
          className="inline-flex items-center gap-2 rounded-full px-1 py-1 text-sm font-medium text-[#5e5e5e] hover:text-black focus-visible:outline-2 focus-visible:outline-black"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to options
        </Link>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Review your ride</h1>
        <p className="mt-2 text-base text-[#5e5e5e]">Check the details, then request a driver.</p>
      </div>

      {!draftReady ? (
        <div className="rounded-2xl bg-[#f6f6f6] p-6">
          <h2 className="text-xl font-bold">Your trip isn't complete</h2>
          <p className="mt-2 text-base text-[#5e5e5e]">Choose a pickup, a different dropoff and a priced ride option first.</p>
          <Link to="/rider/book" className="uber-btn uber-btn-primary mt-5">Choose a ride</Link>
        </div>
      ) : (
        <>
          {/* Route */}
          <section className="rounded-2xl border border-[#e2e2e2] p-5 sm:p-6" aria-labelledby="route-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="route-title" className="text-xl font-bold">Route</h2>
              <Link to="/rider/book" className="uber-btn uber-btn-ghost uber-btn-sm">Edit</Link>
            </div>

            <ol className="relative mt-5 space-y-5">
              <span className="absolute bottom-[22px] left-[5px] top-[10px] w-px bg-black" aria-hidden="true" />
              <li className="relative flex gap-4">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-black ring-4 ring-white" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-sm text-[#757575]">Pickup</div>
                  <div className="text-base font-bold">{pickup.name}</div>
                  <div className="text-sm text-[#5e5e5e]">{pickup.address}</div>
                </div>
              </li>
              <li className="relative flex gap-4">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 bg-black ring-4 ring-white" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-sm text-[#757575]">Dropoff</div>
                  <div className="text-base font-bold">{destination.name}</div>
                  <div className="text-sm text-[#5e5e5e]">{destination.address}</div>
                </div>
              </li>
            </ol>
          </section>

          {/* Details */}
          <section className="rounded-2xl bg-[#f6f6f6] px-5 sm:px-6" aria-label="Trip details">
            {details.map(({ icon: Icon, label, value, meta }) => (
              <div key={label} className="flex items-center gap-4 border-b border-[#e2e2e2] py-4 last:border-b-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#efefef]" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-[#5e5e5e]">{label}</div>
                  <div className="text-base font-bold">{value}</div>
                </div>
                {meta && <div className="text-right text-sm text-[#5e5e5e]">{meta}</div>}
              </div>
            ))}
          </section>

          {/* Fare + action */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-base font-bold">Estimated fare</div>
                <div className="text-sm text-[#5e5e5e]">Taxes and fees included · final price set when you request</div>
              </div>
              <div className="text-3xl font-bold">{formatCurrency(bookingDraft.estimatedFare)}</div>
            </div>

            {submitError && (
              <p className="rounded-lg bg-[#fdecec] px-4 py-3 text-sm font-medium text-[#b3261e]" role="alert">
                {submitError}
              </p>
            )}

            <button
              type="button"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              onClick={handleConfirm}
              className="uber-btn uber-btn-primary uber-btn-block"
            >
              {isSubmitting ? 'Requesting…' : `Request ${category.name}`}
            </button>
          </section>
        </>
      )}
    </div>
  );
}
