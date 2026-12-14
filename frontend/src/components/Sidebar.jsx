import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Navigation, Clock, User, Wallet, Inbox, CarFront } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const riderNav = [
  { to: '/rider/dashboard', label: 'Home', icon: Home },
  { to: '/rider/book', label: 'Request a ride', icon: Navigation },
  { to: '/rider/trips', label: 'Your trips', icon: Clock },
  { to: '/rider/profile', label: 'Account', icon: User },
];

const driverNav = [
  { to: '/driver', label: 'Overview', icon: Home },
  { to: '/driver/requests', label: 'Requests', icon: Inbox },
  { to: '/driver/active', label: 'Active trip', icon: CarFront },
  { to: '/driver/earnings', label: 'Earnings', icon: Wallet },
  { to: '/driver/account', label: 'Account', icon: User },
];

export default function Sidebar() {
  const { currentUser, role } = useAuth();
  const location = useLocation();
  const isDriver = role === 'driver' || location.pathname.startsWith('/driver');
  const items = isDriver ? driverNav : riderNav;
  const name = currentUser?.name || (isDriver ? 'Driver' : 'Rider');

  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r border-[#e2e2e2] bg-white px-4 py-6 md:flex">
      <div className="flex items-center gap-3 px-2">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black text-base font-bold text-white">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <div className="truncate font-bold">{name}</div>
          <div className="truncate text-sm text-[#5e5e5e]">{isDriver ? 'Driver' : 'Rider'} account</div>
        </div>
      </div>

      <nav className="mt-8 flex-1 space-y-1" aria-label="Console navigation">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/driver' || to === '/rider/dashboard'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-medium transition-colors ${
                isActive ? 'bg-[#efefef] text-black' : 'text-[#5e5e5e] hover:bg-[#f6f6f6] hover:text-black'
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <p className="px-2 text-xs leading-relaxed text-[#757575]">
        RideEzz demo. Trips and payments are simulated.
      </p>
    </aside>
  );
}
