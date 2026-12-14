import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';

// Layouts
import PublicLayout from './layouts/PublicLayout';
import RiderLayout from './layouts/RiderLayout';
import DriverLayout from './layouts/DriverLayout';
import ProtectedRoute from './components/ProtectedRoute';

// Public pages
import LandingPage from './pages/public/LandingPage';
import HelpPage from './pages/public/HelpPage';

// Rider pages
import RiderDashboard from './pages/rider/RiderDashboard';
import BookingPage from './pages/rider/BookingPage';
import BookingConfirmation from './pages/rider/BookingConfirmation';
import ActiveRidePage from './pages/rider/ActiveRidePage';
import TripsPage from './pages/rider/TripsPage';
import TripDetailsPage from './pages/rider/TripDetailsPage';
import RiderProfilePage from './pages/rider/RiderProfilePage';

// Driver pages
import DriverConsole from './pages/driver/DriverConsole';

const protectedLayout = (element, role) => <ProtectedRoute role={role}>{element}</ProtectedRoute>;

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'help', element: <HelpPage /> },
      { path: 'contact', element: <HelpPage /> },
      { path: 'support', element: <HelpPage /> },
      { path: 'role-select', element: <Navigate to="/rider/dashboard" replace /> },
      { path: 'login', element: <Navigate to="/rider/dashboard" replace /> },
      { path: 'register', element: <Navigate to="/rider/dashboard" replace /> },
    ],
  },

  {
    path: '/rider',
    element: protectedLayout(<RiderLayout />, 'rider'),
    children: [
      { index: true, element: <RiderDashboard /> },
      { path: 'dashboard', element: <RiderDashboard /> },
      { path: 'book', element: <BookingPage /> },
      { path: 'confirm', element: <BookingConfirmation /> },
      { path: 'active', element: <ActiveRidePage /> },
      { path: 'ride/:id', element: <ActiveRidePage /> },
      { path: 'trips', element: <TripsPage /> },
      { path: 'trips/:id', element: <TripDetailsPage /> },
      { path: 'profile', element: <RiderProfilePage /> },
    ],
  },

  {
    path: '/driver',
    element: protectedLayout(<DriverLayout />, 'driver'),
    children: [
      { index: true, element: <DriverConsole section="overview" /> },
      { path: 'requests', element: <DriverConsole section="requests" /> },
      { path: 'active', element: <DriverConsole section="active" /> },
      { path: 'earnings', element: <DriverConsole section="earnings" /> },
      { path: 'account', element: <RiderProfilePage /> },
    ],
  },

  { path: '*', element: <Navigate to="/" replace /> },
]);
