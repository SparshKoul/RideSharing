import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import MobileNavigation from '../components/MobileNavigation';
import IncomingRequestModal from '../components/IncomingRequestModal';
import { useDriverTracking } from '../hooks/useDriverTracking';

export default function DriverLayout() {
  useDriverTracking();
  return (
    <div className="uber-page flex flex-col">
      <Navbar />
      <div className="flex w-full flex-1">
        <Sidebar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-7 sm:px-6 md:pb-10 lg:px-8">
          <Outlet />
        </main>
      </div>
      <MobileNavigation />
      <IncomingRequestModal />
    </div>
  );
}
