import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const HOME_BY_ROLE = { rider: '/rider/dashboard', driver: '/driver' };

/**
 * Gate console pages behind a real session. When `role` is given, a signed-in
 * user of the other role is sent to their own home instead of seeing a console
 * the backend would reject anyway.
 */
export default function ProtectedRoute({ children, role }) {
  const { isAuthenticated, isBootstrapping, role: userRole } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white" role="status">
        <span className="text-2xl font-bold tracking-tight">RideEzz</span>
        <span className="h-1 w-24 overflow-hidden rounded-full bg-[#efefef]">
          <span className="block h-full w-1/2 animate-pulse rounded-full bg-black" />
        </span>
        <span className="sr-only">Restoring your session</span>
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (role && userRole && userRole !== role) return <Navigate to={HOME_BY_ROLE[userRole] || '/'} replace />;
  return children;
}
