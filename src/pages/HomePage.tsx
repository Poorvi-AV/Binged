import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import { FeedCard } from '../features/social/FeedCard';
import { FollowButton } from '../features/social/FollowButton';
import {
  useFollowCounts,
  useFriendFeed,
  usePeopleToFollow,
} from '../features/social/hooks';
import { ContinueWatchingRail } from '../features/logging/ContinueWatchingRail';
import { PersonaCard } from '../features/stats/PersonaCard';
import { useStatsData } from '../features/stats/hooks';
import { useAuth } from '../hooks/useAuth';
import { computePersona } from '../lib/persona';
import { computeGenreBreakdown, computeStatsSummary } from '../lib/stats';

function FeedSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading feed">
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-36 w-full" />
    </div>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const { message: toastMessage, showToast } = useToast();

  const feedQuery = useFriendFeed();
  const followCountsQuery = useFollowCounts(user?.id);
  const suggestionsQuery = usePeopleToFollow(5);
  const statsQuery = useStatsData();

  const statsLogs = statsQuery.data ?? [];
  const summary = useMemo(() => computeStatsSummary(statsLogs), [statsLogs]);
  const persona = useMemo(() => computePersona(statsLogs), [statsLogs]);
  const topGenres = useMemo(
    () =>
      computeGenreBreakdown(statsLogs, 'all')
        .filter((s) => s.genre !== 'Other')
        .slice(0, 3)
        .map((s) => s.genre),
    [statsLogs]
  );

  const feedItems =
    feedQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const followingCount = followCountsQuery.data?.following ?? 0;
  const suggestions = suggestionsQuery.data ?? [];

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

      <ContinueWatchingRail onToast={showToast} />

      <div className="grid grid-cols-1 gap-8 min-[1200px]:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Friend activity feed" className="space-y-4">
          {feedQuery.isLoading ? (
            <FeedSkeleton />
          ) : feedQuery.isError ? (
            <ErrorState
              message={
                feedQuery.error instanceof Error
                  ? feedQuery.error.message
                  : 'Failed to load your feed.'
              }
              onRetry={() => void feedQuery.refetch()}
            />
          ) : feedItems.length === 0 ? (
            followingCount === 0 && !followCountsQuery.isLoading ? (
              <EmptyState
                icon={Users}
                title="Your feed is quiet"
                description="Follow people to see what they are watching."
                action={
                  <Link to="/search?type=people">
                    <Button variant="secondary">Find people</Button>
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={Users}
                title="Nothing new yet"
                description="Recent watches from people you follow will show up here."
              />
            )
          ) : (
            <div className="space-y-4">
              {feedItems.map((item) => (
                <FeedCard key={item.log_id} item={item} />
              ))}

              {feedQuery.hasNextPage ? (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="secondary"
                    isLoading={feedQuery.isFetchingNextPage}
                    onClick={() => void feedQuery.fetchNextPage()}
                  >
                    Load more
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <aside
          aria-label="Viewer summary and suggestions"
          className="hidden min-[1200px]:block space-y-4"
        >
          {statsQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : (
            <Link to="/stats" className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">
              <PersonaCard
                persona={persona}
                totalHours={summary.totalHours}
                topGenres={topGenres}
                loggedCount={new Set(statsLogs.map((l) => l.title.id)).size}
                compact
              />
            </Link>
          )}

          <div className="rounded-card border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-text">
                People to follow
              </h2>
              <Link
                to="/search?type=people"
                className="text-xs font-medium text-teal hover:underline"
              >
                See all
              </Link>
            </div>

            {suggestionsQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-11 w-full rounded-btn" />
                <Skeleton className="h-11 w-full rounded-btn" />
                <Skeleton className="h-11 w-full rounded-btn" />
              </div>
            ) : suggestions.length === 0 ? (
              <p className="text-sm text-muted">
                No new suggestions right now.
              </p>
            ) : (
              <ul className="space-y-3">
                {suggestions.map((person) => {
                  const displayName = person.display_name || person.username;
                  const initial = displayName.charAt(0).toUpperCase();

                  return (
                    <li
                      key={person.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <Link
                        to={`/u/${person.username}`}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-btn hover:text-teal"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 font-display text-xs font-bold text-text"
                        >
                          {initial}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text">
                            {displayName}
                          </p>
                          <p className="truncate text-xs text-muted">
                            @{person.username}
                          </p>
                        </div>
                      </Link>

                      <div className="shrink-0">
                        <FollowButton
                          profileId={person.id}
                          username={person.username}
                          onErrorToast={showToast}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <Toast message={toastMessage} />
    </div>
  );
}
