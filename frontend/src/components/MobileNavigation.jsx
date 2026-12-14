import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Navigation, Clock, User, Inbox, Wallet, Activity, CarFront } from 'lucide-react';
import { useRide } from '../hooks/useRide';
import { useAuth } from '../hooks/useAuth';

export default function MobileNavigation() {
  const { activeRide } = useRide();
  const { role } = useAuth();
  const location = useLocation();
  const isDriver = role === 'driver' || location.pathname.startsWith('/driver');

  const riderTabs = [
    { to: '/rider/dashboard', label: 'Home', icon: Home, end: true },
    { to: '/rider/book', label: 'Ride', icon: Navigation },
    activeRide
      ? { to: `/rider/ride/${activeRide.id}`, label: 'Live', icon: Activity }
      : { to: '/rider/trips', label: 'Trips', icon: Clock },
    { to: '/rider/profile', label: 'Account', icon: User },
  ];

  const driverTabs = [
    { to: '/driver', label: 'Home', icon: Home, end: true },
    { to: '/driver/requests', label: 'Requests', icon: Inbox },
    { to: '/driver/active', label: 'Trip', icon: CarFront },
    { to: '/driver/earnings', label: 'Earnings', icon: Wallet },
  ];

  const tabs = isDriver ? driverTabs : riderTabs;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-[#e2e2e2] bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 md:hidden"
      aria-label="Mobile navigation"
    >
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={label}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-medium transition-colors ${
              isActive ? 'text-black' : 'text-[#757575]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon size={21} strokeWidth={isActive ? 2.4 : 1.8} />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
