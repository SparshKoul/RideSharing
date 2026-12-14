import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpDown, Bookmark, Banknote, CreditCard, Smartphone } from 'lucide-react';
import { useRide } from '../../hooks/useRide';
import { useAuth } from '../../hooks/useAuth';
import { useQuote } from '../../hooks/useQuote';
import LocationInput from '../../components/LocationInput';
import RideOptionCard from '../../components/RideOptionCard';
import MapPanel from '../../components/MapPanel';
import { placeFromSaved } from '../../data/locations';
import { RIDE_CATEGORIES } from '../../data/rideCategories';
import { formatCurrency, formatDistance, formatDuration } from '../../utils/formatters';

const PAYMENT_OPTIONS = [
  ['upi', 'UPI', Smartphone],
  ['card', 'Card', CreditCard],
  ['cash', 'Cash', Banknote],
];

export default function BookingPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { bookingDraft, updateBookingDraft, swapPickupAndDestination } = useRide();
  const { pickup, destination } = bookingDraft;
  const { quote, loading, error: quoteError } = useQuote(pickup, destination);

  const [validationError, setValidationError] = useState('');

  // Keep the latest server quote on the draft so the review page and dashboard use the same prices
  useEffect(() => {
    if (quote && quote !== bookingDraft.quote) updateBookingDraft({ quote });
  }, [quote, bookingDraft.quote, updateBookingDraft]);

  const categoryOptions = (quote?.options || [])
    .map((opt) => {
      const local = RIDE_CATEGORIES.find((c) => c.id === opt.slug);
      return { ...local, id: opt.slug, name: local?.name || opt.name, capacity: opt.capacity ?? local?.capacity, estimatedFare: opt.fare };
    });
  const selectedOption = categoryOptions.find((c) => c.id === bookingDraft.category?.id);
  const routeReady = pickup && destination;

  const handleSavedPlace = (p) => {
    const place = placeFromSaved(p);
    if (place) updateBookingDraft({ destination: place });
  };

  const handleProceed = () => {
    if (!pickup || !destination) {
      setValidationError('Please select both a pickup and a destination.');
      return;
    }
    if (pickup.id === destination.id) {
      setValidationError('Pickup and destination cannot be the same location.');
      return;
    }
    if (!quote) {
      setValidationError(quoteError || 'Prices are still loading. Try again in a moment.');
      return;
    }
    if (!selectedOption) {
      setValidationError('Please choose a vehicle option.');
      return;
    }
    setValidationError('');
    navigate('/rider/confirm');
  };

  let optionsStatus = '';
  if (!routeReady) optionsStatus = 'Enter a pickup and dropoff to see prices for every option.';
  else if (loading) optionsStatus = 'Getting prices…';
  else if (quoteError) optionsStatus = quoteError;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-x-8">
      <div className="lg:col-start-1">
        <h1 className="text-3xl font-bold sm:text-4xl">Get a ride</h1>
        <p className="mt-2 text-base text-[#5e5e5e]">Compare upfront prices for every option.</p>
      </div>

      {/* Map: under the title on mobile, pinned beside the panel on desktop */}
      <div className="self-start lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <MapPanel
          pickup={pickup}
          destination={destination}
          routeGeometry={quote?.geometry}
          height="h-56 sm:h-72 lg:h-[calc(100vh-8rem)] lg:min-h-[480px]"
        />
      </div>

      {/* Form + vehicle options */}
      <div className="min-w-0 lg:col-start-1">
        <section aria-label="Pickup and dropoff">
          <div className="relative space-y-3">
            <span className="pointer-events-none absolute bottom-[28px] left-[20.5px] top-[28px] z-[1] w-px bg-black" aria-hidden="true" />
            <LocationInput
              label="Pickup location"
              placeholder="Pickup location"
              value={pickup}
              onChange={(loc) => updateBookingDraft({ pickup: loc })}
              near={destination}
              isPickup={true}
            />
            <LocationInput
              label="Dropoff location"
              placeholder="Dropoff location"
              value={destination}
              onChange={(loc) => updateBookingDraft({ destination: loc })}
              near={pickup}
              isPickup={false}
            />
            <button
              type="button"
              onClick={swapPickupAndDestination}
              className="absolute right-12 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#e2e2e2] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.16)] hover:bg-[#efefef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              aria-label="Swap pickup and dropoff"
            >
              <ArrowUpDown size={16} />
            </button>
          </div>

          {currentUser?.savedPlaces?.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm text-[#5e5e5e]">Saved places</span>
              {currentUser.savedPlaces.map((p) => {
                const active = destination?.id === (p.locationId || p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSavedPlace(p)}
                    aria-pressed={active}
                    aria-label={`Set dropoff to ${p.title}`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                      active ? 'bg-black text-white' : 'bg-[#efefef] text-black hover:bg-[#e2e2e2]'
                    }`}
                  >
                    <Bookmark size={14} aria-hidden="true" />
                    {p.title}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {validationError && (
          <p className="mt-4 rounded-lg bg-[#fdecec] px-4 py-3 text-sm font-medium text-[#b3261e]" role="alert">
            {validationError}
          </p>
        )}

        <section className="mt-8" aria-labelledby="ride-options-title">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="ride-options-title" className="text-2xl font-bold">Choose a ride</h2>
            {quote && (
              <span className="text-sm text-[#5e5e5e]">
                {quote.estimated ? 'About ' : ''}
                {formatDistance(quote.distanceKm)} · {formatDuration(quote.durationMins)}
              </span>
            )}
          </div>

          {optionsStatus ? (
            <p
              className={`mt-3 rounded-2xl px-4 py-4 text-sm ${quoteError && !loading ? 'bg-[#fdecec] font-medium text-[#b3261e]' : 'bg-[#f6f6f6] text-[#5e5e5e]'}`}
              role={quoteError && !loading ? 'alert' : 'status'}
            >
              {optionsStatus}
            </p>
          ) : (
            <div className="mt-3 space-y-1" role="radiogroup" aria-labelledby="ride-options-title">
              {categoryOptions.map((cat) => (
                <RideOptionCard
                  key={cat.id}
                  category={cat}
                  isSelected={bookingDraft.category?.id === cat.id}
                  onSelect={() => updateBookingDraft({ category: RIDE_CATEGORIES.find((c) => c.id === cat.id) || cat })}
                />
              ))}
            </div>
          )}
        </section>

        <section className="mt-6" aria-labelledby="payment-title">
          <h2 id="payment-title" className="text-base font-bold">Payment</h2>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="payment-title">
            {PAYMENT_OPTIONS.map(([value, label, Icon]) => {
              const active = bookingDraft.paymentMethod === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => updateBookingDraft({ paymentMethod: value })}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                    active ? 'bg-black text-white' : 'bg-[#efefef] text-black hover:bg-[#e2e2e2]'
                  }`}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-[#5e5e5e]">
            {bookingDraft.paymentMethod === 'cash' ? 'Pay your driver in cash at the end of the trip.' : 'You pay online after the trip.'}
          </p>
        </section>

        {/* Request bar: sticks above the mobile tab bar while scrolling the list */}
        <div className="sticky bottom-[72px] z-20 -mx-4 mt-4 border-t border-[#e2e2e2] bg-white px-4 py-4 sm:-mx-6 sm:px-6 md:bottom-0 lg:mx-0 lg:px-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-base font-bold">{selectedOption?.name || 'No ride selected'}</div>
              <div className="text-sm text-[#5e5e5e]">Taxes and fees included</div>
            </div>
            <div className="shrink-0 text-xl font-bold">
              {selectedOption ? formatCurrency(selectedOption.estimatedFare) : '—'}
            </div>
          </div>
          <button type="button" onClick={handleProceed} className="uber-btn uber-btn-primary uber-btn-block">
            {selectedOption ? `Review ${selectedOption.name}` : 'Review request'}
          </button>
        </div>
      </div>
    </div>
  );
}
