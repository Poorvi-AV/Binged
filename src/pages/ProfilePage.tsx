import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { History, Info, ListVideo, LogOut, Pencil, Sparkles, Star, Upload, User } from 'lucide-react';
import { AboutModal } from '../components/ui/AboutModal';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PosterCard } from '../components/ui/PosterCard';
import { SegmentedTabs, type TabOption } from '../components/ui/SegmentedTabs';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import { ListShelf } from '../features/lists/ListShelf';
import { useUserCollections } from '../features/lists/hooks';
import {
  useProfileByUsername,
  useUserLogCounts,
  useUserRatedLogs,
  useUserWatchingSeries,
} from '../features/logging/hooks';
import { EditProfileModal } from '../features/profile/EditProfileModal';
import { FollowButton } from '../features/social/FollowButton';
import { FollowListModal } from '../features/social/FollowListModal';
import { useFollowCounts } from '../features/social/hooks';
import { useAuth } from '../hooks/useAuth';
import type { TitleType } from '../lib/database.types';
import { buildGenreShelves } from '../lib/genreShelves';
import { getPersonaMeta } from '../lib/persona';
import { computeSeriesProgress } from '../lib/progress';

const SHELF_TABS: TabOption<TitleType>[] = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

const DEFAULT_MAX_GENRES = 8;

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
      <div className="grid grid-cols-3 gap-4 max-w-2xl">
        <Skeleton className="aspect-[2/3] w-full rounded-poster" />
        <Skeleton className="aspect-[2/3] w-full rounded-poster" />
        <Skeleton className="aspect-[2/3] w-full rounded-poster" />
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<TitleType>('movie');
  const [showAllGenres, setShowAllGenres] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [followModalMode, setFollowModalMode] = useState<
    'followers' | 'following' | null
  >(null);
  const { message: toastMessage, showToast } = useToast();

  const profileQuery = useProfileByUsername(username);
  const profile = profileQuery.data ?? null;
  const countsQuery = useUserLogCounts(profile?.id);
  const followCountsQuery = useFollowCounts(profile?.id);
  const ratedLogsQuery = useUserRatedLogs(profile?.id, activeTab);
  const watchingSeriesQuery = useUserWatchingSeries(
    activeTab === 'series' ? profile?.id : undefined,
    6
  );
  const collectionsQuery = useUserCollections(profile?.id, activeTab);

  const isOwnProfile = Boolean(
    currentUser && profile && currentUser.id === profile.id
  );

  // Support /settings -> /u/:username?edit=1 redirect
  useEffect(() => {
    if (isOwnProfile && searchParams.get('edit') === '1') {
      setEditOpen(true);
    }
  }, [isOwnProfile, searchParams]);

  const handleCloseEdit = () => {
    setEditOpen(false);
    if (searchParams.has('edit')) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  };

  const allShelves = useMemo(() => {
    const logs = ratedLogsQuery.data ?? [];
    return buildGenreShelves(logs, {
      perGenre: 3,
      maxGenres: Number.MAX_SAFE_INTEGER,
    });
  }, [ratedLogsQuery.data]);

  const visibleShelves = showAllGenres
    ? allShelves
    : allShelves.slice(0, DEFAULT_MAX_GENRES);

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

  const displayName = profile.display_name || profile.username;
  const initial = displayName.charAt(0).toUpperCase();
  const watchedPath = isOwnProfile
    ? '/watched'
    : `/u/${profile.username}/watched`;
  const collections = collectionsQuery.data ?? [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="space-y-5 border-b border-border pb-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 font-display text-xl font-bold text-text"
            >
              {initial}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-xl font-bold text-text md:text-2xl [overflow-wrap:anywhere]">
                  {displayName}
                </h1>
                <Chip variant="teal">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {getPersonaMeta(profile.persona).name}
                </Chip>
              </div>
              <p className="text-sm text-muted [overflow-wrap:anywhere]">
                @{profile.username}
              </p>
              {profile.bio ? (
                <p className="max-w-xl whitespace-pre-wrap pt-1 text-sm text-text [overflow-wrap:anywhere]">
                  {profile.bio}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={watchedPath}
              className="inline-flex h-11 md:h-10 items-center justify-center gap-2 rounded-btn border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors duration-150 ease-out hover:bg-surface"
            >
              <History className="h-4 w-4" aria-hidden="true" />
              View watched
            </Link>

            {isOwnProfile ? (
              <>
                <Button variant="secondary" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit profile
                </Button>
                <Link
                  to="/import"
                  className="inline-flex h-11 md:h-10 items-center justify-center gap-2 rounded-btn border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors duration-150 ease-out hover:bg-surface"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Import from Letterboxd
                </Link>
                <Button
                  variant="secondary"
                  onClick={() => void signOut()}
                  className="md:hidden"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setAboutOpen(true)}
                  className="md:hidden"
                >
                  <Info className="h-4 w-4" aria-hidden="true" />
                  About
                </Button>
              </>
            ) : (
              <FollowButton
                profileId={profile.id}
                username={profile.username}
                onErrorToast={showToast}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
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
          <button
            type="button"
            onClick={() => setFollowModalMode('followers')}
            className="min-h-[44px] rounded-btn px-2 text-left transition-colors duration-150 ease-out hover:bg-surface-2"
          >
            <p className="font-display text-xl font-bold text-teal">
              {followCountsQuery.data?.followers ?? 0}
            </p>
            <p className="text-xs text-muted">Followers</p>
          </button>
          <button
            type="button"
            onClick={() => setFollowModalMode('following')}
            className="min-h-[44px] rounded-btn px-2 text-left transition-colors duration-150 ease-out hover:bg-surface-2"
          >
            <p className="font-display text-xl font-bold text-teal">
              {followCountsQuery.data?.following ?? 0}
            </p>
            <p className="text-xs text-muted">Following</p>
          </button>
        </div>
      </header>

      {/* Single page-level Movies | Series tabs */}
      <div className="flex items-center justify-between gap-3">
        <SegmentedTabs
          options={SHELF_TABS}
          value={activeTab}
          onChange={(next) => {
            setActiveTab(next);
            setShowAllGenres(false);
          }}
          ariaLabel="Profile content type"
        />
      </div>

      {/* Currently watching strip (Series tab only, read-only) */}
      {activeTab === 'series' && (watchingSeriesQuery.data ?? []).length > 0 ? (
        <section aria-label="Currently watching" className="space-y-3">
          <h2 className="font-display text-lg font-bold text-text md:text-xl">
            Currently watching
          </h2>
          <div className="flex flex-wrap gap-3">
            {(watchingSeriesQuery.data ?? []).map((item) => {
              const progress = computeSeriesProgress(
                null,
                item.episodes_watched,
                item.title.episode_count
              );
              return (
                <div
                  key={item.id}
                  className="w-[120px] shrink-0 space-y-1.5 md:w-[150px]"
                >
                  <PosterCard
                    tmdbId={item.title.tmdb_id}
                    type="series"
                    title={item.title.name}
                    posterPath={item.title.poster_path}
                    releaseYear={item.title.release_year}
                    watched
                    hideWatchedCheck
                    userRating={item.rating}
                  />
                  <div
                    role="progressbar"
                    aria-label={`${item.title.name} progress`}
                    aria-valuenow={progress.watched}
                    aria-valuemin={0}
                    aria-valuemax={
                      progress.total > 0 ? progress.total : undefined
                    }
                    className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
                  >
                    <div
                      className="h-full rounded-full bg-teal"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted">
                    {progress.total > 0
                      ? `${progress.watched}/${progress.total} ep`
                      : `${progress.watched} ep`}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Top by genre */}
      <section aria-label="Top by genre" className="space-y-6">
        <h2 className="font-display text-lg font-bold text-text md:text-xl">
          Top by genre
        </h2>

        {ratedLogsQuery.isLoading ? (
          <div className="space-y-6">
            <div className="space-y-3">
              <Skeleton className="h-6 w-36 rounded-btn" />
              <div className="grid grid-cols-3 gap-4 max-w-2xl">
                <Skeleton className="aspect-[2/3] w-full rounded-poster" />
                <Skeleton className="aspect-[2/3] w-full rounded-poster" />
                <Skeleton className="aspect-[2/3] w-full rounded-poster" />
              </div>
            </div>
          </div>
        ) : ratedLogsQuery.isError ? (
          <ErrorState
            message={
              ratedLogsQuery.error instanceof Error
                ? ratedLogsQuery.error.message
                : 'Failed to load genre shelves.'
            }
            onRetry={() => void ratedLogsQuery.refetch()}
          />
        ) : visibleShelves.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No rated titles yet"
            description="Rate a few titles you have watched and your favourites by genre will appear here."
            action={
              isOwnProfile ? (
                <Link to="/search">
                  <Button variant="secondary">Browse titles</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-8">
            {visibleShelves.map((shelf) => (
              <div key={shelf.genre} className="space-y-3">
                <div className="flex items-baseline gap-2.5">
                  <h3 className="font-display text-base font-bold text-text">
                    {shelf.genre}
                  </h3>
                  <span className="text-xs text-muted">
                    {shelf.totalCount}{' '}
                    {shelf.totalCount === 1 ? 'title' : 'titles'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-3">
                  {shelf.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative w-[120px] shrink-0 md:w-[150px]"
                    >
                      <span
                        aria-label={`Rank ${idx + 1}`}
                        className="absolute -left-2 -top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-pink font-display text-sm font-bold text-bg"
                      >
                        {idx + 1}
                      </span>
                      <PosterCard
                        tmdbId={item.title.tmdb_id}
                        type={item.title.type}
                        title={item.title.name}
                        posterPath={item.title.poster_path}
                        releaseYear={item.title.release_year}
                        watched
                        hideWatchedCheck
                        userRating={item.rating}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {!showAllGenres && allShelves.length > DEFAULT_MAX_GENRES ? (
              <div className="flex justify-center pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setShowAllGenres(true)}
                >
                  Show all genres ({allShelves.length})
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Lists */}
      <section aria-label="Lists" className="space-y-4 border-t border-border pt-6">
        <h2 className="font-display text-lg font-bold text-text md:text-xl">
          Lists
        </h2>

        {collectionsQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : collectionsQuery.isError ? (
          <ErrorState
            message={
              collectionsQuery.error instanceof Error
                ? collectionsQuery.error.message
                : 'Failed to load lists.'
            }
            onRetry={() => void collectionsQuery.refetch()}
          />
        ) : collections.length === 0 ? (
          <EmptyState
            icon={ListVideo}
            title="No lists yet."
            description={
              isOwnProfile
                ? `Create a ${activeTab === 'movie' ? 'movie' : 'series'} list from the Lists page.`
                : `No ${activeTab === 'movie' ? 'movie' : 'series'} lists yet.`
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {collections.map((list) => (
              <ListShelf
                key={list.id}
                collectionId={list.id}
                name={list.name}
                kind={list.kind}
                itemCount={list.itemCount}
              />
            ))}
          </div>
        )}
      </section>

      {isOwnProfile ? (
        <>
          <EditProfileModal
            open={editOpen}
            onClose={handleCloseEdit}
            onSaved={(msg) => showToast(msg)}
          />
          <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
        </>
      ) : null}

      {followModalMode ? (
        <FollowListModal
          open={Boolean(followModalMode)}
          onClose={() => setFollowModalMode(null)}
          userId={profile.id}
          mode={followModalMode}
          onErrorToast={showToast}
        />
      ) : null}

      <Toast message={toastMessage} />
    </div>
  );
}
