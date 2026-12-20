import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Film,
  Home,
  ListVideo,
  LogOut,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const profilePath = profile?.username ? `/u/${profile.username}` : '/settings';

  const mobileNavItems: NavItem[] = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/lists', label: 'Lists', icon: ListVideo },
    { to: '/stats', label: 'Stats', icon: BarChart3 },
    { to: profilePath, label: 'Profile', icon: User },
  ];

  const desktopNavItems: NavItem[] = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/lists', label: 'Lists', icon: ListVideo },
    { to: '/stats', label: 'Stats', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-dvh bg-bg text-text flex flex-col md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-teal focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-bg"
      >
        Skip to main content
      </a>

      {/* Desktop Left Sidebar (768px and up) */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface md:sticky md:top-0 md:h-dvh"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-6">
          <Film className="h-6 w-6 text-pink" aria-hidden="true" />
          <span className="font-display text-lg font-bold tracking-tight text-text">
            Binged
          </span>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-1 p-4">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center gap-3 rounded-btn px-3 text-sm font-medium transition-colors duration-150 ease-out ${
                    isActive
                      ? 'bg-surface-2 text-pink'
                      : 'text-muted hover:bg-surface-2 hover:text-text'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-4 space-y-1">
          {profile ? (
            <NavLink
              to={profilePath}
              aria-label="View your profile"
              className={({ isActive }) =>
                `block min-h-[44px] rounded-btn px-3 py-2 transition-colors duration-150 ease-out ${
                  isActive
                    ? 'bg-surface-2 text-pink'
                    : 'text-text hover:bg-surface-2'
                }`
              }
            >
              <p className="truncate text-sm font-medium">
                {profile.display_name ?? profile.username}
              </p>
              <p className="truncate text-xs text-muted">@{profile.username}</p>
            </NavLink>
          ) : null}
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-btn px-3 text-sm font-medium text-muted transition-colors duration-150 ease-out hover:bg-surface-2 hover:text-text"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header (< 768px) */}
      <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 md:hidden">
        <div className="flex items-center gap-2">
          <Film className="h-5 w-5 text-pink" aria-hidden="true" />
          <span className="font-display text-lg font-bold tracking-tight text-text">
            Binged
          </span>
        </div>
        <NavLink
          to="/settings"
          aria-label="Settings"
          className={({ isActive }) =>
            `flex h-11 w-11 items-center justify-center rounded-btn transition-colors duration-150 ease-out ${
              isActive ? 'text-pink' : 'text-muted hover:text-text'
            }`
          }
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
        </NavLink>
      </header>

      {/* Main Content Area */}
      <main
        id="main-content"
        className="flex-1 px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-8"
      >
        <div className="mx-auto w-full max-w-[1100px]">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-border bg-surface px-2 md:hidden"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-btn px-2 text-xs font-medium transition-colors duration-150 ease-out ${
                  isActive ? 'text-pink' : 'text-muted hover:text-text'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
