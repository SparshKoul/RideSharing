import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Menu,
  X,
  Navigation,
  Car,
  Bike,
  Sparkles,
  Users,
  Leaf,
  Crown,
  ShieldCheck,
  Clock,
  CreditCard,
  ChevronDown,
  TrendingUp,
  PhoneCall,
  ArrowUpDown,
  CalendarDays,
  MapPin,
  Check,
} from 'lucide-react';
import { MOCK_LOCATIONS, DEFAULT_PICKUP, DEFAULT_DESTINATION } from '../../data/locations';
import { RIDE_CATEGORIES } from '../../data/rideCategories';
import { getRouteMetrics, calculateFare } from '../../utils/fareCalculator';
import { formatCurrency, formatDistance, formatDuration } from '../../utils/formatters';
import { useRideStore } from '../../store/rideStore';
import { useAuth } from '../../hooks/useAuth';
import AuthModal from '../../components/AuthModal';

const CURRENT_YEAR = new Date().getFullYear();

const categoryIcons = {
  bike: Bike,
  car: Car,
  sparkles: Sparkles,
  users: Users,
  zap: Leaf,
  crown: Crown,
};

const NAV_LINKS = [
  ['Ride', '/rider/book'],
  ['Drive', '/driver'],
  ['Trips', '/rider/trips'],
  ['Help', '/help'],
];

const faqs = [
  {
    q: 'How do I request a ride?',
    a: 'Enter a pickup spot and destination, choose a vehicle option, then tap “Request now”. You can follow your driver on the live map from request to drop-off.',
  },
  {
    q: 'Can I see the fare before I book?',
    a: 'Yes. Every vehicle option shows an upfront estimate calculated from distance and trip duration. The price you see is the price you pay.',
  },
  {
    q: 'How do I pay?',
    a: 'Choose UPI, card, or cash in the rider console. Payments in this demo are simulated — no real charge is made.',
  },
  {
    q: 'Can I try the driver side too?',
    a: 'Absolutely. Open the Driver Console, go online, and accept incoming requests. Trip status syncs across rider and driver views.',
  },
  {
    q: 'Is RideEzz a real ride service?',
    a: 'No. RideEzz is a frontend demo built with React. It uses local/simulated data and does not dispatch real vehicles.',
  },
];

// datetime-local wants "YYYY-MM-DDTHH:mm" in local time
const toLocalInput = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const inAnHour = () => {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return toLocalInput(d);
};

const pill ='inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-medium transition-colors';

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const updateBookingDraft = useRideStore((state) => state.updateBookingDraft);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pickup, setPickup] = useState(DEFAULT_PICKUP);
  const [destination, setDestination] = useState(DEFAULT_DESTINATION);
  const [selectedCategory, setSelectedCategory] = useState(RIDE_CATEGORIES[0]);
  const [requested, setRequested] = useState(false);
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduledAt, setScheduledAt] = useState(inAnHour);
  const [minTime] = useState(() => toLocalInput(new Date()));
  const sameLocation = pickup.id === destination.id;

  const metrics = getRouteMetrics(pickup.id, destination.id);
  const estimatedFare = calculateFare(selectedCategory, metrics.distanceKm, metrics.durationMins);

  const openAuth = (mode) => {
    setAuthMode(mode);
    setAuthOpen(true);
    setMobileMenuOpen(false);
  };

  const handleRequest = () => {
    if (sameLocation) return;
    updateBookingDraft({
      pickup,
      destination,
      category: selectedCategory,
      // shortcut: the booking flow does not read scheduledAt yet, upgrade when the backend supports scheduled rides
      scheduledAt: scheduleMode ? new Date(scheduledAt).toISOString() : null,
    });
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

  const startScheduling = () => {
    setScheduleMode(true);
    goToForm();
  };

  const swapLocations = () => {
    setPickup(destination);
    setDestination(pickup);
  };

  const locationSelect = (value, onChange, label) => (
    <select
      aria-label={label}
      value={value.id}
      onChange={(e) => onChange(MOCK_LOCATIONS.find((l) => l.id === e.target.value) || value)}
      className="w-full appearance-none bg-transparent text-base font-medium text-black outline-none"
    >
      {MOCK_LOCATIONS.map((loc) => <option key={loc.id} value={loc.id}>{loc.name} ({loc.tag})</option>)}
    </select>
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-black [color-scheme:light]">
      <a className="sr-only focus:not-sr-only focus:absolute focus:z-100 focus:m-3 focus:rounded-lg focus:bg-black focus:px-4 focus:py-2 focus:text-white" href="#main">
        Skip to main content
      </a>

      {/* ---------- Header: black bar, wordmark left, pills right ---------- */}
      <header className="sticky top-0 z-50 bg-black text-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link to="/" className="text-2xl font-bold tracking-tight" aria-label="RideEzz home">RideEzz</Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
              {NAV_LINKS.map(([label, to]) => (
                <Link key={label} to={to} className="rounded-full px-3 py-2 text-sm font-medium hover:bg-white/15">{label}</Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link to="/rider/dashboard" className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200">
                Go to app
              </Link>
            ) : (
              <>
                <button type="button" onClick={() => openAuth('login')} className="hidden rounded-full px-3 py-2 text-sm font-medium hover:bg-white/15 sm:block">
                  Log in
                </button>
                <button type="button" onClick={() => openAuth('register')} className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200">
                  Sign up
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 md:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="border-t border-white/15 px-4 py-2 md:hidden" aria-label="Mobile navigation">
            {NAV_LINKS.map(([label, to]) => (
              <Link key={label} to={to} onClick={() => setMobileMenuOpen(false)} className="block py-3 text-lg font-medium">
                {label}
              </Link>
            ))}
            {!isAuthenticated && (
              <button type="button" onClick={() => openAuth('login')} className="block py-3 text-lg font-medium">Log in</button>
            )}
          </nav>
        )}
      </header>

      <main id="main">
        {/* ---------- Hero: headline + request form left, map right ---------- */}
        <section className="mx-auto grid max-w-[1200px] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-16">
          <div className="max-w-[490px]">
            <h1 className="text-4xl font-bold leading-[1.22] sm:text-[52px] sm:leading-[64px]">Go anywhere with RideEzz</h1>

            <div id="request-form" className="mt-8">
              <div className="mb-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Pickup time">
                {[
                  [false, Clock, 'Pickup now'],
                  [true, CalendarDays, 'Schedule'],
                ].map(([mode, Icon, label]) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={scheduleMode === mode}
                    onClick={() => setScheduleMode(mode)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                      scheduleMode === mode ? 'bg-black text-white' : 'bg-[#efefef] text-black hover:bg-[#e2e2e2]'
                    }`}
                  >
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>
              {scheduleMode && (
                <label className="mb-3 flex items-center gap-4 rounded-lg bg-[#f3f3f3] px-4 py-3.5 focus-within:ring-2 focus-within:ring-black">
                  <CalendarDays size={18} className="shrink-0" aria-hidden="true" />
                  <span className="sr-only">Pickup date and time</span>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    min={minTime}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full bg-transparent text-base font-medium outline-none"
                  />
                </label>
              )}

              {/* Pickup / drop-off rows joined by a route line */}
              <div className="relative space-y-3">
                <span className="pointer-events-none absolute left-[23px] top-[28px] bottom-[28px] w-px bg-black" aria-hidden="true" />
                <label className="flex items-center gap-4 rounded-lg bg-[#f3f3f3] px-4 py-3.5 focus-within:ring-2 focus-within:ring-black">
                  <span className="relative z-10 h-2.5 w-2.5 shrink-0 rounded-full bg-black ring-4 ring-[#f3f3f3]" aria-hidden="true" />
                  {locationSelect(pickup, setPickup, 'Pickup location')}
                  <ChevronDown size={18} className="shrink-0 text-neutral-500" />
                </label>
                <label className="flex items-center gap-4 rounded-lg bg-[#f3f3f3] px-4 py-3.5 focus-within:ring-2 focus-within:ring-black">
                  <span className="relative z-10 h-2.5 w-2.5 shrink-0 bg-black ring-4 ring-[#f3f3f3]" aria-hidden="true" />
                  {locationSelect(destination, setDestination, 'Dropoff location')}
                  <ChevronDown size={18} className="shrink-0 text-neutral-500" />
                </label>
                <button
                  type="button"
                  onClick={swapLocations}
                  className="absolute right-12 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#e2e2e2] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.16)] hover:bg-[#efefef]"
                  aria-label="Swap pickup and dropoff"
                >
                  <ArrowUpDown size={16} />
                </button>
              </div>
              {sameLocation && (
                <p className="mt-2 text-sm font-medium text-[#c0392b]" role="alert">Pickup and dropoff can't be the same place.</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Vehicle option">
                {RIDE_CATEGORIES.map((cat) => {
                  const active = selectedCategory.id === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                        active ? 'bg-black text-white' : 'bg-[#efefef] text-black hover:bg-[#e2e2e2]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleRequest}
                  disabled={sameLocation}
                  className={`${pill} bg-black px-6 py-3.5 text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {requested && isAuthenticated ? 'Opening…' : scheduleMode ? 'Schedule ride' : 'Request now'}
                </button>
                <div className="text-sm text-[#5e5e5e]">
                  <span className="text-lg font-bold text-black">{formatCurrency(estimatedFare)}</span>
                  <span className="ml-2">{formatDistance(metrics.distanceKm)} · {formatDuration(metrics.durationMins)}</span>
                </div>
              </div>
              {!isAuthenticated && (
                <p className="mt-4 text-sm text-[#5e5e5e]">
                  <button type="button" onClick={() => openAuth('login')} className="underline underline-offset-4 hover:text-black">Log in to see your recent activity</button>
                </p>
              )}
            </div>
          </div>

          {/* Stylized light map */}
          <div className="relative w-full overflow-hidden rounded-2xl bg-[#eef1ef]">
            <svg viewBox="0 0 640 480" className="block h-auto w-full" role="img" aria-label="Map preview of your route">
              <rect width="640" height="480" fill="#eef1ef" />
              <rect x="20" y="20" width="110" height="90" rx="6" fill="#dfe8df" />
              <rect x="500" y="250" width="120" height="140" rx="6" fill="#dfe8df" />
              <g stroke="#ffffff" strokeWidth="18" fill="none" strokeLinecap="round">
                <path d="M -20 130 L 660 130" />
                <path d="M -20 320 L 660 320" />
                <path d="M 150 -20 L 150 500" />
                <path d="M 470 -20 L 470 500" />
              </g>
              <g stroke="#ffffff" strokeWidth="8" fill="none" strokeLinecap="round">
                <path d="M 0 225 L 640 225" />
                <path d="M 310 0 L 310 480" />
                <path d="M 0 420 L 640 60" />
              </g>
              <path d="M 150 320 Q 300 320 310 225 T 470 130" fill="none" stroke="#000" strokeWidth="6" strokeLinecap="round" />
              <circle cx="150" cy="320" r="10" fill="#000" stroke="#fff" strokeWidth="4" />
              <rect x="460" y="120" width="20" height="20" fill="#000" stroke="#fff" strokeWidth="4" />
              <g transform="translate(300 232) rotate(-28)">
                <rect x="-20" y="-11" width="40" height="22" rx="7" fill="#000" />
                <rect x="-8" y="-7" width="14" height="14" rx="3" fill="#fff" />
              </g>
            </svg>
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-[0_4px_16px_rgba(0,0,0,0.16)] sm:left-auto sm:w-72">
              <div>
                <span className="block text-xs text-[#5e5e5e]">Driver arrives in</span>
                <span className="text-xl font-bold">{selectedCategory.etaMinutes} min</span>
              </div>
              <div className="text-right">
                <span className="block text-xs text-[#5e5e5e]">{selectedCategory.name}</span>
                <span className="text-sm font-medium">{formatCurrency(estimatedFare)}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Suggestions: soft-gray cards ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
          <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Suggestions</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RIDE_CATEGORIES.map((cat) => {
              const Icon = categoryIcons[cat.iconType] || Car;
              const price = calculateFare(cat, metrics.distanceKm, metrics.durationMins);
              return (
                <div key={cat.id} className="flex items-start justify-between gap-4 rounded-2xl bg-[#f3f3f3] p-5">
                  <div>
                    <h3 className="text-base font-bold">{cat.name}</h3>
                    <p className="mt-1 text-sm text-[#5e5e5e]">{cat.tagline}</p>
                    <p className="mt-1 text-sm text-[#5e5e5e]">{cat.capacity} seat{cat.capacity > 1 ? 's' : ''} · {formatCurrency(price)}</p>
                    <button
                      type="button"
                      onClick={() => pickCategory(cat)}
                      className="mt-4 rounded-full bg-white px-3.5 py-2 text-sm font-medium hover:bg-[#e2e2e2]"
                    >
                      Details
                    </button>
                  </div>
                  <Icon size={56} strokeWidth={1.25} className="shrink-0" aria-hidden="true" />
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------- Popular destinations from the current pickup ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Popular destinations</h2>
            <p className="text-sm text-[#5e5e5e]">From {pickup.name} · {selectedCategory.name}</p>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MOCK_LOCATIONS.filter((loc) => loc.id !== pickup.id).map((loc) => {
              const m = getRouteMetrics(pickup.id, loc.id);
              const active = destination.id === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => pickDestination(loc)}
                  aria-pressed={active}
                  className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-colors ${
                    active ? 'border-black bg-[#f3f3f3]' : 'border-[#e2e2e2] hover:bg-[#f3f3f3]'
                  }`}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]">
                    <MapPin size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{loc.name}</span>
                    <span className="block text-sm text-[#5e5e5e]">{loc.tag} · {formatDistance(m.distanceKm)} · {formatDuration(m.durationMins)}</span>
                  </span>
                  <span className="shrink-0 font-bold">{formatCurrency(calculateFare(selectedCategory, m.distanceKm, m.durationMins))}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ---------- Plan for later ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
          <div className="grid gap-8 rounded-2xl bg-[#f3f3f3] p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Plan for later</h2>
              <p className="mt-3 text-lg font-medium">Book your ride ahead of time and skip the wait.</p>
              <button type="button" onClick={startScheduling} className={`${pill} mt-8 bg-black text-white hover:bg-neutral-800`}>
                <CalendarDays size={18} /> Schedule a ride
              </button>
            </div>
            <ul className="space-y-5 rounded-2xl bg-white p-6 sm:p-8">
              {[
                ['Pick your exact pickup time', 'Choose a date and time that works for you.'],
                ['Fare locked in upfront', 'See the price before you confirm, even for later.'],
                ['Change of plans? No problem', 'Edit or cancel your scheduled ride from your trips.'],
              ].map(([title, text]) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-white">
                    <Check size={16} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="block text-sm text-[#5e5e5e]">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- Drive: black promo band ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
          <div className="grid gap-10 rounded-2xl bg-black p-8 text-white sm:p-12 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Drive when you want, make what you need</h2>
              <p className="mt-4 text-base leading-6 text-white/70">
                Go online whenever it suits you, accept requests near you, and track every earning in one simple dashboard.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link to="/driver" className={`${pill} bg-white text-black hover:bg-[#e2e2e2]`}>Get started</Link>
                <button type="button" onClick={() => openAuth('login')} className="text-sm font-medium underline underline-offset-4">
                  Already have an account? Sign in
                </button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { icon: Clock, title: 'Your schedule', text: 'Go online or offline any time with one tap.' },
                { icon: TrendingUp, title: 'Clear earnings', text: 'See today, weekly, and monthly totals at a glance.' },
                { icon: Navigation, title: 'Live requests', text: 'Get trip details and turn-by-turn status updates.' },
                { icon: CreditCard, title: 'Fast payouts', text: 'Track net earnings after the platform commission.' },
              ].map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-xl bg-[#282828] p-5">
                  <Icon size={22} aria-hidden="true" />
                  <h3 className="mt-3 font-medium">{title}</h3>
                  <p className="mt-1 text-sm text-white/60">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Safety ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
          <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Ride with confidence</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: 'Safety first', text: 'Verified drivers, trip OTPs, and live tracking from pickup to drop-off.' },
              { icon: CreditCard, title: 'Upfront fares', text: 'Know what your ride costs before you request it — no surprises.' },
              { icon: PhoneCall, title: 'Support, 24/7', text: 'Get help any time from the in-app help center.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#efefef]">
                  <Icon size={22} aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-base leading-6 text-[#5e5e5e]">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Log in prompt (signed-out only) ---------- */}
        {!isAuthenticated && (
          <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
            <div className="grid gap-6 border-y border-[#e2e2e2] py-12 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Log in to see your account details</h2>
                <p className="mt-3 text-base text-[#5e5e5e]">View past trips, saved places, and more.</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 lg:justify-end">
                <button type="button" onClick={() => openAuth('login')} className={`${pill} bg-black text-white hover:bg-neutral-800`}>
                  Log in to your account
                </button>
                <button type="button" onClick={() => openAuth('register')} className="text-base font-medium underline underline-offset-4">
                  Create an account
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ---------- FAQ ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8">
          <h2 className="text-3xl font-bold leading-10 sm:text-4xl sm:leading-[44px]">Frequently asked questions</h2>
          <div className="mt-6 divide-y divide-[#e2e2e2] border-y border-[#e2e2e2]">
            {faqs.map(({ q, a }) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-lg font-medium">
                  {q}
                  <ChevronDown size={20} className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 max-w-3xl text-base leading-6 text-[#5e5e5e]">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------- Final CTA ---------- */}
        <section className="mx-auto max-w-[1200px] px-4 pb-16 pt-4 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#f3f3f3] p-8 sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-2xl font-bold leading-8">Ready to go?</h2>
              <p className="mt-1 text-base text-[#5e5e5e]">Your next ride is a few taps away.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/rider/book" className={`${pill} bg-black text-white hover:bg-neutral-800`}>Request a ride <ArrowRight size={18} /></Link>
              <Link to="/driver" className={`${pill} bg-white text-black hover:bg-[#e2e2e2]`}>Drive with RideEzz</Link>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- Footer: black fill ---------- */}
      <footer className="bg-black text-white">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-8">
          <div className="text-2xl font-bold tracking-tight">RideEzz</div>
          <Link to="/help" className="mt-6 inline-block text-base hover:underline">Visit Help Center</Link>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Ride', [['Request a ride', '/rider/book'], ['Your trips', '/rider/trips'], ['Account', '/rider/profile']]],
              ['Drive', [['Driver console', '/driver'], ['Earnings', '/driver/earnings']]],
              ['Company', [['Help center', '/help'], ['Contact', '/contact']]],
            ].map(([heading, links]) => (
              <div key={heading}>
                <h3 className="text-lg font-medium">{heading}</h3>
                <div className="mt-4 space-y-3 text-sm text-white/70">
                  {links.map(([label, to]) => (
                    <Link key={label} to={to} className="block hover:text-white">{label}</Link>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <h3 className="text-lg font-medium">About this demo</h3>
              <p className="mt-4 text-sm leading-6 text-white/70">
                A frontend ride-hailing demo built with React. No real rides, payments, or accounts.
              </p>
            </div>
          </div>
          <div className="mt-14 text-xs text-white/60">© {CURRENT_YEAR} RideEzz demo. Built for learning purposes.</div>
        </div>
      </footer>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} initialMode={authMode} />
    </div>
  );
}
