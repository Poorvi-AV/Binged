import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../hooks/useAuth';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, isLoading, sessionExpired } = useAuth();
  const location = useLocation();

  const isDevStatsDemo =
    import.meta.env.DEV &&
    location.pathname === '/stats' &&
    new URLSearchParams(location.search).has('demo');

  if (isDevStatsDemo) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-bg px-4 py-8 md:px-8">
        <div className="mx-auto max-w-[1100px]">
          <PageSkeleton />
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate
        to="/login"
        state={{ from: `${location.pathname}${location.search}`, sessionExpired }}
        replace
      />
    );
  }

  return <>{children}</>;
}
