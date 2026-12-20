import { useEffect, useState } from 'react';
import { Check, Film, Loader2, Plus, Search as SearchIcon } from 'lucide-react';
import { ErrorState } from '../../components/ui/ErrorState';
import { ResponsiveModal } from '../../components/ui/ResponsiveModal';
import { Skeleton } from '../../components/ui/Skeleton';
import type { TitleType } from '../../lib/database.types';
import {
  mapMovieDetailsToTitle,
  mapSeriesDetailsToTitle,
  parseReleaseYear,
} from '../../lib/titleMapper';
import { getMovieDetails, getSeriesDetails, tmdbImage } from '../../lib/tmdb';
import { useEnsureTitle, useSearchMovies, useSearchSeries } from '../discovery/hooks';
import { useAddCollectionItem } from './hooks';

interface AddTitlesToListModalProps {
  open: boolean;
  onClose: () => void;
  collectionId: string;
  type: TitleType;
  existingTmdbIds: Set<number>;
  onErrorToast?: (message: string) => void;
}

export function AddTitlesToListModal({
  open,
  onClose,
  collectionId,
  type,
  existingTmdbIds,
}: AddTitlesToListModalProps) {
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const [addedLocalIds, setAddedLocalIds] = useState<Set<number>>(new Set());
  const [rowErrors, setRowErrors] = useState<Map<number, string>>(new Map());

  const ensureTitleMutation = useEnsureTitle();
  const addMutation = useAddCollectionItem();

  useEffect(() => {
    if (!open) {
      setRawQuery('');
      setDebouncedQuery('');
      setPendingIds(new Set());
      setAddedLocalIds(new Set());
      setRowErrors(new Map());
    }
  }, [open]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  const movieSearch = useSearchMovies(type === 'movie' ? debouncedQuery : '');
  const seriesSearch = useSearchSeries(type === 'series' ? debouncedQuery : '');
  const activeSearch = type === 'movie' ? movieSearch : seriesSearch;

  const handleAdd = async (tmdbId: number) => {
    if (pendingIds.has(tmdbId)) return;

    setPendingIds((prev) => new Set(prev).add(tmdbId));
    setRowErrors((prev) => {
      const next = new Map(prev);
      next.delete(tmdbId);
      return next;
    });

    try {
      const titleInput =
        type === 'movie'
          ? mapMovieDetailsToTitle(await getMovieDetails(tmdbId))
          : mapSeriesDetailsToTitle(await getSeriesDetails(tmdbId));
      const row = await ensureTitleMutation.mutateAsync(titleInput);
      await addMutation.mutateAsync({
        collectionId,
        titleId: row.id,
        type,
      });
      setAddedLocalIds((prev) => new Set(prev).add(tmdbId));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add title.';
      setRowErrors((prev) => new Map(prev).set(tmdbId, msg));
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(tmdbId);
        return next;
      });
    }
  };

  const results =
    type === 'movie'
      ? (movieSearch.data?.pages.flatMap((p) => p.results) ?? []).map((m) => ({
          id: m.id,
          name: m.title,
          posterPath: m.poster_path,
          year: parseReleaseYear(m.release_date),
        }))
      : (seriesSearch.data?.pages.flatMap((p) => p.results) ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          posterPath: s.poster_path,
          year: parseReleaseYear(s.first_air_date),
        }));

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={`Add ${type === 'movie' ? 'movies' : 'series'}`}
    >
      <div className="space-y-4">
        <div className="relative">
          <label htmlFor="add-titles-search" className="sr-only">
            Search {type === 'movie' ? 'movies' : 'series'}
          </label>
          <SearchIcon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="add-titles-search"
            type="search"
            placeholder={
              type === 'movie' ? 'Search movies...' : 'Search series...'
            }
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            className="h-11 w-full rounded-btn border border-border bg-surface-2 pl-10 pr-3 text-base text-text placeholder:text-muted focus:border-teal"
          />
        </div>

        {!debouncedQuery ? (
          <p className="py-6 text-center text-sm text-muted">
            Search TMDB to add {type === 'movie' ? 'movies' : 'series'} to this list.
          </p>
        ) : activeSearch.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full rounded-btn" />
            <Skeleton className="h-14 w-full rounded-btn" />
            <Skeleton className="h-14 w-full rounded-btn" />
          </div>
        ) : activeSearch.isError ? (
          <ErrorState
            message={activeSearch.error.message}
            onRetry={() => void activeSearch.refetch()}
          />
        ) : results.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            Nothing found for &apos;{debouncedQuery}&apos;.
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface-2">
            {results.map((item) => {
              const isAdded =
                existingTmdbIds.has(item.id) || addedLocalIds.has(item.id);
              const isBusy = pendingIds.has(item.id);
              const rowError = rowErrors.get(item.id);
              const posterUrl = tmdbImage(item.posterPath, 'w185');

              return (
                <li key={item.id} className="px-3 py-2">
                  <div className="flex min-h-[48px] items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-12 w-8 shrink-0 overflow-hidden rounded-poster border border-border bg-surface">
                        {posterUrl ? (
                          <img
                            src={posterUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted">
                            <Film className="h-3.5 w-3.5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text">
                          {item.name}
                        </p>
                        {item.year ? (
                          <p className="text-xs text-muted">{item.year}</p>
                        ) : null}
                      </div>
                    </div>

                    {isAdded ? (
                      <span
                        aria-label="Added"
                        className="inline-flex h-9 items-center gap-1 rounded-btn border border-teal bg-surface px-2.5 text-xs font-medium text-teal"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Added
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Add ${item.name}`}
                        onClick={() => void handleAdd(item.id)}
                        className="flex h-9 min-w-[36px] shrink-0 items-center justify-center gap-1.5 rounded-btn border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors duration-150 ease-out hover:border-teal hover:text-teal disabled:opacity-60"
                      >
                        {isBusy ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                            <span>Adding...</span>
                          </>
                        ) : (
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>

                  {rowError ? (
                    <div
                      role="alert"
                      className="mt-2 flex items-center justify-between gap-2 rounded-btn border border-pink bg-surface px-2.5 py-1.5 text-xs text-pink"
                    >
                      <span>{rowError}</span>
                      <button
                        type="button"
                        onClick={() => void handleAdd(item.id)}
                        className="font-medium text-text hover:text-teal"
                      >
                        Retry
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ResponsiveModal>
  );
}
