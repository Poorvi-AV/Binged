import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Film,
  ListPlus,
  Pencil,
  Plus,
  Star,
  User,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { HorizontalRail } from '../components/ui/HorizontalRail';
import { PosterCard } from '../components/ui/PosterCard';
import { Rating } from '../components/ui/Rating';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast, useToast } from '../components/ui/Toast';
import {
  isValidTitleType,
  useCachedTitle,
  useEnsureTitle,
  useMovieDetails,
  useSeriesDetails,
  useWatchProviders,
  useWatchRegions,
} from '../features/discovery/hooks';
import { WhereToWatch } from '../features/discovery/WhereToWatch';
import { AddToListModal } from '../features/lists/AddToListModal';
import { useListsContaining, useMyCollections } from '../features/lists/hooks';
import { LogSheet } from '../features/logging/LogSheet';
import {
  useIncrementEpisode,
  useMarkCompleted,
  useMyLog,
  useMyLogKeys,
} from '../features/logging/hooks';
import { isSupabaseConfigured } from '../lib/supabase';
import { formatFriendlyDate } from '../lib/date';
import { computeSeriesProgress } from '../lib/progress';
import {
  getRealSeasons,
  incrementNext,
  mapTotal,
  summarize,
  toSeasonMap,
} from '../lib/seasons';
import {
  getStoredRegion,
  groupProviders,
  isStreamable,
  setStoredRegion,
} from '../lib/providers';
import {
  mapMovieDetailsToTitle,
  mapSeriesDetailsToTitle,
  normalizeGenres,
  parseReleaseYear,
  resolveSeriesRuntime,
} from '../lib/titleMapper';
import {
  tmdbImage,
  type TmdbCastMember,
  type TmdbVideo,
} from '../lib/tmdb';

function getYoutubeTrailerUrl(videos: TmdbVideo[]): string | null {
  const trailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ??
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ??
    videos.find((v) => v.site === 'YouTube');
  return trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null;
}

function formatSeriesStatus(status: string): string {
  if (status === 'Returning Series') return 'Returning';
  if (status === 'Ended') return 'Ended';
  return status;
}

function TitleDetailSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading title details">
      <Skeleton className="h-56 w-full md:h-72" />
      <div className="flex flex-col gap-6 md:flex-row">
        <Skeleton className="aspect-[2/3] w-40 shrink-0 rounded-poster md:w-[280px]" />
        <div className="flex-1 space-y-4">
          <Skeleton className="h-8 w-2/3 rounded-btn" />
          <Skeleton className="h-4 w-1/3 rounded-btn" />
          <Skeleton className="h-24 w-full rounded-btn" />
        </div>
      </div>
    </div>
  );
}

function CastCard({ member }: { member: TmdbCastMember }) {
  const photo = tmdbImage(member.profile_path, 'w185');

  return (
    <div className="w-28 shrink-0 snap-start space-y-2 sm:w-32">
      <div className="aspect-[2/3] w-full overflow-hidden rounded-poster border border-border bg-surface">
        {photo ? (
          <img
            src={photo}
            alt={member.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface-2 text-muted">
            <User className="h-8 w-8" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="space-y-0.5">
        <p className="line-clamp-1 text-sm font-medium text-text">{member.name}</p>
        <p className="line-clamp-1 text-xs text-muted">{member.character}</p>
      </div>
    </div>
  );
}

export function TitleDetailPage() {
  const { type, tmdbId } = useParams<{ type: string; tmdbId: string }>();
  const parsedId = Number(tmdbId);
  const validType = isValidTitleType(type);
  const validId = Number.isInteger(parsedId) && parsedId > 0;

  const { message: toastMessage, showToast } = useToast();
  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [addToListOpen, setAddToListOpen] = useState(false);
  const [region, setRegion] = useState<string>(() => getStoredRegion());
  const ensureTitleMutation = useEnsureTitle();
  const cachedKeyRef = useRef<string | null>(null);

  const movieQuery = useMovieDetails(parsedId, validType && type === 'movie' && validId);
  const seriesQuery = useSeriesDetails(parsedId, validType && type === 'series' && validId);
  const providersQuery = useWatchProviders(
    validType ? type : 'movie',
    parsedId,
    validType && validId
  );
  const regionsQuery = useWatchRegions();
  const myLogQuery = useMyLog(
    validType ? type : 'movie',
    parsedId,
    validType && validId
  );
  const myLogKeys = useMyLogKeys();
  const cachedTitleQuery = useCachedTitle(validType ? type : 'movie', parsedId);
  const localTitleId =
    cachedTitleQuery.data?.id ??
    ensureTitleMutation.data?.id ??
    myLogQuery.data?.title_id;
  const myCollectionsQuery = useMyCollections(validType ? type : 'movie');
  const listsContainingQuery = useListsContaining(localTitleId);
  const incrementMutation = useIncrementEpisode();
  const markCompletedMutation = useMarkCompleted();

  // Cache title in the background without blocking render
  useEffect(() => {
    if (!isSupabaseConfigured || !validType || !validId) return;

    const cacheKey = `${type}:${parsedId}`;
    if (cachedKeyRef.current === cacheKey) return;

    if (type === 'movie' && movieQuery.data) {
      cachedKeyRef.current = cacheKey;
      ensureTitleMutation.mutate(mapMovieDetailsToTitle(movieQuery.data));
    } else if (type === 'series' && seriesQuery.data) {
      cachedKeyRef.current = cacheKey;
      ensureTitleMutation.mutate(mapSeriesDetailsToTitle(seriesQuery.data));
    }
  }, [type, parsedId, validType, validId, movieQuery.data, seriesQuery.data, ensureTitleMutation]);

  if (!validType || !validId) {
    return (
      <EmptyState
        icon={Film}
        title="Title not found"
        description="That title link is invalid. Check the URL or search for a movie or series."
        action={
          <Link to="/search">
            <Button>Go to Search</Button>
          </Link>
        }
      />
    );
  }

  const activeQuery = type === 'movie' ? movieQuery : seriesQuery;

  if (activeQuery.isLoading) {
    return <TitleDetailSkeleton />;
  }

  if (activeQuery.isError) {
    return (
      <ErrorState
        message={activeQuery.error.message}
        onRetry={() => void activeQuery.refetch()}
      />
    );
  }

  const movie = type === 'movie' ? movieQuery.data : undefined;
  const series = type === 'series' ? seriesQuery.data : undefined;
  const details = movie ?? series;

  if (!details) {
    return null;
  }

  const titleName = movie ? movie.title : series!.name;
  const releaseYear = parseReleaseYear(
    movie ? movie.release_date : series!.first_air_date
  );
  const runtimeMinutes = movie
    ? movie.runtime
    : resolveSeriesRuntime(series!);
  const genres = normalizeGenres(details.genres);
  const backdropUrl = tmdbImage(details.backdrop_path, 'w780');
  const poster185 = tmdbImage(details.poster_path, 'w185');
  const poster342 = tmdbImage(details.poster_path, 'w342');
  const poster500 = tmdbImage(details.poster_path, 'w500');
  const trailerUrl = getYoutubeTrailerUrl(details.videos.results);
  const cast = details.credits.cast.slice(0, 10);
  const director = movie
    ? movie.credits.crew.find((c) => c.job === 'Director')?.name ?? null
    : null;
  const recommendations = details.recommendations.results.slice(0, 12);
  const titleInsert = movie
    ? mapMovieDetailsToTitle(movie)
    : mapSeriesDetailsToTitle(series!);
  const existingLog = myLogQuery.data ?? null;
  const containingLists = (myCollectionsQuery.data ?? []).filter((c) =>
    listsContainingQuery.collectionIds.has(c.id)
  );
  const regionProviders = providersQuery.data?.results[region];
  const titleIsStreamable = isStreamable(groupProviders(regionProviders));

  const handleRegionChange = (nextRegion: string) => {
    setRegion(nextRegion);
    setStoredRegion(nextRegion);
  };

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section aria-label={titleName} className="relative">
        {backdropUrl ? (
          <div className="relative -mx-4 -mt-6 h-52 overflow-hidden md:mx-0 md:mt-0 md:h-72 md:rounded-card">
            <img
              src={backdropUrl}
              alt=""
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-bg via-bg/75 to-transparent"
            />
          </div>
        ) : null}

        <div
          className={`flex flex-col gap-6 md:flex-row md:items-start ${
            backdropUrl ? '-mt-20 relative z-10 md:-mt-28 md:px-6' : ''
          }`}
        >
          {/* Poster */}
          <div className="w-36 shrink-0 md:w-[280px]">
            <div className="aspect-[2/3] w-full overflow-hidden rounded-poster border border-border bg-surface">
              {poster342 ? (
                <img
                  src={poster342}
                  srcSet={`${poster185} 185w, ${poster342} 342w, ${poster500} 500w`}
                  sizes="(max-width: 767px) 144px, 280px"
                  alt={titleName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                  <Film className="h-8 w-8 text-muted" aria-hidden="true" />
                  <span className="text-xs font-medium text-muted">
                    {titleName}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 space-y-4 md:pt-12">
            <div>
              <h1 className="font-display text-xl font-bold text-text md:text-2xl">
                {titleName}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                {releaseYear ? <span>{releaseYear}</span> : null}
                {runtimeMinutes ? (
                  <span>
                    {type === 'movie'
                      ? `${runtimeMinutes} min`
                      : `${runtimeMinutes} min / ep`}
                  </span>
                ) : null}
                {series ? (
                  <span>
                    {formatSeriesStatus(series.status)} · {series.number_of_seasons}{' '}
                    {series.number_of_seasons === 1 ? 'season' : 'seasons'} ·{' '}
                    {series.number_of_episodes} episodes
                  </span>
                ) : null}
                {details.vote_average > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-teal">
                    <Star className="h-3.5 w-3.5 fill-teal text-teal" aria-hidden="true" />
                    TMDB {details.vote_average.toFixed(1)}
                  </span>
                ) : null}
              </div>
            </div>

            {genres.length > 0 || titleIsStreamable ? (
              <div className="flex flex-wrap gap-2">
                {genres.map((genre) => (
                  <Chip key={genre}>{genre}</Chip>
                ))}
                {titleIsStreamable ? (
                  <Chip variant="teal">Streaming</Chip>
                ) : null}
              </div>
            ) : null}

            {details.tagline ? (
              <p className="text-sm italic text-muted">{details.tagline}</p>
            ) : null}

            {details.overview ? (
              <p className="max-w-2xl text-base leading-relaxed text-text">
                {details.overview}
              </p>
            ) : null}

            {director ? (
              <p className="text-sm text-muted">
                Directed by <span className="font-medium text-text">{director}</span>
              </p>
            ) : null}

            {/* Actions row */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button onClick={() => setLogSheetOpen(true)}>
                {existingLog ? (
                  <>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Edit log
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Log
                  </>
                )}
              </Button>
              <Button variant="secondary" onClick={() => setAddToListOpen(true)}>
                {containingLists.length > 0 ? (
                  <>
                    <Check className="h-4 w-4 text-teal" aria-hidden="true" />
                    In {containingLists.length}{' '}
                    {containingLists.length === 1 ? 'list' : 'lists'}
                  </>
                ) : (
                  <>
                    <ListPlus className="h-4 w-4" aria-hidden="true" />
                    Add to list
                  </>
                )}
              </Button>
              {trailerUrl ? (
                <a
                  href={trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 md:h-10 items-center justify-center gap-2 rounded-btn border border-border bg-surface-2 px-4 text-sm font-medium text-text transition-colors duration-150 ease-out hover:bg-surface"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Watch trailer
                </a>
              ) : null}
            </div>

            {containingLists.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted">In lists:</span>
                {containingLists.map((list) => (
                  <Link
                    key={list.id}
                    to={`/lists/${list.id}`}
                    className="inline-flex items-center rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-text transition-colors duration-150 ease-out hover:border-teal hover:text-teal"
                  >
                    {list.name}
                  </Link>
                ))}
              </div>
            ) : null}

            {existingLog ? (
              <div className="rounded-card border border-border bg-surface p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-teal">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {existingLog.status === 'watching'
                        ? 'Currently watching'
                        : `Logged on ${formatFriendlyDate(existingLog.watched_on)}`}
                    </span>
                    {type === 'series' && existingLog.episodes_watched !== null ? (
                      <span className="text-muted">
                        · {existingLog.episodes_watched} ep
                      </span>
                    ) : null}
                  </div>
                  <Rating mode="display" value={existingLog.rating} size="sm" />
                </div>

                {series && existingLog.status === 'watching'
                  ? (() => {
                      const realSeasons = getRealSeasons(series.seasons);
                      const hasSeasons = realSeasons.length > 0;
                      const currentMap = hasSeasons
                        ? existingLog.season_episodes ??
                          toSeasonMap(
                            realSeasons,
                            existingLog.episodes_watched ?? 0
                          )
                        : null;
                      const seasonSummary =
                        hasSeasons && currentMap
                          ? summarize(currentMap, realSeasons)
                          : null;

                      const fallback = computeSeriesProgress(
                        null,
                        existingLog.episodes_watched,
                        series.number_of_episodes
                      );

                      const watched = seasonSummary
                        ? seasonSummary.watched
                        : fallback.watched;
                      const total = seasonSummary
                        ? seasonSummary.total
                        : fallback.total;
                      const percent = seasonSummary
                        ? seasonSummary.percent
                        : fallback.percent;
                      const currentSeason = seasonSummary
                        ? seasonSummary.currentSeason
                        : fallback.season;
                      const currentEpisode = seasonSummary
                        ? seasonSummary.currentEpisode
                        : fallback.episode;
                      const isUpToDate = seasonSummary
                        ? seasonSummary.isUpToDate
                        : fallback.isUpToDate;
                      const canIncrement = total === 0 || watched < total;

                      const handlePlusOne = () => {
                        if (!canIncrement) {
                          showToast('You are up to date');
                          return;
                        }
                        if (hasSeasons && currentMap) {
                          const nextMap = incrementNext(currentMap, realSeasons);
                          if (nextMap === currentMap) {
                            showToast('You are up to date');
                            return;
                          }
                          incrementMutation.mutate(
                            {
                              logId: existingLog.id,
                              tmdbId: series.id,
                              nextEpisodes: mapTotal(nextMap),
                              nextSeasonEpisodes: nextMap,
                            },
                            {
                              onError: (err) =>
                                showToast(
                                  err instanceof Error
                                    ? err.message
                                    : 'Failed to update episode.'
                                ),
                            }
                          );
                          return;
                        }

                        incrementMutation.mutate(
                          {
                            logId: existingLog.id,
                            tmdbId: series.id,
                            nextEpisodes: watched + 1,
                          },
                          {
                            onError: (err) =>
                              showToast(
                                err instanceof Error
                                  ? err.message
                                  : 'Failed to update episode.'
                              ),
                          }
                        );
                      };

                      return (
                        <div className="space-y-2.5 border-t border-border pt-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-teal">
                              S{currentSeason} E{currentEpisode}
                              {total > 0
                                ? `, ${watched} of ${total} episodes`
                                : `, ${watched} episodes`}
                            </span>
                            {isUpToDate ? (
                              <span className="text-teal">Up to date</span>
                            ) : null}
                          </div>

                          {seasonSummary && seasonSummary.segments.length > 0 ? (
                            <div>
                              <div className="flex gap-1">
                                {seasonSummary.segments.map((seg) => {
                                  const segPct =
                                    seg.count > 0
                                      ? Math.round((seg.watched / seg.count) * 100)
                                      : 0;
                                  return (
                                    <div
                                      key={seg.season}
                                      title={`Season ${seg.season}: ${seg.watched} of ${seg.count}`}
                                      className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
                                    >
                                      <div
                                        className="h-full rounded-full bg-teal transition-all duration-200 ease-out"
                                        style={{ width: `${segPct}%` }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="sr-only">
                                {seasonSummary.segments
                                  .map(
                                    (seg) =>
                                      `Season ${seg.season}: ${seg.watched} of ${seg.count}`
                                  )
                                  .join(', ')}
                              </div>
                            </div>
                          ) : (
                            <div
                              role="progressbar"
                              aria-label={`${titleName} progress`}
                              aria-valuenow={watched}
                              aria-valuemin={0}
                              aria-valuemax={total > 0 ? total : undefined}
                              className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
                            >
                              <div
                                className="h-full rounded-full bg-teal transition-all duration-200 ease-out"
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Button
                              variant="secondary"
                              disabled={!canIncrement}
                              isLoading={incrementMutation.isPending}
                              loadingLabel="Saving..."
                              onClick={handlePlusOne}
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              +1 episode
                            </Button>
                            <Button
                              variant="secondary"
                              isLoading={markCompletedMutation.isPending}
                              loadingLabel="Saving..."
                              onClick={() =>
                                markCompletedMutation.mutate(
                                  {
                                    logId: existingLog.id,
                                    tmdbId: series.id,
                                  },
                                  {
                                    onSuccess: () =>
                                      showToast(
                                        `Marked ${titleName} as completed`
                                      ),
                                    onError: (err) =>
                                      showToast(
                                        err instanceof Error
                                          ? err.message
                                          : 'Failed to mark completed.'
                                      ),
                                  }
                                )
                              }
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-teal"
                                aria-hidden="true"
                              />
                              Mark as completed
                            </Button>
                          </div>
                        </div>
                      );
                    })()
                  : null}

                {existingLog.review ? (
                  <p className="line-clamp-2 text-sm text-muted">
                    {existingLog.review}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <WhereToWatch
        region={region}
        onRegionChange={handleRegionChange}
        providersData={providersQuery.data}
        regionsData={regionsQuery.data}
        isLoading={providersQuery.isLoading}
        isError={providersQuery.isError}
        errorMessage={
          providersQuery.isError ? providersQuery.error.message : undefined
        }
        onRetry={() => void providersQuery.refetch()}
      />

      {/* Series Seasons */}
      {series && series.seasons.length > 0 ? (
        <section aria-label="Seasons" className="space-y-4 border-t border-border pt-6">
          <SectionHeader title="Seasons" />
          <div className="divide-y divide-border rounded-card border border-border bg-surface">
            {series.seasons.map((season) => {
              const year = parseReleaseYear(season.air_date);
              return (
                <div
                  key={season.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                >
                  <span className="font-medium text-text">{season.name}</span>
                  <div className="flex items-center gap-4 text-muted">
                    <span className="text-teal">{season.episode_count} episodes</span>
                    {year ? <span>{year}</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Cast Rail */}
      {cast.length > 0 ? (
        <section aria-label="Top cast" className="space-y-4 border-t border-border pt-6">
          <SectionHeader title="Top cast" />
          <HorizontalRail ariaLabel="Top cast">
            {cast.map((member) => (
              <CastCard key={member.id} member={member} />
            ))}
          </HorizontalRail>
        </section>
      ) : null}

      {/* More Like This */}
      {recommendations.length > 0 ? (
        <section aria-label="More like this" className="space-y-4 border-t border-border pt-6">
          <SectionHeader title="More like this" />
          <HorizontalRail ariaLabel="Recommendations">
            {recommendations.map((rec) => {
              const recTitle = 'title' in rec ? rec.title : rec.name;
              const recDate = 'release_date' in rec ? rec.release_date : rec.first_air_date;
              const key = `${type}:${rec.id}`;
              return (
                <div key={rec.id} className="w-32 shrink-0 snap-start sm:w-40">
                  <PosterCard
                    tmdbId={rec.id}
                    type={type}
                    title={recTitle}
                    posterPath={rec.poster_path}
                    releaseYear={parseReleaseYear(recDate)}
                    rating={rec.vote_average}
                    watched={myLogKeys.has(key)}
                    userRating={myLogKeys.get(key)}
                  />
                </div>
              );
            })}
          </HorizontalRail>
        </section>
      ) : null}

      <LogSheet
        open={logSheetOpen}
        onClose={() => setLogSheetOpen(false)}
        titleInput={titleInsert}
        existingLog={existingLog}
        seasons={series?.seasons}
        onSuccess={(msg) => showToast(msg)}
      />

      <AddToListModal
        open={addToListOpen}
        onClose={() => setAddToListOpen(false)}
        titleInput={titleInsert}
        localTitleId={localTitleId}
        onSuccessToast={(msg) => showToast(msg)}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
