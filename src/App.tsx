import { lazy, Suspense, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import {
  HashRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { PageSkeleton } from './components/ui/Skeleton';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { AuthProvider, useAuth } from './hooks/useAuth';

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const WatchedPage = lazy(() =>
  import('./pages/WatchedPage').then((m) => ({ default: m.WatchedPage }))
);
const TitleDetailPage = lazy(() =>
  import('./pages/TitleDetailPage').then((m) => ({ default: m.TitleDetailPage }))
);
const ListsPage = lazy(() =>
  import('./pages/ListsPage').then((m) => ({ default: m.ListsPage }))
);
const ListDetailPage = lazy(() =>
  import('./pages/ListDetailPage').then((m) => ({ default: m.ListDetailPage }))
);
const StatsPage = lazy(() =>
  import('./pages/StatsPage').then((m) => ({ default: m.StatsPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const ImportPage = lazy(() =>
  import('./pages/ImportPage').then((m) => ({ default: m.ImportPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') {
      return status;
    }
  }
  return undefined;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const status = getErrorStatus(error);
        if (status === 401 || status === 403 || status === 404) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Home - Binged';
  if (pathname === '/login') return 'Sign in - Binged';
  if (pathname === '/search') return 'Search - Binged';
  if (pathname === '/watched') return 'Watched - Binged';
  if (pathname === '/lists') return 'Lists - Binged';
  if (pathname.startsWith('/lists/')) return 'List - Binged';
  if (pathname === '/stats') return 'Stats - Binged';
  if (pathname === '/import') return 'Import - Binged';
  if (pathname.startsWith('/title/')) return 'Title - Binged';
  if (/^\/u\/[^/]+\/watched$/.test(pathname)) return 'Watched - Binged';
  if (pathname.startsWith('/u/')) return 'Profile - Binged';
  return 'Page not found - Binged';
}

function RouteTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = getPageTitle(pathname);
  }, [pathname]);

  return null;
}

function FullPageFallback() {
  return (
    <div className="min-h-dvh bg-bg px-4 py-8 md:px-8">
      <div className="mx-auto max-w-[1100px]">
        <PageSkeleton />
      </div>
    </div>
  );
}

function AuthenticatedLayout() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function SettingsRedirect() {
  const { profile } = useAuth();
  if (profile?.username) {
    return <Navigate to={`/u/${profile.username}?edit=1`} replace />;
  }
  return <Navigate to="/" replace />;
}

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <HashRouter>
              <RouteTitleManager />
              <OfflineBanner />
              <Suspense fallback={<FullPageFallback />}>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />

                  <Route element={<AuthenticatedLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/watched" element={<WatchedPage />} />
                    <Route
                      path="/title/:type/:tmdbId"
                      element={<TitleDetailPage />}
                    />
                    <Route path="/lists" element={<ListsPage />} />
                    <Route path="/lists/:id" element={<ListDetailPage />} />
                    <Route path="/stats" element={<StatsPage />} />
                    <Route path="/import" element={<ImportPage />} />
                    <Route path="/u/:username" element={<ProfilePage />} />
                    <Route
                      path="/u/:username/watched"
                      element={<WatchedPage />}
                    />
                    <Route path="/settings" element={<SettingsRedirect />} />
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </HashRouter>
          </AuthProvider>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
export default App;
