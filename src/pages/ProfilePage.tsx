import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Compass, Film, Pencil, User } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Rating } from '../components/ui/Rating';
import { SegmentedTabs, type TabOption } from '../components/ui/SegmentedTabs';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import { LogSheet } from '../features/logging/LogSheet';
import {
  useProfileByUsername,
  useUserLogCounts,
  useUserLogs,
} from '../features/logging/hooks';
import { useAuth } from '../hooks/useAuth';
import type { TitleType } from '../lib/database.types';
import type { LogWithTitle } from '../lib/logs';
import type { TitleInsert } from '../lib/titleMapper';
import { tmdbImage } from '../lib/tmdb';

const HISTORY_TABS: TabOption<TitleType>[] = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

function toTitleInsert(log: LogWithTitle): TitleInsert {
  return {
    tmdb_id: log.title.tmdb_id,
    type: log.title.type,
    name: log.title.name,
    poster_path: log.title.poster_path,
    backdrop_path: log.title.backdrop_path,
    overview: log.title.overview,
    release_year: log.title.release_year,
    runtime_minutes: log.title.runtime_minutes,
    episode_count: log.title.episode_count,
    genres: log.title.genres,
    original_language: log.title.original_language,
  };
}

function ProfileSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading profile">
      <div className="flex items-start gap-4">
        <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-7 w-48 rounded-btn" />
          <Skeleton className="h-4 w-32 rounded-btn" />
          <Skeleton className="h-4 w-72 rounded-btn" />
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<TitleType>('movie');
  const [editingLog, setEditingLog] = useState<LogWithTitle | null>(null);
  const { message: toastMessage, showToast } = useToast();

  const profileQuery = useProfileByUsername(username);
  const profile = profileQuery.data ?? null;
  const countsQuery = useUserLogCounts(profile?.id);
  const logsQuery = useUserLogs(profile?.id, activeTab);

  if (profileQuery.isLoading) {
    return <ProfileSkeleton />;
  }

  if (profileQuery.isError) {
    return (
      <ErrorState
        message={
          profileQuery.error instanceof Error
            ? profileQuery.error.message
            : 'Failed to load profile.'
        }
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  if (!profile) {
    return (
      <EmptyState
        icon={User}
        title="User not found"
        description={`No profile exists for @${username ?? 'unknown'}.`}
        action={
          <Link to="/">
            <Button variant="secondary">Back home</Button>
          </Link>
        }
      />
    );
  }

  const isOwnProfile = currentUser?.id === profile.id;
  const displayName = profile.display_name || profile.username;
  const initial = displayName.charAt(0).toUpperCase();
  const logs = logsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 font-display text-xl font-bold text-text"
          >
            {initial}
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-text md:text-2xl">
              {displayName}
            </h1>
            <p className="text-sm text-muted">@{profile.username}</p>
            {profile.bio ? (
              <p className="max-w-xl pt-1 text-sm text-text">{profile.bio}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div>
            <p className="font-display text-xl font-bold text-teal">
              {countsQuery.data?.moviesLogged ?? 0}
            </p>
            <p className="text-xs text-muted">Movies logged</p>
          </div>
          <div>
            <p className="font-display text-xl font-bold text-teal">
              {countsQuery.data?.seriesLogged ?? 0}
            </p>
            <p className="text-xs text-muted">Series logged</p>
          </div>
        </div>
      </header>

      {/* History Section */}
      <section aria-label="Watch history" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-text md:text-xl">
            History
          </h2>
          <SegmentedTabs
            options={HISTORY_TABS}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="History type"
          />
        </div>

        {logsQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : logsQuery.isError ? (
          <ErrorState
            message={
              logsQuery.error instanceof Error
                ? logsQuery.error.message
                : 'Failed to load history.'
            }
            onRetry={() => void logsQuery.refetch()}
          />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={Film}
            title="Nothing logged yet."
            description="Find something to watch."
            action={
              <Link to="/search">
                <Button variant="secondary">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Browse
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {logs.map((log) => {
                const posterUrl = tmdbImage(log.title.poster_path, 'w185');
                const titleHref = `/title/${log.title.type}/${log.title.tmdb_id}`;

                return (
                  <li
                    key={log.id}
                    className="flex items-start gap-4 p-4 transition-colors duration-150 ease-out hover:bg-surface-2/50"
                  >
                    <Link
                      to={titleHref}
                      className="w-14 shrink-0 overflow-hidden rounded-poster border border-border bg-surface-2"
                    >
                      <div className="aspect-[2/3] w-full">
                        {posterUrl ? (
                          <img
                            src={posterUrl}
                            alt={log.title.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted">
                            <Film className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <Link
                          to={titleHref}
                          className="font-display text-base font-medium text-text hover:text-teal"
                        >
                          {log.title.name}
                          {log.title.release_year ? (
                            <span className="ml-2 text-sm font-normal text-muted">
                              ({log.title.release_year})
                            </span>
                          ) : null}
                        </Link>

                        <span className="text-xs text-muted">
                          {log.watched_on}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <Rating mode="display" value={log.rating} size="sm" />
                        {log.title.type === 'series' && log.episodes_watched !== null ? (
                          <span className="text-xs text-teal">
                            {log.episodes_watched} episodes
                          </span>
                        ) : null}
                      </div>

                      {log.review ? (
                        <p className="line-clamp-2 text-sm text-muted">
                          {log.review}
                        </p>
                      ) : null}
                    </div>

                    {isOwnProfile ? (
                      <Button
                        variant="ghost"
                        aria-label={`Edit log for ${log.title.name}`}
                        onClick={() => setEditingLog(log)}
                        className="shrink-0 px-3"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Edit</span>
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {logsQuery.hasNextPage ? (
              <div className="flex justify-center">
                <Button
                  variant="secondary"
                  isLoading={logsQuery.isFetchingNextPage}
                  onClick={() => void logsQuery.fetchNextPage()}
                >
                  Load more
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {editingLog ? (
        <LogSheet
          open={Boolean(editingLog)}
          onClose={() => setEditingLog(null)}
          titleInput={toTitleInsert(editingLog)}
          existingLog={editingLog}
          onSuccess={(msg) => showToast(msg)}
        />
      ) : null}

      <Toast message={toastMessage} />
    </div>
  );
}
