import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Rating } from '../../components/ui/Rating';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { SegmentedTabs, type TabOption } from '../../components/ui/SegmentedTabs';
import type { WatchStatus } from '../../lib/database.types';
import type { LogWithTitle } from '../../lib/logs';
import {
  getLocalTodayString,
  REVIEW_MAX_LENGTH,
  validateLogInput,
  type LogValidationErrors,
} from '../../lib/logValidation';
import {
  getRealSeasons,
  isContiguousMap,
  mapTotal,
  seriesTotal,
  setUpTo,
  summarize,
  toSeasonMap,
  type SeasonInfo,
  type SeasonMap,
} from '../../lib/seasons';
import type { TitleInsert } from '../../lib/titleMapper';
import { useSeriesDetails } from '../discovery/hooks';
import { useDeleteLog, useSaveLog } from './hooks';

const STATUS_TABS: TabOption<WatchStatus>[] = [
  { value: 'watching', label: 'Watching' },
  { value: 'completed', label: 'Completed' },
];

type EpisodeMode = 'up_to' | 'by_season';

interface LogSheetProps {
  open: boolean;
  onClose: () => void;
  titleInput: TitleInsert;
  existingLog: LogWithTitle | null;
  seasons?: SeasonInfo[];
  onSuccess: (message: string) => void;
}

export function LogSheet({
  open,
  onClose,
  titleInput,
  existingLog,
  seasons: seasonsProp,
  onSuccess,
}: LogSheetProps) {
  const isEditing = Boolean(existingLog);
  const isSeries = titleInput.type === 'series';

  // If opened from WatchedPage without seasons prop, fetch cached series details
  const seriesDetailsQuery = useSeriesDetails(
    titleInput.tmdb_id,
    open && isSeries && !seasonsProp
  );

  const realSeasons = useMemo(
    () => getRealSeasons(seasonsProp ?? seriesDetailsQuery.data?.seasons),
    [seasonsProp, seriesDetailsQuery.data?.seasons]
  );

  const hasSeasons = isSeries && realSeasons.length > 0;
  const computedTotal = hasSeasons
    ? seriesTotal(realSeasons)
    : (titleInput.episode_count ?? null);
  const today = getLocalTodayString();

  const [rating, setRating] = useState<number | null>(null);
  const [watchedOn, setWatchedOn] = useState<string>(today);
  const [review, setReview] = useState<string>('');
  const [episodesWatched, setEpisodesWatched] = useState<number>(
    computedTotal ?? 0
  );
  const [seasonMap, setSeasonMap] = useState<SeasonMap>({});
  const [episodeMode, setEpisodeMode] = useState<EpisodeMode>('up_to');
  const [status, setStatus] = useState<WatchStatus>('completed');
  const [statusOverridden, setStatusOverridden] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LogValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const saveMutation = useSaveLog();
  const deleteMutation = useDeleteLog();

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setSubmitError(null);
    setConfirmOpen(false);
    setStatusOverridden(false);

    if (existingLog) {
      setRating(existingLog.rating);
      setWatchedOn(existingLog.watched_on);
      setReview(existingLog.review ?? '');
      setStatus(isSeries ? existingLog.status : 'completed');

      if (hasSeasons) {
        const initialMap =
          existingLog.season_episodes ??
          toSeasonMap(realSeasons, existingLog.episodes_watched ?? 0);
        setSeasonMap(initialMap);
        setEpisodesWatched(mapTotal(initialMap));
        setEpisodeMode(
          isContiguousMap(initialMap, realSeasons) ? 'up_to' : 'by_season'
        );
      } else {
        setSeasonMap({});
        setEpisodesWatched(
          existingLog.episodes_watched ?? titleInput.episode_count ?? 0
        );
        setEpisodeMode('up_to');
      }
    } else {
      setRating(null);
      setWatchedOn(getLocalTodayString());
      setReview('');
      setStatus('completed');
      setEpisodeMode('up_to');

      if (hasSeasons) {
        const fullMap = toSeasonMap(realSeasons, seriesTotal(realSeasons));
        setSeasonMap(fullMap);
        setEpisodesWatched(mapTotal(fullMap));
      } else {
        setSeasonMap({});
        setEpisodesWatched(titleInput.episode_count ?? 0);
      }
    }
  }, [
    open,
    existingLog,
    isSeries,
    hasSeasons,
    realSeasons,
    titleInput.episode_count,
  ]);

  const seasonSummary = useMemo(
    () => (hasSeasons ? summarize(seasonMap, realSeasons) : null),
    [hasSeasons, seasonMap, realSeasons]
  );

  const contiguous = useMemo(
    () => (hasSeasons ? isContiguousMap(seasonMap, realSeasons) : true),
    [hasSeasons, seasonMap, realSeasons]
  );

  const applySeasonMap = (nextMap: SeasonMap, forceCompleted?: boolean) => {
    setSeasonMap(nextMap);
    const totalWatched = mapTotal(nextMap);
    setEpisodesWatched(totalWatched);
    setFieldErrors((prev) => ({
      ...prev,
      episodesWatched: undefined,
      seasonEpisodes: undefined,
    }));

    if (forceCompleted) {
      setStatus('completed');
      setStatusOverridden(false);
    } else if (!isEditing && !statusOverridden && computedTotal !== null) {
      setStatus(totalWatched < computedTotal ? 'watching' : 'completed');
    }
  };

  const handleFallbackEpisodesChange = (nextCount: number) => {
    setEpisodesWatched(nextCount);
    setFieldErrors((prev) => ({ ...prev, episodesWatched: undefined }));

    if (!isEditing && !statusOverridden && isSeries && computedTotal !== null) {
      setStatus(nextCount < computedTotal ? 'watching' : 'completed');
    }
  };

  const performSave = () => {
    setSubmitError(null);
    const effectiveStatus: WatchStatus = isSeries ? status : 'completed';
    const effectiveSeasonMap = hasSeasons ? seasonMap : null;
    const effectiveEpisodes = isSeries
      ? hasSeasons
        ? mapTotal(seasonMap)
        : episodesWatched
      : null;

    const validation = validateLogInput(
      {
        rating,
        watchedOn,
        review,
        episodesWatched: effectiveEpisodes,
        seasonEpisodes: effectiveSeasonMap,
        status: effectiveStatus,
      },
      {
        type: titleInput.type,
        episodeCount: computedTotal,
        seasons: hasSeasons ? realSeasons : undefined,
      }
    );

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});

    saveMutation.mutate(
      {
        titleInput,
        rating,
        review: review.trim() || null,
        watched_on: watchedOn,
        episodes_watched: effectiveEpisodes,
        season_episodes: effectiveSeasonMap,
        status: effectiveStatus,
      },
      {
        onSuccess: () => {
          onClose();
          onSuccess(isEditing ? 'Log updated' : `Logged ${titleInput.name}`);
        },
        onError: (err) => {
          setSubmitError(
            err instanceof Error ? err.message : 'Failed to save log.'
          );
        },
      }
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    performSave();
  };

  const handleConfirmDelete = () => {
    if (!existingLog) return;
    deleteMutation.mutate(
      {
        logId: existingLog.id,
        type: titleInput.type,
        tmdbId: titleInput.tmdb_id,
      },
      {
        onSuccess: () => {
          setConfirmOpen(false);
          onClose();
          onSuccess('Removed from history');
        },
        onError: (err) => {
          setConfirmOpen(false);
          setSubmitError(
            err instanceof Error ? err.message : 'Failed to remove log.'
          );
        },
      }
    );
  };

  const stepFallbackEpisodes = (delta: number) => {
    const next = episodesWatched + delta;
    if (next < 0) {
      handleFallbackEpisodesChange(0);
    } else if (computedTotal !== null && next > computedTotal) {
      handleFallbackEpisodesChange(computedTotal);
    } else {
      handleFallbackEpisodesChange(next);
    }
  };

  const scrollFocusedIntoView = (el: HTMLElement) => {
    el.scrollIntoView({ block: 'nearest' });
  };

  const selectedUpToSeason =
    seasonSummary && seasonSummary.watched > 0
      ? seasonSummary.currentSeason
      : 0;
  const selectedUpToSeasonInfo = realSeasons.find(
    (s) => s.season_number === selectedUpToSeason
  );
  const selectedUpToEpisode =
    seasonSummary && seasonSummary.watched > 0
      ? seasonSummary.currentEpisode
      : 0;

  return (
    <>
      <ResponsiveModal
        open={open}
        onClose={onClose}
        title={isEditing ? `Edit log: ${titleInput.name}` : `Log ${titleInput.name}`}
      >
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {submitError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-btn border border-pink bg-surface-2 px-3 py-2.5 text-sm text-pink"
            >
              <span>{submitError}</span>
              <Button type="button" variant="secondary" onClick={performSave}>
                Retry
              </Button>
            </div>
          ) : null}

          {/* Series only: Status */}
          {isSeries ? (
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-text">Status</span>
              <SegmentedTabs
                options={STATUS_TABS}
                value={status}
                onChange={(next) => {
                  setStatus(next);
                  setStatusOverridden(true);
                  setFieldErrors((prev) => ({ ...prev, status: undefined }));
                }}
                ariaLabel="Watch status"
              />
              {fieldErrors.status ? (
                <p className="text-xs text-pink" role="alert">
                  {fieldErrors.status}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* 1. Rating */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-text">Rating</span>
            <Rating
              mode="input"
              value={rating}
              onChange={(next) => {
                setRating(next);
                setFieldErrors((prev) => ({ ...prev, rating: undefined }));
              }}
              label={`Rate ${titleInput.name}`}
            />
            {fieldErrors.rating ? (
              <p className="text-xs text-pink" role="alert">
                {fieldErrors.rating}
              </p>
            ) : null}
          </div>

          {/* 2. Watched on */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="log-watched-on" className="text-sm font-medium text-text">
              Watched on
            </label>
            <input
              id="log-watched-on"
              type="date"
              max={today}
              value={watchedOn}
              onFocus={(e) => scrollFocusedIntoView(e.currentTarget)}
              onChange={(e) => {
                setWatchedOn(e.target.value);
                setFieldErrors((prev) => ({ ...prev, watchedOn: undefined }));
              }}
              className={`h-11 rounded-btn border bg-surface-2 px-3 text-base text-text transition-colors duration-150 ease-out ${
                fieldErrors.watchedOn ? 'border-pink' : 'border-border focus:border-teal'
              }`}
            />
            {fieldErrors.watchedOn ? (
              <p className="text-xs text-pink" role="alert">
                {fieldErrors.watchedOn}
              </p>
            ) : null}
          </div>

          {/* 3. Review */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="log-review" className="text-sm font-medium text-text">
                Review
              </label>
              <span
                className={`text-xs font-medium ${
                  review.length >= 480 ? 'text-pink' : 'text-muted'
                }`}
              >
                {review.length}/{REVIEW_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="log-review"
              rows={3}
              maxLength={REVIEW_MAX_LENGTH}
              placeholder="Write a short thought (optional)"
              value={review}
              onFocus={(e) => scrollFocusedIntoView(e.currentTarget)}
              onChange={(e) => {
                setReview(e.target.value);
                setFieldErrors((prev) => ({ ...prev, review: undefined }));
              }}
              className={`w-full rounded-btn border bg-surface-2 px-3 py-2.5 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out ${
                fieldErrors.review ? 'border-pink' : 'border-border focus:border-teal'
              }`}
            />
            {fieldErrors.review ? (
              <p className="text-xs text-pink" role="alert">
                {fieldErrors.review}
              </p>
            ) : null}
          </div>

          {/* 4. Series only: Episodes watched */}
          {isSeries ? (
            hasSeasons && seasonSummary ? (
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-text">
                    Episodes watched
                  </span>
                  <span
                    aria-live="polite"
                    className="text-xs font-medium text-teal"
                  >
                    {seasonSummary.watched} of {seasonSummary.total} episodes
                  </span>
                </div>

                {episodeMode === 'up_to' ? (
                  <div className="space-y-3">
                    {!contiguous ? (
                      <p className="rounded-btn border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
                        You have a custom pattern. Use season by season to edit
                        it.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="log-up-to-season"
                            className="text-xs text-muted"
                          >
                            Season
                          </label>
                          <select
                            id="log-up-to-season"
                            value={selectedUpToSeason}
                            onChange={(e) => {
                              const nextS = Number.parseInt(e.target.value, 10);
                              if (nextS === 0) {
                                applySeasonMap(setUpTo(realSeasons, 0, 0));
                              } else {
                                applySeasonMap(setUpTo(realSeasons, nextS, 1));
                              }
                            }}
                            className="h-11 rounded-btn border border-border bg-surface-2 px-3 text-sm text-text focus:border-teal"
                          >
                            <option value={0}>Not started</option>
                            {realSeasons.map((s) => (
                              <option key={s.season_number} value={s.season_number}>
                                S{s.season_number}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="log-up-to-episode"
                            className="text-xs text-muted"
                          >
                            Episode
                          </label>
                          <select
                            id="log-up-to-episode"
                            disabled={selectedUpToSeason === 0}
                            value={selectedUpToEpisode}
                            onChange={(e) => {
                              const nextE = Number.parseInt(e.target.value, 10);
                              applySeasonMap(
                                setUpTo(realSeasons, selectedUpToSeason, nextE)
                              );
                            }}
                            className="h-11 rounded-btn border border-border bg-surface-2 px-3 text-sm text-text focus:border-teal disabled:opacity-45"
                          >
                            {selectedUpToSeason === 0 || !selectedUpToSeasonInfo ? (
                              <option value={0}>—</option>
                            ) : (
                              Array.from(
                                { length: selectedUpToSeasonInfo.episode_count },
                                (_, i) => i + 1
                              ).map((epNum) => (
                                <option key={epNum} value={epNum}>
                                  E{epNum}
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            applySeasonMap(
                              toSeasonMap(realSeasons, seasonSummary.total),
                              true
                            )
                          }
                          className="min-h-[36px] rounded-btn border border-border bg-surface-2 px-3 text-xs font-medium text-teal hover:bg-surface"
                        >
                          All episodes ({seasonSummary.total})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            applySeasonMap(setUpTo(realSeasons, 0, 0))
                          }
                          className="min-h-[36px] rounded-btn px-2 text-xs font-medium text-muted hover:text-text"
                        >
                          Reset
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEpisodeMode('by_season')}
                        className="min-h-[36px] px-1 text-xs font-medium text-teal hover:underline"
                      >
                        Set season by season
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface-2">
                      {realSeasons.map((s) => {
                        const key = String(s.season_number);
                        const val = seasonMap[key] ?? 0;
                        const pct = Math.round((val / s.episode_count) * 100);

                        return (
                          <div key={s.season_number} className="space-y-2 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-medium text-text">
                                  Season {s.season_number}
                                </p>
                                <p className="text-xs text-muted">
                                  {s.episode_count} episodes
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Decrease Season ${s.season_number} episodes`}
                                  disabled={val <= 0}
                                  onClick={() =>
                                    applySeasonMap({
                                      ...seasonMap,
                                      [key]: Math.max(0, val - 1),
                                    })
                                  }
                                  className="flex h-11 w-11 items-center justify-center rounded-btn border border-border bg-surface text-text hover:bg-bg disabled:opacity-40"
                                >
                                  <Minus className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <input
                                  type="number"
                                  aria-label={`Season ${s.season_number} episodes watched`}
                                  min={0}
                                  max={s.episode_count}
                                  value={val}
                                  onFocus={(e) =>
                                    scrollFocusedIntoView(e.currentTarget)
                                  }
                                  onChange={(e) => {
                                    const parsed = Number.parseInt(
                                      e.target.value,
                                      10
                                    );
                                    const clamped = Number.isNaN(parsed)
                                      ? 0
                                      : Math.min(
                                          s.episode_count,
                                          Math.max(0, parsed)
                                        );
                                    applySeasonMap({
                                      ...seasonMap,
                                      [key]: clamped,
                                    });
                                  }}
                                  className="h-11 w-14 rounded-btn border border-border bg-surface px-2 text-center text-sm text-text focus:border-teal"
                                />

                                <button
                                  type="button"
                                  aria-label={`Increase Season ${s.season_number} episodes`}
                                  disabled={val >= s.episode_count}
                                  onClick={() =>
                                    applySeasonMap({
                                      ...seasonMap,
                                      [key]: Math.min(s.episode_count, val + 1),
                                    })
                                  }
                                  className="flex h-11 w-11 items-center justify-center rounded-btn border border-border bg-surface text-text hover:bg-bg disabled:opacity-40"
                                >
                                  <Plus className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    applySeasonMap({
                                      ...seasonMap,
                                      [key]: s.episode_count,
                                    })
                                  }
                                  className="min-h-[44px] px-2 text-xs font-medium text-teal hover:underline"
                                >
                                  All
                                </button>
                              </div>
                            </div>

                            <div className="h-1 w-full overflow-hidden rounded-full bg-surface">
                              <div
                                className="h-full rounded-full bg-teal transition-all duration-150 ease-out"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEpisodeMode('up_to')}
                        className="min-h-[36px] px-1 text-xs font-medium text-teal hover:underline"
                      >
                        Back to simple
                      </button>
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted">
                  Used to work out your hours watched.
                </p>

                {fieldErrors.seasonEpisodes || fieldErrors.episodesWatched ? (
                  <p className="text-xs text-pink" role="alert">
                    {fieldErrors.seasonEpisodes ?? fieldErrors.episodesWatched}
                  </p>
                ) : null}
              </div>
            ) : (
              /* Fallback single stepper when TMDB has no usable season data */
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="log-episodes-watched"
                    className="text-sm font-medium text-text"
                  >
                    Episodes watched
                  </label>
                  {computedTotal !== null ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEpisodesWatched(computedTotal);
                        setStatus('completed');
                        setStatusOverridden(false);
                        setFieldErrors((prev) => ({
                          ...prev,
                          episodesWatched: undefined,
                        }));
                      }}
                      className="min-h-[36px] rounded-btn px-2 text-xs font-medium text-teal hover:bg-surface-2"
                    >
                      All episodes ({computedTotal})
                    </button>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease episodes watched"
                    onClick={() => stepFallbackEpisodes(-1)}
                    disabled={episodesWatched <= 0}
                    className="flex h-11 w-11 items-center justify-center rounded-btn border border-border bg-surface-2 text-text hover:bg-surface disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <input
                    id="log-episodes-watched"
                    type="number"
                    min={0}
                    max={computedTotal ?? undefined}
                    value={episodesWatched}
                    onFocus={(e) => scrollFocusedIntoView(e.currentTarget)}
                    onChange={(e) => {
                      const parsed = Number.parseInt(e.target.value, 10);
                      handleFallbackEpisodesChange(
                        Number.isNaN(parsed) ? 0 : parsed
                      );
                    }}
                    className="h-11 w-24 rounded-btn border border-border bg-surface-2 px-3 text-center text-base text-text focus:border-teal"
                  />

                  <button
                    type="button"
                    aria-label="Increase episodes watched"
                    onClick={() => stepFallbackEpisodes(1)}
                    disabled={
                      computedTotal !== null && episodesWatched >= computedTotal
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-btn border border-border bg-surface-2 text-text hover:bg-surface disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {computedTotal !== null ? (
                    <span className="text-sm text-muted">/ {computedTotal}</span>
                  ) : null}
                </div>

                <p className="text-xs text-muted">
                  Used to work out your hours watched.
                </p>

                {fieldErrors.episodesWatched ? (
                  <p className="text-xs text-pink" role="alert">
                    {fieldErrors.episodesWatched}
                  </p>
                ) : null}
              </div>
            )
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            {isEditing ? (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="min-h-[44px] px-1 text-sm font-medium text-muted hover:text-pink"
              >
                Remove from history
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-3">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={saveMutation.isPending}>
                Save
              </Button>
            </div>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Remove from history?"
        description={`This will delete your rating and review for ${titleInput.name}.`}
        confirmLabel="Remove"
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
