import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, Car, Bike, Sparkles, Users, Leaf, Crown, ChevronDown, ChevronRight, ArrowUpDown, MapPin } from 'lucide-react';
import { MOCK_LOCATIONS, DEFAULT_PICKUP, DEFAULT_DESTINATION } from '../../data/locations';
import { RIDE_CATEGORIES } from '../../data/rideCategories';
import { useQuote } from '../../hooks/useQuote';
import LocationInput from '../../components/LocationInput';
import MapPanel from '../../components/MapPanel';
import { formatCurrency, formatDistance, formatDuration } from '../../utils/formatters';
import { useRideStore } from '../../store/rideStore';
import { useAuth } from '../../hooks/useAuth';
import AuthModal from '../../components/AuthModal';

const CURRENT_YEAR = new Date().getFullYear();

const categoryIcons = { bike: Bike, car: Car, sparkles: Sparkles, users: Users, zap: Leaf, crown: Crown };

const NAV_LINKS = [
  ['Ride', '/rider/book'],
  ['Drive', '/driver'],
  ['Trips', '/rider/trips'],
  ['Help', '/help'],
];

const STEPS = [
  ['Set your trip', 'Search any address or use your location. The road distance and your fare show up before you book.'],
  ['Get matched', 'Your request goes straight to online drivers nearby with the right vehicle. The first to accept is on the way.'],
  ['Ride and pay', 'Share your 4-digit PIN to start, follow the trip live, then pay by UPI, card or cash.'],
];

const LIVE_FACTS = [
  ['A PIN for every trip', 'Your driver can only start the trip with the 4-digit PIN shown on your screen.'],
  ['Live on the map', 'Watch your driver’s car move toward you, from acceptance to drop-off.'],
  ['Pay how you like', 'UPI or card through Razorpay when the trip ends, or cash to your driver.'],
];

const FAQS = [
  ['How do I request a ride?', 'Enter a pickup and a destination, choose a vehicle, then tap Request now. You can follow your driver on the live map from request to drop-off.'],
  ['Can I see the fare before I book?', 'Yes. Every vehicle shows an upfront price worked out from the road distance and travel time. The price you see is the price you pay.'],
  ['How do I pay?', 'Pick UPI, card or cash before you book. UPI and card are paid securely through Razorpay when the trip ends; for cash, pay your driver directly.'],
  ['How does matching work?', 'Your request goes instantly to online drivers with the right vehicle type. The first driver to accept gets the trip.'],
  ['Can I drive with RideEzz?', 'Yes. Create a driver account, add your vehicle, go online and accept requests near you. Your earnings are tracked in the driver console.'],
];

// Shared class strings: one radius (8px) for controls, hairlines instead of boxes.
const container = 'mx-auto w-full max-w-[1280px] px-5 sm:px-10';
const btn = 'inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3.5 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2';
const btnDark = `${btn} bg-black text-white hover:bg-[#333] focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-40`;
const btnLight = `${btn} bg-white text-black hover:bg-[#e2e2e2] focus-visible:outline-white`;
const h2 = 'text-[38px] font-bold leading-[1.05] tracking-[-0.02em] sm:text-5xl';

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();
  const updateBookingDraft = useRideStore((state) => state.updateBookingDraft);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pickup, setPickup] = useState(DEFAULT_PICKUP);
  const [destination, setDestination] = useState(DEFAULT_DESTINATION);
  const [selectedCategory, setSelectedCategory] = useState(RIDE_CATEGORIES[0]);
  const [requested, setRequested] = useState(false);

  const sameLocation = Boolean(pickup && destination && pickup.id === destination.id);
  const routeReady = Boolean(pickup && destination) && !sameLocation;

  // Public server quote: the same prices the booking flow uses
  const { quote, loading: quoteLoading, error: quoteError } = useQuote(routeReady ? pickup : null, destination);
  const fareFor = (cat) => quote?.options?.find((o) => o.slug === cat.id)?.fare ?? null;
  const estimatedFare = fareFor(selectedCategory);
  const appHome = role === 'driver' ? '/driver' : '/rider/dashboard';

  const openAuth = (mode) => {
    setAuthMode(mode);
    setAuthOpen(true);
    setMobileMenuOpen(false);
  };

  const handleRequest = () => {
    if (!routeReady) return;
    updateBookingDraft({ pickup, destination, category: selectedCategory, quote });
    setRequested(true);
    if (!isAuthenticated) {
      openAuth('login');
      return;
    }
    window.setTimeout(() => navigate('/rider/confirm'), 350);
  };

  const goToForm = () => document.getElementById('request-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const pickCategory = (cat) => {
    setSelectedCategory(cat);
    goToForm();
  };

  const pickDestination = (loc) => {
    setDestination(loc);
    goToForm();
  };

  const swapLocations = () => {
    setPickup(destination);
    setDestination(pickup);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-black [color-scheme:light]">
      <a className="sr-only focus:not-sr-only focus:absolute focus:z-100 focus:m-3 focus:rounded-lg focus:bg-black focus:px-4 focus:py-2 focus:text-white" href="#main">
        Skip to main content
      </a>

      {/* ---------- Header ---------- */}
      <header className="sticky top-0 z-50 bg-black text-white">
        <div className={`${container} flex h-16 items-center justify-between gap-4`}>
          <div className="flex items-center gap-8">
            <Link to="/" className="text-2xl font-bold tracking-[-0.02em]" aria-label="RideEzz home">RideEzz</Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
              {NAV_LINKS.map(([label, to]) => (
                <Link key={label} to={to} className="rounded-lg px-3 py-2 text-[15px] font-medium hover:bg-white/15">{label}</Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link to={appHome} className="rounded-lg bg-white px-4 py-2 text-[15px] font-medium text-black hover:bg-[#e2e2e2]">
                Open the app
              </Link>
            ) : (
              <>
                <button type="button" onClick={() => openAuth('login')} className="hidden rounded-lg px-3 py-2 text-[15px] font-medium hover:bg-white/15 sm:block">
                  Log in
                </button>
                <button type="button" onClick={() => openAuth('register')} className="rounded-lg bg-white px-4 py-2 text-[15px] font-medium text-black hover:bg-[#e2e2e2]">
                  Sign up
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/15 md:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className={`${container} border-t border-white/15 py-2 md:hidden`} aria-label="Mobile navigation">
            {NAV_LINKS.map(([label, to]) => (
              <Link key={label} to={to} onClick={() => setMobileMenuOpen(false)} className="block py-3 text-xl font-medium">
                {label}
              </Link>
            ))}
            {!isAuthenticated && (
              <button type="button" onClick={() => openAuth('login')} className="block py-3 text-xl font-medium">Log in</button>
            )}
          </nav>
        )}
      </header>

      <main id="main">
        {/* ---------- Hero: oversized headline + live request form | the real route on a live map ---------- */}
        <section className={`${container} grid gap-12 pb-16 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16 lg:pb-24 lg:pt-20`}>
          <div className="max-w-[520px]">
            <h1 className="text-[52px] font-bold leading-[0.95] tracking-[-0.035em] sm:text-[72px] lg:text-[84px]">
              Go anywhere with RideEzz
            </h1>
            <p className="mt-6 max-w-md text-lg leading-7 text-[#545454]">
              Request a ride to any address, see your price before you book, and follow your driver live.
            </p>

            <div id="request-form" className="mt-10">
              <div className="relative space-y-2">
                {/* Route line between the pickup dot and the dropoff square; z-[1] keeps it above the row fills */}
                <span className="pointer-events-none absolute bottom-[28px] left-[20.5px] top-[28px] z-[1] w-px bg-black" aria-hidden="true" />
                <LocationInput label="Pickup location" placeholder="Pickup location" value={pickup} onChange={setPickup} near={destination} isPickup />
                <LocationInput label="Dropoff location" placeholder="Dropoff location" value={destination} onChange={setDestination} near={pickup} />
                <button
                  type="button"
                  onClick={swapLocations}
                  className="absolute right-12 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#e2e2e2] bg-white hover:bg-[#f3f3f3]"
                  aria-label="Swap pickup and dropoff"
                >
                  <ArrowUpDown size={16} />
                </button>
              </div>
              {sameLocation && (
                <p className="mt-2 text-sm font-medium text-[#b3261e]" role="alert">Pickup and dropoff can't be the same place.</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Vehicle">
                {RIDE_CATEGORIES.map((cat) => {
                  const active = selectedCategory.id === cat.id;
                  const price = fareFor(cat);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                        active ? 'bg-black text-white' : 'bg-[#f3f3f3] text-black hover:bg-[#e2e2e2]'
                      }`}
                    >
                      {cat.name}
                      {price != null && <span className={`ml-1.5 ${active ? 'text-white/70' : 'text-[#545454]'}`}>{formatCurrency(price)}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button type="button" onClick={handleRequest} disabled={!routeReady} className={`${btnDark} w-full px-7 text-lg sm:w-auto`}>
                  {requested && isAuthenticated ? 'Opening…' : 'Request now'}
                </button>
                <div className="text-[15px] text-[#545454]" aria-live="polite">
                  {quote ? (
                    <>
                      <span className="mr-2 text-xl font-bold text-black">{estimatedFare != null ? formatCurrency(estimatedFare) : '—'}</span>
                      {formatDistance(quote.distanceKm)}, {formatDuration(quote.durationMins)}
                    </>
                  ) : quoteLoading ? (
                    'Getting your price…'
                  ) : quoteError ? (
                    <span className="text-[#b3261e]">{quoteError}</span>
                  ) : (
                    'Add a pickup and dropoff to see prices'
                  )}
                </div>
              </div>
              <p className="mt-6 text-[15px] text-[#545454]">
                Want to drive instead?{' '}
                <Link to="/driver" className="font-medium text-black underline underline-offset-4">Start driving with RideEzz</Link>
              </p>
            </div>
          </div>

          <div className="relative">
            <MapPanel
              pickup={pickup}
              destination={destination}
              routeGeometry={quote?.geometry}
              height="h-[340px] sm:h-[480px] lg:h-[640px]"
              animateRoute
            />
            {quote && (
              <div className="absolute right-4 top-4 z-[400] rounded-lg bg-white px-4 py-3 shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
                <span className="block text-sm text-[#545454]">{selectedCategory.name}</span>
                <span className="text-2xl font-bold">{formatDuration(quote.durationMins)}</span>
              </div>
            )}
          </div>
        </section>

        {/* ---------- Rides: a ruled price list for the trip above ---------- */}
        <section className="border-t border-[#e2e2e2]">
          <div className={`${container} grid gap-10 py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:py-28`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className={h2}>A ride for every trip</h2>
              <p className="mt-5 max-w-sm text-lg leading-7 text-[#545454]">
                {quote && pickup && destination
                  ? `Prices from ${pickup.name} to ${destination.name}, calculated from the real road route.`
                  : 'Set a pickup and dropoff above to see a price for each ride.'}
              </p>
            </div>
            <ul className="divide-y divide-[#e2e2e2] border-y border-[#e2e2e2]">
              {RIDE_CATEGORIES.map((cat) => {
                const Icon = categoryIcons[cat.iconType] || Car;
                const price = fareFor(cat);
                const active = selectedCategory.id === cat.id;
                return (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => pickCategory(cat)}
                      aria-pressed={active}
                      className={`grid w-full grid-cols-[auto_1fr_auto] items-center gap-5 px-2 py-6 text-left transition-colors hover:bg-[#f6f6f6] sm:px-4 ${active ? 'bg-[#f6f6f6]' : ''}`}
                    >
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#f3f3f3]">
                        <Icon size={26} strokeWidth={1.6} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xl font-bold">{cat.name}</span>
                        <span className="mt-0.5 block text-[15px] text-[#545454]">
                          {cat.tagline}. {cat.capacity} seat{cat.capacity > 1 ? 's' : ''}.
                        </span>
                      </span>
                      <span className="text-right text-xl font-bold">{price != null ? formatCurrency(price) : '—'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ---------- Live trip: the product itself is the visual ---------- */}
        <section className="bg-black text-white">
          <div className={`${container} grid items-center gap-16 py-24 lg:grid-cols-2 lg:py-32`}>
            <div>
              <h2 className={`${h2} max-w-lg`}>Know exactly where your ride is</h2>
              <p className="mt-5 max-w-md text-lg leading-7 text-white/70">
                From the moment a driver accepts, your trip runs live on your screen.
              </p>
              <dl className="mt-12 max-w-md divide-y divide-white/15 border-y border-white/15">
                {LIVE_FACTS.map(([title, text]) => (
                  <div key={title} className="py-5">
                    <dt className="text-lg font-bold">{title}</dt>
                    <dd className="mt-1 text-[15px] leading-6 text-white/70">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <LiveTripPreview />
          </div>
        </section>

        {/* ---------- How it works: a real sequence, so it is numbered ---------- */}
        <section className={`${container} py-20 lg:py-28`}>
          <h2 className={h2}>Three steps to your ride</h2>
          <ol className="mt-14 grid gap-12 md:grid-cols-3 md:gap-10">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t-2 border-black pt-6">
                <span className="block text-6xl font-bold leading-none tracking-[-0.03em]" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-6 text-2xl font-bold">{title}</h3>
                <p className="mt-3 text-[17px] leading-7 text-[#545454]">{text}</p>
              </li>
            ))}
          </ol>
          <button type="button" onClick={goToForm} className={`${btnDark} mt-14`}>Get a price</button>
        </section>

        {/* ---------- Drive ---------- */}
        <section className="bg-[#f3f3f3]">
          <div className={`${container} grid items-center gap-16 py-24 lg:grid-cols-2 lg:py-32`}>
            <div>
              <h2 className={`${h2} max-w-lg`}>Drive when you want, earn what you need</h2>
              <p className="mt-5 max-w-md text-lg leading-7 text-[#545454]">
                Go online whenever it suits you. Requests for your vehicle type pop up instantly, and every trip’s earnings land in your console.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link to="/driver" className={btnDark}>Start driving</Link>
                {!isAuthenticated && (
                  <button type="button" onClick={() => openAuth('login')} className="text-base font-medium underline underline-offset-4">
                    Already a driver? Log in
                  </button>
                )}
              </div>
            </div>
            <RequestPreview />
          </div>
        </section>

        {/* ---------- Popular places ---------- */}
        <section className={`${container} grid gap-10 py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:py-28`}>
          <div>
            <h2 className={h2}>Popular places</h2>
            <p className="mt-5 max-w-sm text-lg leading-7 text-[#545454]">Tap a place to make it your dropoff.</p>
          </div>
          <ul className="divide-y divide-[#e2e2e2] border-y border-[#e2e2e2]">
            {MOCK_LOCATIONS.filter((loc) => loc.id !== pickup?.id).map((loc) => {
              const active = destination?.id === loc.id;
              return (
                <li key={loc.id}>
                  <button
                    type="button"
                    onClick={() => pickDestination(loc)}
                    aria-pressed={active}
                    className={`grid w-full grid-cols-[auto_1fr_auto] items-center gap-4 px-2 py-5 text-left transition-colors hover:bg-[#f6f6f6] sm:px-4 ${active ? 'bg-[#f6f6f6]' : ''}`}
                  >
                    <MapPin size={20} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-lg font-medium">{loc.name}</span>
                      <span className="block truncate text-[15px] text-[#545454]">{loc.address}</span>
                    </span>
                    <ChevronRight size={20} className="text-[#545454]" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* ---------- FAQ ---------- */}
        <section className="border-t border-[#e2e2e2]">
          <div className={`${container} grid gap-10 py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:py-28`}>
            <h2 className={h2}>Questions, answered</h2>
            <div className="divide-y divide-[#e2e2e2] border-y border-[#e2e2e2]">
              {FAQS.map(([q, a]) => (
                <details key={q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-left text-xl font-medium [&::-webkit-details-marker]:hidden">
                    {q}
                    <ChevronDown size={22} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="-mt-2 max-w-2xl pb-6 text-[17px] leading-7 text-[#545454]">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Final call to action ---------- */}
        <section className="bg-black text-white">
          <div className={`${container} py-24 lg:py-32`}>
            <h2 className="max-w-4xl text-[44px] font-bold leading-[1] tracking-[-0.03em] sm:text-7xl">
              Your next ride is a few taps away
            </h2>
            <div className="mt-12 flex flex-wrap items-center gap-4">
              <button type="button" onClick={goToForm} className={`${btnLight} px-7 text-lg`}>Get a price</button>
              <Link to="/driver" className={`${btn} border border-white/40 px-7 text-lg hover:bg-white/10 focus-visible:outline-white`}>
                Drive with RideEzz
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-white/15 bg-black text-white">
        <div className={`${container} py-16`}>
          <div className="text-2xl font-bold tracking-[-0.02em]">RideEzz</div>
          <Link to="/help" className="mt-6 inline-block text-base hover:underline">Visit the help center</Link>
          <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Ride', [['Request a ride', '/rider/book'], ['Your trips', '/rider/trips'], ['Account', '/rider/profile']]],
              ['Drive', [['Driver console', '/driver'], ['Earnings', '/driver/earnings']]],
              ['Company', [['Help center', '/help'], ['Contact', '/contact']]],
            ].map(([heading, links]) => (
              <div key={heading}>
                <h3 className="text-lg font-medium">{heading}</h3>
                <div className="mt-4 space-y-3 text-[15px] text-white/70">
                  {links.map(([label, to]) => (
                    <Link key={label} to={to} className="block hover:text-white">{label}</Link>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <h3 className="text-lg font-medium">About RideEzz</h3>
              <p className="mt-4 text-[15px] leading-6 text-white/70">
                Request a ride to any address, track your driver live, and pay by UPI, card or cash.
              </p>
            </div>
          </div>
          <div className="mt-16 text-sm text-white/60">© {CURRENT_YEAR} RideEzz</div>
        </div>
      </footer>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} initialMode={authMode} />
    </div>
  );
}

/** Static preview of the rider's live-trip screen, built from the app's own UI language. */
function LiveTripPreview() {
  return (
    <figure className="mx-auto w-full max-w-[340px]" aria-label="Preview of the live trip screen in the RideEzz app">
      <div className="overflow-hidden rounded-[36px] border-[10px] border-[#262626] bg-white text-black">
        <svg viewBox="0 0 320 210" className="block w-full" aria-hidden="true">
          <rect width="320" height="210" fill="#eef1ef" />
          <g stroke="#ffffff" strokeWidth="10" fill="none" strokeLinecap="round">
            <path d="M-10 60 H330" />
            <path d="M-10 150 H330" />
            <path d="M80 -10 V220" />
            <path d="M235 -10 V220" />
          </g>
          <path d="M80 150 Q160 150 160 105 T235 60" fill="none" stroke="#000" strokeWidth="5" strokeLinecap="round" />
          <circle cx="80" cy="150" r="8" fill="#000" stroke="#fff" strokeWidth="3" />
          <rect x="228" y="53" width="14" height="14" fill="#000" stroke="#fff" strokeWidth="3" />
          <circle cx="146" cy="138" r="13" fill="#000" stroke="#05944f" strokeWidth="3" />
        </svg>
        <div className="p-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff4e0] px-2.5 py-0.5 text-xs font-medium text-[#8a5300]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c47a00]" aria-hidden="true" /> Driver arriving
          </span>
          <div className="mt-2 text-2xl font-bold leading-tight">Arriving in 3 min</div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f6f6f6] p-3">
            <span className="text-sm font-medium">Your ride PIN</span>
            <span className="rounded-full bg-black px-3 py-1 text-lg font-bold tracking-[0.2em] text-white">2958</span>
          </div>
          <div className="mt-4 flex items-center gap-3 border-t border-[#e2e2e2] pt-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-sm font-bold text-white">A</span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">Arjun</div>
              <div className="text-sm text-[#545454]">Honda Activa, black</div>
            </div>
            <span className="rounded border-2 border-black px-1.5 text-xs font-bold">PB 65 AB 1234</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-white/60">The rider’s screen during a trip</figcaption>
    </figure>
  );
}

/** Static preview of the pop-up a driver sees for a new request. */
function RequestPreview() {
  return (
    <figure className="mx-auto w-full max-w-[400px]" aria-label="Preview of a new ride request in the driver console">
      <div className="overflow-hidden rounded-2xl bg-white shadow-[0_8px_32px_rgba(0,0,0,0.12)]">
        <div className="h-1 bg-[#efefef]" aria-hidden="true">
          <div className="h-full w-2/3 bg-black" />
        </div>
        <div className="p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#efefef]">
              <Bike size={22} aria-hidden="true" />
            </span>
            <div>
              <div className="text-xl font-bold">New ride request</div>
              <div className="text-sm text-[#545454]">Ezz Moto, 9.4 km</div>
            </div>
          </div>
          <div className="mt-5 text-4xl font-bold">₹85</div>
          <div className="text-sm text-[#545454]">Your earnings on a ₹104 fare</div>
          <div className="relative mt-5 space-y-3 rounded-xl bg-[#f6f6f6] p-4">
            <span className="absolute bottom-[26px] left-[21px] top-[26px] w-px bg-black" aria-hidden="true" />
            <div className="relative flex items-center gap-3">
              <span className="z-[1] h-2.5 w-2.5 rounded-full bg-black ring-4 ring-[#f6f6f6]" aria-hidden="true" />
              <span className="font-medium">Chitkara University</span>
            </div>
            <div className="relative flex items-center gap-3">
              <span className="z-[1] h-2.5 w-2.5 bg-black ring-4 ring-[#f6f6f6]" aria-hidden="true" />
              <span className="font-medium">Rajpura Junction</span>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3" aria-hidden="true">
            <span className="rounded-lg bg-[#efefef] py-3 text-center font-medium">Decline</span>
            <span className="rounded-lg bg-black py-3 text-center font-medium text-white">Accept</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-[#545454]">What drivers see when you book</figcaption>
    </figure>
  );
}
