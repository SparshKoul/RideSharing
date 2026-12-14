import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';

const CURRENT_YEAR = new Date().getFullYear();

export default function PublicLayout() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  if (isHome) {
    return (
      <div className="min-h-screen">
        <Outlet />
      </div>
    );
  }

  return (
    <div className="uber-page flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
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
    </div>
  );
}
