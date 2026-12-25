import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Compass, Film, Pencil, Upload, User } from 'lucide-react';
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
  useUserHistoryGenres,
  useUserLogs,
} from '../features/logging/hooks';
import { useAuth } from '../hooks/useAuth';
import type { TitleType, WatchStatus } from '../lib/database.types';
import { formatFriendlyDate } from '../lib/date';
import type { LogWithTitle, WatchedSort } from '../lib/logs';
import { computeSeriesProgress } from '../lib/progress';
import type { TitleInsert } from '../lib/titleMapper';
import { tmdbImage } from '../lib/tmdb';

const TYPE_TABS: TabOption<TitleType>[] = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

const SORT_OPTIONS: { value: WatchedSort; label: string }[] = [
  { value: 'recent', label: 'Recently watched' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'title', label: 'Title A to Z' },
];

function parseSort(raw: string | null): WatchedSort {
  if (raw === 'rating' || raw === 'title') return raw;
  return 'recent';
}

function parseStatus(raw: string | null): 'all' | WatchStatus {
  if (raw === 'watching' || raw === 'completed') return raw;
  return 'all';
}

const STATUS_FILTERS: { value: 'all' | WatchStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'watching', label: 'Watching' },
  { value: 'completed', label: 'Completed' },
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

export function WatchedPage() {
  const { username } = useParams<{ username?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser, profile: myProfile } = useAuth();
  const { message: toastMessage, showToast } = useToast();
  const [editingLog, setEditingLog] = useState<LogWithTitle | null>(null);

  const activeType: TitleType =
    searchParams.get('type') === 'series' ? 'series' : 'movie';
  const activeSort = parseSort(searchParams.get('sort'));
  const activeGenre = searchParams.get('genre') ?? 'All';
  const activeStatus: 'all' | WatchStatus =
    activeType === 'series' ? parseStatus(searchParams.get('status')) : 'all';

  const isViewingOther = Boolean(username && username !== myProfile?.username);
  const otherProfileQuery = useProfileByUsername(
    isViewingOther ? username : undefined
  );

  const targetProfile = isViewingOther
    ? otherProfileQuery.data ?? null
    : myProfile;
  const targetUserId = isViewingOther
    ? otherProfileQuery.data?.id
    : currentUser?.id;
  const isOwnHistory = Boolean(
    currentUser && targetUserId && currentUser.id === targetUserId
  );

  const genresQuery = useUserHistoryGenres(targetUserId, activeType);
  const logsQuery = useUserLogs(
    targetUserId,
    activeType,
    activeSort,
    activeGenre === 'All' ? null : activeGenre,
    activeStatus
  );

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    setSearchParams(next, { replace: true });
  };

  if (isViewingOther && otherProfileQuery.isLoading) {
    return (
      <div className="space-y-4" aria-label="Loading watched history">
        <Skeleton className="h-9 w-56 rounded-btn" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (isViewingOther && otherProfileQuery.isError) {
    return (
      <ErrorState
        message={
          otherProfileQuery.error instanceof Error
            ? otherProfileQuery.error.message
            : 'Failed to load user.'
        }
        onRetry={() => void otherProfileQuery.refetch()}
      />
    );
  }

  if (isViewingOther && !targetProfile) {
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

  const genres = ['All', ...(genresQuery.data ?? [])];
  const logs = logsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-text md:text-2xl">
            {isOwnHistory
              ? 'Watched'
              : `${targetProfile?.display_name ?? targetProfile?.username ?? 'User'}'s watched`}
          </h1>
          {targetProfile ? (
            <p className="mt-1 text-sm text-muted">
              <Link
                to={`/u/${targetProfile.username}`}
                className="hover:text-teal"
              >
                @{targetProfile.username}
              </Link>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs
            options={TYPE_TABS}
            value={activeType}
            onChange={(nextType) =>
              updateParams({ type: nextType, genre: null, status: null })
            }
            ariaLabel="Watched type"
          />

          <div className="flex items-center gap-2">
            <label htmlFor="watched-sort" className="sr-only">
              Sort by
            </label>
            <select
              id="watched-sort"
              value={activeSort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              className="h-11 md:h-10 rounded-btn border border-border bg-surface-2 px-3 text-sm font-medium text-text focus:border-teal"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Status filter chips (Series only) */}
      {activeType === 'series' ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Status</span>
          <div
            role="group"
            aria-label="Filter by watch status"
            className="flex flex-wrap gap-2"
          >
            {STATUS_FILTERS.map((opt) => {
              const isSelected = activeStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    updateParams({
                      status: opt.value === 'all' ? null : opt.value,
                    })
                  }
                  className={`min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 ease-out ${
                    isSelected
                      ? 'border-pink bg-pink text-bg'
                      : 'border-border bg-surface-2 text-text hover:border-teal'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Genre filter chips */}
      {genres.length > 1 ? (
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-xs font-medium text-muted">Genre</span>
          <div
            role="group"
            aria-label="Filter by genre"
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {genres.map((genre) => {
              const isSelected = activeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    updateParams({ genre: genre === 'All' ? null : genre })
                  }
                  className={`min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 ease-out ${
                    isSelected
                      ? 'border-pink bg-pink text-bg'
                      : 'border-border bg-surface-2 text-text hover:border-teal'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* List */}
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
              : 'Failed to load watched history.'
          }
          onRetry={() => void logsQuery.refetch()}
        />
      ) : logs.length === 0 ? (
        activeGenre !== 'All' ? (
          <EmptyState
            icon={Film}
            title={`No ${activeGenre} titles logged`}
            description="Try another genre or clear the filter."
            action={
              <Button
                variant="secondary"
                onClick={() => updateParams({ genre: null })}
              >
                Show all
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Film}
            title="Nothing logged yet."
            description="Find something to watch."
            action={
              isOwnHistory ? (
                <div className="flex flex-wrap justify-center gap-3">
                  <Link to="/search">
                    <Button variant="secondary">
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      Browse
                    </Button>
                  </Link>
                  <Link to="/import">
                    <Button variant="secondary">
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      Import from Letterboxd
                    </Button>
                  </Link>
                </div>
              ) : undefined
            }
          />
        )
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
                        {formatFriendlyDate(log.watched_on)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {log.rating !== null ? (
                        <Rating mode="display" value={log.rating} size="sm" />
                      ) : null}
                      {log.title.type === 'series' &&
                      log.episodes_watched !== null ? (
                        <span className="text-xs text-teal">
                          {log.title.episode_count
                            ? `${log.episodes_watched} / ${log.title.episode_count} episodes`
                            : `${log.episodes_watched} episodes`}
                        </span>
                      ) : null}
                      {log.title.type === 'series' &&
                      log.status === 'watching' ? (
                        <span className="text-xs font-medium text-pink">
                          Watching
                        </span>
                      ) : null}
                    </div>

                    {log.title.type === 'series' && log.status === 'watching'
                      ? (() => {
                          const progress = computeSeriesProgress(
                            null,
                            log.episodes_watched,
                            log.title.episode_count
                          );
                          return (
                            <div
                              role="progressbar"
                              aria-label={`${log.title.name} progress`}
                              aria-valuenow={progress.watched}
                              aria-valuemin={0}
                              aria-valuemax={
                                progress.total > 0 ? progress.total : undefined
                              }
                              className="h-1.5 max-w-xs overflow-hidden rounded-full bg-surface-2"
                            >
                              <div
                                className="h-full rounded-full bg-teal"
                                style={{ width: `${progress.percent}%` }}
                              />
                            </div>
                          );
                        })()
                      : null}

                    {log.review ? (
                      <p className="line-clamp-2 text-sm text-muted">
                        {log.review}
                      </p>
                    ) : null}
                  </div>

                  {isOwnHistory ? (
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
