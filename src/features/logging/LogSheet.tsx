import { useEffect, useState, type FormEvent } from 'react';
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
import type { TitleInsert } from '../../lib/titleMapper';
import { useDeleteLog, useSaveLog } from './hooks';

const STATUS_TABS: TabOption<WatchStatus>[] = [
  { value: 'watching', label: 'Watching' },
  { value: 'completed', label: 'Completed' },
];

interface LogSheetProps {
  open: boolean;
  onClose: () => void;
  titleInput: TitleInsert;
  existingLog: LogWithTitle | null;
  onSuccess: (message: string) => void;
}

export function LogSheet({
  open,
  onClose,
  titleInput,
  existingLog,
  onSuccess,
}: LogSheetProps) {
  const isEditing = Boolean(existingLog);
  const isSeries = titleInput.type === 'series';
  const maxEpisodes = titleInput.episode_count ?? null;
  const today = getLocalTodayString();

  const [rating, setRating] = useState<number | null>(null);
  const [watchedOn, setWatchedOn] = useState<string>(today);
  const [review, setReview] = useState<string>('');
  const [episodesWatched, setEpisodesWatched] = useState<number>(maxEpisodes ?? 0);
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
      setEpisodesWatched(existingLog.episodes_watched ?? maxEpisodes ?? 0);
      setStatus(isSeries ? existingLog.status : 'completed');
    } else {
      setRating(null);
      setWatchedOn(getLocalTodayString());
      setReview('');
      setEpisodesWatched(maxEpisodes ?? 0);
      setStatus('completed');
    }
  }, [open, existingLog, maxEpisodes, isSeries]);

  const handleEpisodesChange = (nextCount: number) => {
    setEpisodesWatched(nextCount);
    setFieldErrors((prev) => ({ ...prev, episodesWatched: undefined }));

    if (!isEditing && !statusOverridden && isSeries && maxEpisodes !== null) {
      setStatus(nextCount < maxEpisodes ? 'watching' : 'completed');
    }
  };

  const performSave = () => {
    setSubmitError(null);
    const effectiveStatus: WatchStatus = isSeries ? status : 'completed';

    const validation = validateLogInput(
      {
        rating,
        watchedOn,
        review,
        episodesWatched: isSeries ? episodesWatched : null,
        status: effectiveStatus,
      },
      {
        type: titleInput.type,
        episodeCount: maxEpisodes,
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
        episodes_watched: isSeries ? episodesWatched : null,
        status: effectiveStatus,
      },
      {
        onSuccess: () => {
          onClose();
          onSuccess(isEditing ? 'Log updated' : `Logged ${titleInput.name}`);
        },
        onError: (err) => {
          setSubmitError(err instanceof Error ? err.message : 'Failed to save log.');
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
          setSubmitError(err instanceof Error ? err.message : 'Failed to remove log.');
        },
      }
    );
  };

  const stepEpisodes = (delta: number) => {
    const next = episodesWatched + delta;
    if (next < 0) {
      handleEpisodesChange(0);
    } else if (maxEpisodes !== null && next > maxEpisodes) {
      handleEpisodesChange(maxEpisodes);
    } else {
      handleEpisodesChange(next);
    }
  };

  const scrollFocusedIntoView = (el: HTMLElement) => {
    el.scrollIntoView({ block: 'nearest' });
  };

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

          {/* 4. Series only: episodes watched */}
          {isSeries ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="log-episodes-watched"
                  className="text-sm font-medium text-text"
                >
                  Episodes watched
                </label>
                {maxEpisodes !== null ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEpisodesWatched(maxEpisodes);
                      setStatus('completed');
                      setStatusOverridden(false);
                      setFieldErrors((prev) => ({
                        ...prev,
                        episodesWatched: undefined,
                      }));
                    }}
                    className="min-h-[36px] rounded-btn px-2 text-xs font-medium text-teal hover:bg-surface-2"
                  >
                    All episodes ({maxEpisodes})
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease episodes watched"
                  onClick={() => stepEpisodes(-1)}
                  disabled={episodesWatched <= 0}
                  className="flex h-11 w-11 items-center justify-center rounded-btn border border-border bg-surface-2 text-text hover:bg-surface disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>

                <input
                  id="log-episodes-watched"
                  type="number"
                  min={0}
                  max={maxEpisodes ?? undefined}
                  value={episodesWatched}
                  onFocus={(e) => scrollFocusedIntoView(e.currentTarget)}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    handleEpisodesChange(Number.isNaN(parsed) ? 0 : parsed);
                  }}
                  className="h-11 w-24 rounded-btn border border-border bg-surface-2 px-3 text-center text-base text-text focus:border-teal"
                />

                <button
                  type="button"
                  aria-label="Increase episodes watched"
                  onClick={() => stepEpisodes(1)}
                  disabled={maxEpisodes !== null && episodesWatched >= maxEpisodes}
                  className="flex h-11 w-11 items-center justify-center rounded-btn border border-border bg-surface-2 text-text hover:bg-surface disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>

                {maxEpisodes !== null ? (
                  <span className="text-sm text-muted">/ {maxEpisodes}</span>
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
