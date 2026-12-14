import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { User, LogOut, RotateCcw, HelpCircle, ChevronDown, Clock, Home, LayoutGrid } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useRide } from '../hooks/useRide';

export default function ProfileDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const { currentUser, resetAuthData, logout, role } = useAuth();
  const { resetAllRideData, addToast } = useRide();
  const location = useLocation();
  const isDriver = role === 'driver' || location.pathname.startsWith('/driver');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setIsOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const close = () => setIsOpen(false);

  const handleReset = () => {
    resetAuthData();
    resetAllRideData();
    close();
    addToast('Demo data reset to defaults.', 'success');
  };

  const handleLogout = () => {
    logout();
    close();
    addToast('Signed out.', 'info');
  };

  const name = currentUser?.name || 'Account';
  const accountPath = isDriver ? '/driver/account' : '/rider/profile';
  const itemClass = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] text-black transition-colors hover:bg-[#f6f6f6]';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-white transition-colors hover:bg-white/15"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Open account menu"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-black">
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-32 truncate text-sm font-medium sm:block">{name}</span>
        <ChevronDown size={16} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl bg-white p-2 text-black shadow-[0_4px_16px_rgba(0,0,0,0.16)]"
        >
          <div className="flex items-center gap-3 px-3 py-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-lg font-bold text-white">
              {name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="truncate text-lg font-bold">{name}</div>
              <div className="truncate text-sm text-[#5e5e5e]">{currentUser?.email}</div>
            </div>
          </div>
          <div className="my-1 h-px bg-[#e2e2e2]" />
          <Link role="menuitem" to="/" onClick={close} className={itemClass}>
            <Home size={18} /> Home page
          </Link>
          <Link role="menuitem" to={isDriver ? '/driver' : '/rider/dashboard'} onClick={close} className={itemClass}>
            <LayoutGrid size={18} /> {isDriver ? 'Driver console' : 'Dashboard'}
          </Link>
          <Link role="menuitem" to={accountPath} onClick={close} className={itemClass}>
            <User size={18} /> Manage account
          </Link>
          {!isDriver && (
            <Link role="menuitem" to="/rider/trips" onClick={close} className={itemClass}>
              <Clock size={18} /> Your trips
            </Link>
          )}
          <Link role="menuitem" to="/help" onClick={close} className={itemClass}>
            <HelpCircle size={18} /> Help
          </Link>
          <button role="menuitem" type="button" onClick={handleReset} className={itemClass}>
            <RotateCcw size={18} /> Reset demo data
          </button>
          <div className="my-1 h-px bg-[#e2e2e2]" />
          <button role="menuitem" type="button" onClick={handleLogout} className={`${itemClass} text-[#d32f2f]`}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
