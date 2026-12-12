import { Navigate, Outlet, useLocation, type Location } from 'react-router';
import { FullPageLoader } from '../../components/layout/FullPageLoader';
import { useAuth } from './useAuth';

export const DEFAULT_AUTHENTICATED_PATH = '/dashboard';

interface RedirectState {
  from?: Pick<Location, 'pathname' | 'search' | 'hash'>;
}

/** Renders child routes only for signed-in users; otherwise redirects to /login. */
export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader label="Restoring your session…" />;
  if (status === 'unauthenticated') {
    const state: RedirectState = { from: location };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
}

/** Renders child routes only for signed-out users (login, register). */
export function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader label="Just a moment…" />;
  if (status === 'authenticated') {
    const from = (location.state as RedirectState | null)?.from;
    const target = from
      ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
      : DEFAULT_AUTHENTICATED_PATH;
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
