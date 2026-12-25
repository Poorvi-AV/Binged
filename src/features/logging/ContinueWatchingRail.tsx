import { Link } from 'react-router-dom';
import { CheckCircle2, Film, Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { HorizontalRail } from '../../components/ui/HorizontalRail';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatFriendlyDate } from '../../lib/date';
import type { LogWithTitle } from '../../lib/logs';
import { computeSeriesProgress } from '../../lib/progress';
import {
  getRealSeasons,
  incrementNext,
  mapTotal,
  summarize,
  toSeasonMap,
} from '../../lib/seasons';
import { tmdbImage } from '../../lib/tmdb';
import { useSeriesDetails } from '../discovery/hooks';
import {
  useContinueWatching,
  useIncrementEpisode,
  useMarkCompleted,
} from './hooks';

function formatShortAirDate(dateStr: string): string {
  const full = formatFriendlyDate(dateStr);
  const parts = full.split(' ');
  return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : full;
}

function ContinueWatchingCard({
  log,
  onToast,
}: {
  log: LogWithTitle;
  onToast: (msg: string) => void;
}) {
  const detailsQuery = useSeriesDetails(log.title.tmdb_id, true);
  const incrementMutation = useIncrementEpisode();
  const markCompletedMutation = useMarkCompleted();

  const details = detailsQuery.data;
  const realSeasons = getRealSeasons(details?.seasons);
  const hasSeasons = realSeasons.length > 0;

  const currentMap = hasSeasons
    ? log.season_episodes ?? toSeasonMap(realSeasons, log.episodes_watched ?? 0)
    : null;

  const seasonSummary =
    hasSeasons && currentMap ? summarize(currentMap, realSeasons) : null;

  const fallbackProgress = computeSeriesProgress(
    null,
    log.episodes_watched,
    details?.number_of_episodes ?? log.title.episode_count
  );

  const watched = seasonSummary
    ? seasonSummary.watched
    : fallbackProgress.watched;
  const total = seasonSummary ? seasonSummary.total : fallbackProgress.total;
  const percent = seasonSummary
    ? seasonSummary.percent
    : fallbackProgress.percent;
  const currentSeason = seasonSummary
    ? seasonSummary.currentSeason
    : fallbackProgress.season;
  const currentEpisode = seasonSummary
    ? seasonSummary.currentEpisode
    : fallbackProgress.episode;
  const isUpToDate = seasonSummary
    ? seasonSummary.isUpToDate
    : fallbackProgress.isUpToDate;

  const posterUrl = tmdbImage(log.title.poster_path, 'w185');
  const titleHref = `/title/series/${log.title.tmdb_id}`;
  const isEnded = details?.status === 'Ended';
  const nextAirDate = details?.next_episode_to_air?.air_date ?? null;

  const canIncrement = total === 0 || watched < total;

  const handleIncrement = () => {
    if (!canIncrement || incrementMutation.isPending) return;

    if (hasSeasons && currentMap) {
      const nextMap = incrementNext(currentMap, realSeasons);
      if (nextMap === currentMap) {
        onToast('You are up to date');
        return;
      }
      const nextTotal = mapTotal(nextMap);
      incrementMutation.mutate(
        {
          logId: log.id,
          tmdbId: log.title.tmdb_id,
          nextEpisodes: nextTotal,
          nextSeasonEpisodes: nextMap,
        },
        {
          onError: (err) => {
            onToast(
              err instanceof Error
                ? err.message
                : 'Could not update episode count.'
            );
          },
        }
      );
      return;
    }

    incrementMutation.mutate(
      {
        logId: log.id,
        tmdbId: log.title.tmdb_id,
        nextEpisodes: watched + 1,
      },
      {
        onError: (err) => {
          onToast(
            err instanceof Error
              ? err.message
              : 'Could not update episode count.'
          );
        },
      }
    );
  };

  const handleMarkCompleted = () => {
    if (markCompletedMutation.isPending) return;
    markCompletedMutation.mutate(
      {
        logId: log.id,
        tmdbId: log.title.tmdb_id,
      },
      {
        onSuccess: () => onToast(`Marked ${log.title.name} as completed`),
        onError: (err) => {
          onToast(
            err instanceof Error ? err.message : 'Could not mark as completed.'
          );
        },
      }
    );
  };

  return (
    <div className="flex w-72 shrink-0 snap-start flex-col justify-between gap-3 rounded-card border border-border bg-surface p-3.5 sm:w-80">
      <div className="flex gap-3">
        <Link
          to={titleHref}
          className="w-16 shrink-0 overflow-hidden rounded-poster border border-border bg-surface-2"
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
          <Link
            to={titleHref}
            className="line-clamp-1 font-display text-sm font-bold text-text hover:text-teal"
          >
            {log.title.name}
          </Link>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-teal">
              S{currentSeason} E{currentEpisode}
            </span>
            <span className="text-muted">
              {total > 0
                ? `${watched} of ${total} episodes`
                : `${watched} episodes`}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={`${log.title.name} progress`}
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

          {isUpToDate ? (
            <p className="text-xs text-teal">You are up to date</p>
          ) : nextAirDate ? (
            <p className="text-xs text-muted">
              Next: {formatShortAirDate(nextAirDate)}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
        {isUpToDate && isEnded ? (
          <Button
            variant="secondary"
            onClick={handleMarkCompleted}
            isLoading={markCompletedMutation.isPending}
            loadingLabel="Saving..."
            className="w-full h-9 md:h-9 text-xs"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            Mark as completed?
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={handleIncrement}
            disabled={!canIncrement}
            isLoading={incrementMutation.isPending}
            loadingLabel="Saving..."
            className="w-full h-9 md:h-9 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            +1 episode
          </Button>
        )}
      </div>
    </div>
  );
}

export function ContinueWatchingRail({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const query = useContinueWatching();

  if (query.isLoading) {
    return (
      <section aria-label="Continue watching" className="space-y-3">
        <SectionHeader title="Continue watching" />
        <div className="flex gap-4 overflow-hidden">
          <Skeleton className="h-36 w-72 shrink-0" />
          <Skeleton className="h-36 w-72 shrink-0" />
        </div>
      </section>
    );
  }

  const items = query.data ?? [];
  if (items.length === 0) {
    return null;
  }

  return (
    <section aria-label="Continue watching" className="space-y-3">
      <SectionHeader title="Continue watching" />
      <HorizontalRail ariaLabel="Continue watching">
        {items.map((log) => (
          <ContinueWatchingCard key={log.id} log={log} onToast={onToast} />
        ))}
      </HorizontalRail>
    </section>
  );
}
