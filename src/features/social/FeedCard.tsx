import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';
import { Chip } from '../../components/ui/Chip';
import { Rating } from '../../components/ui/Rating';
import { computeSeriesProgress } from '../../lib/progress';
import { timeAgo } from '../../lib/timeAgo';
import { tmdbImage } from '../../lib/tmdb';
import type { FriendFeedItem } from './api';

interface FeedCardProps {
  item: FriendFeedItem;
}

export function FeedCard({ item }: FeedCardProps) {
  const [expanded, setExpanded] = useState(false);

  const initial = item.username.charAt(0).toUpperCase();
  const title = item.title;
  const titleHref = title
    ? `/title/${title.type}/${title.tmdb_id}`
    : '#';
  const posterUrl = title ? tmdbImage(title.poster_path, 'w185') : null;
  const hasReview = Boolean(item.review && item.review.trim().length > 0);
  const isWatching = item.status === 'watching' && title?.type === 'series';
  const actionVerb = isWatching
    ? 'is watching'
    : hasReview
      ? 'reviewed'
      : item.rating !== null
        ? 'rated'
        : 'logged';
  const watchingProgress = isWatching
    ? computeSeriesProgress(null, item.episodes_watched, title?.episode_count)
    : null;

  const isLongReview = Boolean(item.review && item.review.length > 220);

  return (
    <article className="rounded-card border border-border bg-surface p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to={`/u/${item.username}`}
            aria-label={`View @${item.username}'s profile`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 font-display text-sm font-bold text-text hover:border-teal"
          >
            {initial}
          </Link>
          <p className="min-w-0 text-sm text-muted [overflow-wrap:anywhere]">
            <Link
              to={`/u/${item.username}`}
              className="font-medium text-text hover:text-teal"
            >
              @{item.username}
            </Link>{' '}
            {actionVerb}{' '}
            {title ? (
              <Link
                to={titleHref}
                className="font-medium text-text hover:text-teal"
              >
                {title.name}
              </Link>
            ) : (
              <span className="font-medium text-text">a title</span>
            )}
          </p>
        </div>

        <span className="shrink-0 text-xs text-muted">
          {timeAgo(item.created_at)}
        </span>
      </div>

      <div className="flex items-start gap-4">
        {title ? (
          <Link
            to={titleHref}
            className="w-16 shrink-0 overflow-hidden rounded-poster border border-border bg-surface-2"
          >
            <div className="aspect-[2/3] w-full">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={title.name}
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
        ) : null}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {item.rating !== null ? (
              <Rating mode="display" value={item.rating} size="sm" />
            ) : null}
            {title?.type === 'series' ? <Chip>Series</Chip> : null}
            {watchingProgress ? (
              <span className="text-xs font-medium text-teal">
                S{watchingProgress.season} E{watchingProgress.episode}
              </span>
            ) : null}
          </div>

          {watchingProgress ? (
            <div
              role="progressbar"
              aria-label={`${title?.name ?? 'Series'} progress`}
              aria-valuenow={watchingProgress.watched}
              aria-valuemin={0}
              aria-valuemax={
                watchingProgress.total > 0 ? watchingProgress.total : undefined
              }
              className="h-1.5 max-w-xs overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-teal"
                style={{ width: `${watchingProgress.percent}%` }}
              />
            </div>
          ) : null}

          {hasReview ? (
            <div className="space-y-1">
              <p
                className={`whitespace-pre-wrap text-sm text-text [overflow-wrap:anywhere] ${
                  expanded ? '' : 'line-clamp-4'
                }`}
              >
                {item.review}
              </p>
              {isLongReview ? (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="text-xs font-medium text-teal hover:underline"
                >
                  {expanded ? 'Show less' : 'Read more'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
