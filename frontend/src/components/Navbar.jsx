import { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useRide } from '../hooks/useRide';
import { useAuth } from '../hooks/useAuth';
import ProfileDropdown from './ProfileDropdown';
import AuthModal from './AuthModal';

const linkClass = ({ isActive }) =>
  `rounded-full px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-white text-black' : 'hover:bg-white/15'}`;

export default function Navbar() {
  const { activeRide } = useRide();
  const { isAuthenticated, role } = useAuth();
  const location = useLocation();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  const isDriver = role === 'driver' || location.pathname.startsWith('/driver');
  // Logo and "Home" always lead back to the public landing page.
  const consoleLinks = !isAuthenticated
    ? []
    : isDriver
      ? [
          { to: '/driver', label: 'Overview', end: true },
          { to: '/driver/requests', label: 'Requests' },
          { to: '/driver/active', label: 'Active trip' },
          { to: '/driver/earnings', label: 'Earnings' },
        ]
      : [
          { to: '/rider/dashboard', label: 'Dashboard' },
          { to: '/rider/book', label: 'Ride' },
          { to: '/rider/trips', label: 'Trips' },
        ];
  const links = [{ to: '/', label: 'Home', end: true }, ...consoleLinks];

  const openAuth = (mode) => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-black text-white">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-2xl font-bold tracking-tight" aria-label="RideEzz home">
            RideEzz
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Quick navigation">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={linkClass}>
                {link.label}
              </NavLink>
            ))}
            <NavLink to="/help" className={linkClass}>Help</NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {activeRide && isAuthenticated && !isDriver && (
            <Link
              to={`/rider/ride/${activeRide.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-black hover:bg-[#e2e2e2]"
            >
              <span className="h-2 w-2 rounded-full bg-[#05944f] uber-pulse-soft" aria-hidden="true" />
              Live trip
            </Link>
          )}
          {isAuthenticated ? (
            <ProfileDropdown />
          ) : (
            <>
              <button type="button" onClick={() => openAuth('login')} className="rounded-full px-3 py-2 text-sm font-medium hover:bg-white/15">
                Log in
              </button>
              <button type="button" onClick={() => openAuth('register')} className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#e2e2e2]">
                Sign up
              </button>
            </>
          )}
        </div>
      </div>
      {!isAuthenticated && <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} initialMode={authMode} />}
    </header>
  );
}
