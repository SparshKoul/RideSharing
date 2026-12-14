import React, { useId, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CarFront,
  CheckCircle2,
  Clock,
  CreditCard,
  Navigation,
  Banknote,
  Star,
  TrendingUp,
  User,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useRide } from '../../hooks/useRide';
import { useAuth } from '../../hooks/useAuth';
import StatusBadge from '../../components/StatusBadge';
import StatCard from '../../components/StatCard';
import EmptyState from '../../components/EmptyState';
import { formatCurrency, formatDateTime, formatDistance, formatDuration, paymentLabel, shortRideId } from '../../utils/formatters';

const sections = [
  { key: 'overview', label: 'Overview', to: '/driver', icon: Activity },
  { key: 'requests', label: 'Requests', to: '/driver/requests', icon: Navigation },
  { key: 'active', label: 'Active trip', to: '/driver/active', icon: CarFront },
  { key: 'earnings', label: 'Earnings', to: '/driver/earnings', icon: Wallet },
];

const DRIVER_STATUSES = ['driver_assigned', 'driver_arriving', 'in_progress'];

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const sameDay = (iso, day) => Boolean(iso) && new Date(iso).toDateString() === day.toDateString();

const STATUS_HEADLINE = {
  driver_assigned: 'Head to pickup',
  driver_arriving: 'Waiting for rider',
  in_progress: 'On the way to drop-off',
};

function IconCircle({ icon: Icon }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]">
      <Icon size={20} aria-hidden="true" />
    </span>
  );
}

function Route({ pickup, destination }) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center pt-1.5" aria-hidden="true">
        <span className="h-2.5 w-2.5 rounded-full bg-black" />
        <span className="my-1 w-px flex-1 bg-black" />
        <span className="h-2.5 w-2.5 bg-black" />
      </div>
      <div className="min-w-0 flex-1 space-y-3 text-base">
        <div className="truncate"><span className="sr-only">Pickup: </span>{pickup}</div>
        <div className="truncate"><span className="sr-only">Drop-off: </span>{destination}</div>
      </div>
    </div>
  );
}

function EarningsChart({ data, height }) {
  return (
    <div className={height}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#e2e2e2" vertical={false} />
          <XAxis dataKey="day" tick={{ fill: '#5e5e5e', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#757575', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: '#f6f6f6' }}
            contentStyle={{ background: '#fff', border: '1px solid #e2e2e2', borderRadius: 12, color: '#000' }}
            formatter={(value) => [formatCurrency(value), 'Earnings']}
          />
          <Bar dataKey="earnings" fill="#000000" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function DriverConsole({ section = 'overview' }) {
  const {
    rides,
    driverProfile,
    driverOnline,
    setDriverOnline,
    driverAcceptRide,
    driverMarkArriving,
    driverStartTrip,
    driverCompleteTrip,
    driverCashCollected,
    addToast,
  } = useRide();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const otpId = useId();
  const [rejectedIds, setRejectedIds] = useState([]);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // The logged-in driver's own profile (drivers.id === users.id on the backend).
  const myId = currentUser?.id;
  const driver = {
    name: driverProfile?.name || currentUser?.name || 'Driver',
    rating: driverProfile?.rating ?? '—',
    tripsCompleted: driverProfile?.tripsCompleted ?? 0,
    vehicle: driverProfile?.vehicle || null,
  };
  const hasVehicle = Boolean(driver.vehicle?.category);
  const requests = rides.filter((r) => r.status === 'searching' && !rejectedIds.includes(r.id));
  const currentTrip = rides.find((r) => r.driverId === myId && DRIVER_STATUSES.includes(r.status)) || null;
  const completedTrips = rides.filter((r) => r.status === 'completed' && r.driverId === myId);
  const awaitingCash = completedTrips.filter((r) => r.paymentMethod === 'cash' && r.paymentStatus === 'unpaid');
  const sumEarnings = (list) => list.reduce((sum, r) => sum + (r.driverEarnings || 0), 0);
  const totalEarnings = sumEarnings(completedTrips);
  const todayEarnings = sumEarnings(completedTrips.filter((r) => sameDay(r.completedAt, daysAgo(0))));

  const weeklyData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const day = daysAgo(6 - i);
      return {
        day: day.toLocaleDateString('en-IN', { weekday: 'short' }),
        earnings: sumEarnings(completedTrips.filter((r) => sameDay(r.completedAt, day))),
      };
    });
  }, [completedTrips]);
  const weekTotal = weeklyData.reduce((s, d) => s + d.earnings, 0);

  const toggleOnline = async () => {
    setStatusBusy(true);
    await setDriverOnline(!driverOnline);
    setStatusBusy(false);
  };

  const collectCash = async (ride) => {
    setBusyId(ride.id);
    await driverCashCollected(ride.id);
    setBusyId(null);
  };

  const reject = (id) => {
    setRejectedIds((prev) => [...prev, id]);
    addToast('Request dismissed.', 'info');
  };

  // The store shows the toast; only move to the trip screen if the server gave us the ride.
  const accept = async (ride) => {
    if (await driverAcceptRide(ride.id)) navigate('/driver/active');
  };

  const nextAction = async (ride) => {
    if (ride.status === 'driver_assigned') {
      driverMarkArriving(ride.id);
    } else if (ride.status === 'driver_arriving') {
      if (!/^\d{4}$/.test(otp)) {
        setOtpError('Enter the 4-digit code from the rider.');
        return;
      }
      setOtpError('');
      // The server checks the PIN; its reason is shown in a toast when it doesn't match.
      if (await driverStartTrip(ride.id, otp)) setOtp('');
      else setOtpError('That code was not accepted. Check it with the rider and try again.');
    } else if (ride.status === 'in_progress') {
      driverCompleteTrip(ride.id);
    }
  };

  const actionLabel = (status) => ({
    driver_assigned: 'Arrived at pickup',
    driver_arriving: 'Start trip',
    in_progress: 'Complete trip',
  }[status]);

  const onlineCard = (
    <div
      className={`flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${
        driverOnline ? 'bg-black text-white' : 'bg-[#f6f6f6] text-black'
      }`}
    >
      <div className="flex items-center gap-4">
        <span
          className={`h-3 w-3 shrink-0 rounded-full ${driverOnline ? 'bg-[#05944f] uber-pulse-soft' : 'bg-[#757575]'}`}
          aria-hidden="true"
        />
        <div>
          <div className="text-xl font-bold" role="status">{driverOnline ? "You're online" : "You're offline"}</div>
          <p className={`mt-0.5 text-sm ${driverOnline ? 'text-white/70' : 'text-[#5e5e5e]'}`}>
            {!hasVehicle
              ? 'Add your vehicle in Account to get requests for your category.'
              : driverOnline
                ? 'Requests near you will appear here.'
                : 'Go online to start receiving ride requests.'}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={toggleOnline}
        disabled={statusBusy}
        aria-busy={statusBusy}
        aria-pressed={driverOnline}
        // uber.css sets a black focus outline unlayered; inline colour keeps it visible on the black card.
        style={driverOnline ? { outlineColor: '#fff' } : undefined}
        className={`uber-btn ${driverOnline ? 'bg-white text-black hover:bg-[#e2e2e2]' : 'uber-btn-primary'}`}
      >
        {statusBusy ? 'Updating…' : driverOnline ? 'Go offline' : 'Go online'}
      </button>
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-[#5e5e5e]">
          {driver.name}
          {driver.vehicle?.model ? ` · ${driver.vehicle.model}` : ''}
          {driver.vehicle?.plateNumber ? ` · ${driver.vehicle.plateNumber}` : ''}
          {!hasVehicle && (
            <>
              {' · '}
              <Link to="/driver/account" className="uber-link">Add your vehicle</Link>
            </>
          )}
        </p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{sections.find((s) => s.key === section)?.label}</h1>
      </div>

      {(section === 'overview' || section === 'requests') && onlineCard}

      {/* ---------- Overview ---------- */}
      {section === 'overview' && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Today's earnings" value={formatCurrency(todayEarnings)} icon={Wallet} subtitle="Net after commission" />
            <StatCard title="Completed trips" value={Math.max(driver.tripsCompleted, completedTrips.length)} icon={CheckCircle2} subtitle="Lifetime" />
            <StatCard title="Your rating" value={driver.rating} icon={Star} subtitle="Across all trips" />
            <StatCard title="Pending requests" value={driverOnline ? requests.length : 0} icon={Activity} subtitle={driverOnline ? 'Accept to get started' : 'Go online to receive'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="rounded-2xl border border-[#e2e2e2] p-5 sm:p-6 lg:col-span-3">
              <h2 className="text-xl font-bold">Weekly earnings</h2>
              <p className="mt-1 text-sm text-[#5e5e5e]">Net earnings over the last 7 days</p>
              <div className="mt-6">
                <EarningsChart data={weeklyData} height="h-64" />
              </div>
            </section>

            <section className="rounded-2xl border border-[#e2e2e2] p-5 sm:p-6 lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold">Current trip</h2>
                {currentTrip && <Link to="/driver/active" className="uber-link text-sm">Open</Link>}
              </div>
              {currentTrip ? (
                <div className="mt-5 space-y-5">
                  <StatusBadge status={currentTrip.status} />
                  <Route pickup={currentTrip.pickup?.name} destination={currentTrip.destination?.name} />
                  <p className="text-sm text-[#5e5e5e]">{formatDistance(currentTrip.distanceKm)} · {formatDuration(currentTrip.durationMins)}</p>
                  <Link to="/driver/active" className="uber-btn uber-btn-primary uber-btn-block">
                    {actionLabel(currentTrip.status)} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="mt-6 flex flex-col items-center text-center">
                  <IconCircle icon={Navigation} />
                  <p className="mt-3 text-base text-[#5e5e5e]">No active trip right now.</p>
                  <Link to="/driver/requests" className="uber-link mt-2 text-sm">View requests</Link>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ---------- Requests ---------- */}
      {section === 'requests' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold">Incoming requests</h2>
              <p className="mt-1 text-sm text-[#5e5e5e]">
                {driverOnline ? `${requests.length} request${requests.length === 1 ? '' : 's'} waiting` : 'Go online to see requests'}
              </p>
            </div>
          </div>

          {currentTrip && driverOnline && requests.length > 0 && (
            <p className="rounded-2xl bg-[#f6f6f6] px-5 py-4 text-sm text-[#5e5e5e]">
              Finish your current trip before accepting another. <Link to="/driver/active" className="uber-link">Go to active trip</Link>
            </p>
          )}

          {!driverOnline ? (
            <EmptyState icon={Navigation} title="You're offline" description="Go online to receive ride requests from riders nearby." actionLabel="Go online" onAction={toggleOnline} />
          ) : requests.length > 0 ? (
            <ul className="grid gap-4 lg:grid-cols-2">
              {requests.map((ride) => (
                <li key={ride.id} className="rounded-2xl border border-[#e2e2e2] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <IconCircle icon={User} />
                      <div className="min-w-0">
                        <div className="truncate text-base font-bold">{ride.riderName || 'Rider'}</div>
                        <div className="text-sm text-[#757575]">{ride.category?.name} · {formatDateTime(ride.createdAt)}</div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-2xl font-bold">{formatCurrency(ride.estimatedFare)}</div>
                  </div>

                  <div className="mt-5">
                    <Route pickup={ride.pickup?.name} destination={ride.destination?.name} />
                  </div>

                  <p className="mt-4 text-sm text-[#5e5e5e]">{formatDistance(ride.distanceKm)} · {formatDuration(ride.durationMins)}</p>

                  <div className="mt-5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => accept(ride)}
                      disabled={Boolean(currentTrip)}
                      aria-label={`Accept request from ${ride.riderName || 'rider'}`}
                      className="uber-btn uber-btn-primary flex-1"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => reject(ride.id)}
                      aria-label={`Decline request from ${ride.riderName || 'rider'}`}
                      className="uber-btn uber-btn-ghost flex-1"
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Navigation} title="No requests right now" description="New requests for your vehicle category show up here as soon as a rider books." />
          )}
        </div>
      )}

      {/* ---------- Active trip ---------- */}
      {section === 'active' && awaitingCash.length > 0 && (
        <section className="space-y-3" aria-labelledby="cash-title">
          <h2 id="cash-title" className="text-xl font-bold">Collect cash</h2>
          <ul className="space-y-3">
            {awaitingCash.map((ride) => (
              <li key={ride.id} className="flex flex-col gap-3 rounded-2xl bg-[#f6f6f6] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <IconCircle icon={Banknote} />
                  <div className="min-w-0">
                    <div className="text-base font-bold">Collect {formatCurrency(ride.finalFare || ride.estimatedFare)} from {ride.riderName}</div>
                    <div className="truncate text-sm text-[#5e5e5e]">Trip {shortRideId(ride.id)} · {ride.destination?.name} · Awaiting payment</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => collectCash(ride)}
                  disabled={busyId === ride.id}
                  aria-busy={busyId === ride.id}
                  className="uber-btn uber-btn-primary shrink-0"
                >
                  {busyId === ride.id ? 'Saving…' : 'Cash collected'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {section === 'active' && (
        currentTrip ? (
          <div className="grid gap-6 lg:grid-cols-5">
            <section className="rounded-2xl border border-[#e2e2e2] p-5 sm:p-6 lg:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusBadge status={currentTrip.status} size="lg" />
                <span className="text-sm text-[#757575]">Trip {shortRideId(currentTrip.id)}</span>
              </div>
              <h2 className="mt-4 text-2xl font-bold sm:text-3xl">{STATUS_HEADLINE[currentTrip.status]}</h2>

              <ol className="mt-6">
                {[
                  { label: 'Trip accepted', value: currentTrip.pickup?.name, done: true },
                  { label: 'Arrived at pickup', value: 'Rider boarding', done: ['driver_arriving', 'in_progress'].includes(currentTrip.status) },
                  { label: 'On trip', value: currentTrip.destination?.name, done: currentTrip.status === 'in_progress' },
                  { label: 'Completed', value: formatCurrency(currentTrip.finalFare || currentTrip.estimatedFare), done: false },
                ].map((step, i, arr) => (
                  <li key={step.label} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${step.done ? 'bg-black text-white' : 'bg-[#efefef] text-[#757575]'}`}
                        aria-hidden="true"
                      >
                        {step.done ? <CheckCircle2 size={16} /> : i + 1}
                      </span>
                      {i < arr.length - 1 && <span className={`w-px flex-1 ${step.done ? 'bg-black' : 'bg-[#e2e2e2]'}`} aria-hidden="true" />}
                    </div>
                    <div className="pb-6">
                      <div className={`text-base font-medium ${step.done ? 'text-black' : 'text-[#757575]'}`}>
                        {step.label}<span className="sr-only">{step.done ? ' (done)' : ' (pending)'}</span>
                      </div>
                      <div className="text-sm text-[#5e5e5e]">{step.value}</div>
                    </div>
                  </li>
                ))}
              </ol>

              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  nextAction(currentTrip);
                }}
              >
                {currentTrip.status === 'driver_arriving' && (
                  <div>
                    <label htmlFor={otpId} className="uber-label">Rider's 4-digit code</label>
                    <input
                      id={otpId}
                      className="uber-input max-w-[12rem] text-center text-xl tracking-[0.5em]"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      placeholder="0000"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 4));
                        setOtpError('');
                      }}
                      aria-invalid={Boolean(otpError)}
                      aria-describedby={otpError ? `${otpId}-error` : undefined}
                    />
                    {otpError && <p id={`${otpId}-error`} className="mt-2 text-sm text-[#b3261e]" role="alert">{otpError}</p>}
                  </div>
                )}
                <button type="submit" className="uber-btn uber-btn-primary uber-btn-block">
                  {actionLabel(currentTrip.status)} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </section>

            <section className="space-y-4 lg:col-span-2">
              <div className="rounded-2xl bg-[#f6f6f6] p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white"><User size={20} aria-hidden="true" /></span>
                  <div>
                    <div className="text-base font-bold">{currentTrip.riderName || 'Rider'}</div>
                  </div>
                </div>
                <div className="mt-5">
                  <Route pickup={currentTrip.pickup?.name} destination={currentTrip.destination?.name} />
                </div>
              </div>

              <div className="rounded-2xl border border-[#e2e2e2] p-5 sm:p-6">
                <h2 className="text-xl font-bold">Trip details</h2>
                <dl className="mt-4 divide-y divide-[#e2e2e2] text-base">
                  {[
                    ['Category', currentTrip.category?.name],
                    ['Distance', formatDistance(currentTrip.distanceKm)],
                    ['Duration', formatDuration(currentTrip.durationMins)],
                    ['Payment', currentTrip.paymentMethod && paymentLabel(currentTrip.paymentMethod)],
                  ].filter(([, v]) => v).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 py-3">
                      <dt className="text-[#5e5e5e]">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-3 py-3">
                    <dt className="text-[#5e5e5e]">Your earnings (82%)</dt>
                    <dd className="font-bold">{formatCurrency(currentTrip.driverEarnings || Math.round((currentTrip.estimatedFare || 0) * 0.82))}</dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>
        ) : (
          <EmptyState
            icon={CarFront}
            title="No active trip"
            description="Accept a request to start driving."
            actionLabel="View requests"
            onAction={() => navigate('/driver/requests')}
          />
        )
      )}

      {/* ---------- Earnings ---------- */}
      {section === 'earnings' && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Today" value={formatCurrency(todayEarnings)} icon={Wallet} />
            <StatCard title="This week" value={formatCurrency(weekTotal)} icon={TrendingUp} />
            <StatCard title="Total" value={formatCurrency(totalEarnings)} icon={CheckCircle2} subtitle={`${completedTrips.length} completed trips`} />
            <StatCard title="Avg. per trip" value={formatCurrency(completedTrips.length ? Math.round(totalEarnings / completedTrips.length) : 0)} icon={CreditCard} />
          </div>

          <section className="rounded-2xl border border-[#e2e2e2] p-5 sm:p-6">
            <h2 className="text-xl font-bold">Earnings overview</h2>
            <p className="mt-1 text-sm text-[#5e5e5e]">Last 7 days</p>
            <div className="mt-6">
              <EarningsChart data={weeklyData} height="h-72" />
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold">Trip history</h2>
            {completedTrips.length ? (
              <ul className="mt-2 divide-y divide-[#e2e2e2]">
                {completedTrips.map((ride) => (
                  <li key={ride.id} className="flex items-center justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <div className="truncate text-base font-medium">{ride.pickup?.name} → {ride.destination?.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-sm text-[#757575]">
                        <Clock size={14} aria-hidden="true" /> {formatDateTime(ride.createdAt)} · {ride.category?.name}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-base font-bold">{formatCurrency(ride.driverEarnings || 0)}</div>
                      <div className="text-sm text-[#757575]">
                        Fare {formatCurrency(ride.finalFare || ride.estimatedFare)}
                        {ride.paymentStatus && (
                          <span className={ride.paymentStatus === 'paid' ? 'text-[#05944f]' : 'text-[#8a5300]'}>
                            {' · '}
                            {ride.paymentStatus === 'paid' ? 'Paid' : 'Awaiting payment'}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4">
                <EmptyState icon={Wallet} title="No completed trips yet" description="Finished trips and their payouts will show up here." />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
