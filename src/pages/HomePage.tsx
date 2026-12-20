import { Link } from 'react-router-dom';
import { Compass, Sparkles, Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useAuth } from '../hooks/useAuth';

export function HomePage() {
  const { profile } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-xl font-bold text-text md:text-2xl">
            Home Feed
          </h1>
          <p className="mt-1 text-sm text-muted">
            Recent watches and reviews from people you follow.
          </p>
        </div>
        <Link to="/search">
          <Button>Find a title</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 min-[1200px]:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Friend activity feed">
          <EmptyState
            icon={Users}
            title="Your feed is quiet"
            description="Follow friends or log your first movie or series to see activity here. Friend feed arrives in Phase 6."
            action={
              <Link to="/search">
                <Button variant="secondary">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Browse titles
                </Button>
              </Link>
            }
          />
        </section>

        <aside
          aria-label="Viewer summary"
          className="hidden min-[1200px]:block space-y-4"
        >
          <div className="rounded-card border border-border bg-surface p-5">
            <div className="flex items-center gap-2 text-teal">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-wider">
                Viewer Persona
              </span>
            </div>
            <h2 className="mt-2 font-display text-lg font-bold text-text">
              {profile?.persona ?? 'The Newcomer'}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Log 10 or more titles to unlock your personalized viewer character.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
