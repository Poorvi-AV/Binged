import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, X } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { HorizontalRail } from '../components/ui/HorizontalRail';
import { PosterCard } from '../components/ui/PosterCard';
import { SectionHeader } from '../components/ui/SectionHeader';
import { SegmentedTabs, type TabOption } from '../components/ui/SegmentedTabs';
import { Skeleton } from '../components/ui/Skeleton';
import {
  useSearchMovies,
  useSearchSeries,
  useTrendingMovies,
  useTrendingSeries,
} from '../features/discovery/hooks';
import { useMyLogKeys } from '../features/logging/hooks';
import type { TitleType } from '../lib/database.types';
import { parseReleaseYear } from '../lib/titleMapper';

const TYPE_TABS: TabOption<TitleType>[] = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div
      aria-label="Loading titles"
      className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="aspect-[2/3] w-full rounded-poster" />
          <Skeleton className="h-4 w-4/5 rounded-btn" />
          <Skeleton className="h-3 w-1/3 rounded-btn" />
        </div>
      ))}
    </div>
  );
}

function RailSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="w-32 shrink-0 space-y-2 sm:w-40">
          <Skeleton className="aspect-[2/3] w-full rounded-poster" />
          <Skeleton className="h-4 w-4/5 rounded-btn" />
          <Skeleton className="h-3 w-1/3 rounded-btn" />
        </div>
      ))}
    </div>
  );
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const urlType: TitleType =
    searchParams.get('type') === 'series' ? 'series' : 'movie';

  const [inputValue, setInputValue] = useState(urlQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync local input when navigating back/forward
  useEffect(() => {
    setInputValue(urlQuery);
  }, [urlQuery]);

  // Autofocus on desktop only
  useEffect(() => {
    if (window.matchMedia('(min-width: 768px)').matches) {
      inputRef.current?.focus();
    }
  }, []);

  // Debounce URL query update by 300ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = inputValue.trim();
      if (trimmed === urlQuery.trim()) {
        return;
      }
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('q', trimmed);
      } else {
        next.delete('q');
      }
      setSearchParams(next, { replace: true });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [inputValue, searchParams, setSearchParams, urlQuery]);

  const handleTabChange = (nextType: TitleType) => {
    const next = new URLSearchParams(searchParams);
    next.set('type', nextType);
    setSearchParams(next, { replace: true });
  };

  const handleClear = () => {
    setInputValue('');
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const activeQuery = urlQuery.trim();
  const hasQuery = activeQuery.length > 0;

  const trendingMovies = useTrendingMovies();
  const trendingSeries = useTrendingSeries();
  const movieSearch = useSearchMovies(urlType === 'movie' ? activeQuery : '');
  const seriesSearch = useSearchSeries(urlType === 'series' ? activeQuery : '');
  const myLogKeys = useMyLogKeys();

  const activeSearch = urlType === 'movie' ? movieSearch : seriesSearch;

  return (
    <div className="space-y-8">
      <div className="space-y-4 border-b border-border pb-6">
        <div>
          <h1 className="font-display text-xl font-bold text-text md:text-2xl">
            Search &amp; Discover
          </h1>
          <p className="mt-1 text-sm text-muted">
            Find movies and series to log or add to your watchlists.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-xl">
            <label htmlFor="tmdb-search-input" className="sr-only">
              Search movies and series
            </label>
            <SearchIcon
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="tmdb-search-input"
              type="search"
              placeholder={
                urlType === 'movie'
                  ? 'Search movies...'
                  : 'Search series...'
              }
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="h-11 w-full rounded-btn border border-border bg-surface-2 pl-10 pr-10 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out focus:border-teal"
            />
            {inputValue ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={handleClear}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-btn text-muted hover:text-text"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <SegmentedTabs
            options={TYPE_TABS}
            value={urlType}
            onChange={handleTabChange}
            ariaLabel="Title type"
          />
        </div>
      </div>

      {!hasQuery ? (
        <div className="space-y-10">
          <section aria-label="Trending movies this week" className="space-y-4">
            <SectionHeader title="Trending movies this week" />
            {trendingMovies.isLoading ? (
              <RailSkeleton />
            ) : trendingMovies.isError ? (
              <ErrorState
                message={trendingMovies.error.message}
                onRetry={() => void trendingMovies.refetch()}
              />
            ) : (
              <HorizontalRail ariaLabel="Trending movies">
                {trendingMovies.data?.results.map((movie) => {
                  const key = `movie:${movie.id}`;
                  return (
                    <div
                      key={movie.id}
                      className="w-32 shrink-0 snap-start sm:w-40"
                    >
                      <PosterCard
                        tmdbId={movie.id}
                        type="movie"
                        title={movie.title}
                        posterPath={movie.poster_path}
                        releaseYear={parseReleaseYear(movie.release_date)}
                        rating={movie.vote_average}
                        watched={myLogKeys.has(key)}
                        userRating={myLogKeys.get(key)}
                      />
                    </div>
                  );
                })}
              </HorizontalRail>
            )}
          </section>

          <section aria-label="Trending series this week" className="space-y-4">
            <SectionHeader title="Trending series this week" />
            {trendingSeries.isLoading ? (
              <RailSkeleton />
            ) : trendingSeries.isError ? (
              <ErrorState
                message={trendingSeries.error.message}
                onRetry={() => void trendingSeries.refetch()}
              />
            ) : (
              <HorizontalRail ariaLabel="Trending series">
                {trendingSeries.data?.results.map((series) => {
                  const key = `series:${series.id}`;
                  return (
                    <div
                      key={series.id}
                      className="w-32 shrink-0 snap-start sm:w-40"
                    >
                      <PosterCard
                        tmdbId={series.id}
                        type="series"
                        title={series.name}
                        posterPath={series.poster_path}
                        releaseYear={parseReleaseYear(series.first_air_date)}
                        rating={series.vote_average}
                        watched={myLogKeys.has(key)}
                        userRating={myLogKeys.get(key)}
                      />
                    </div>
                  );
                })}
              </HorizontalRail>
            )}
          </section>
        </div>
      ) : activeSearch.isLoading ? (
        <PosterGridSkeleton />
      ) : activeSearch.isError ? (
        <ErrorState
          message={activeSearch.error.message}
          onRetry={() => void activeSearch.refetch()}
        />
      ) : (
        (() => {
          const movieItems =
            urlType === 'movie'
              ? movieSearch.data?.pages.flatMap((page) => page.results) ?? []
              : [];
          const seriesItems =
            urlType === 'series'
              ? seriesSearch.data?.pages.flatMap((page) => page.results) ?? []
              : [];
          const count = urlType === 'movie' ? movieItems.length : seriesItems.length;

          if (count === 0) {
            return (
              <EmptyState
                icon={SearchIcon}
                title={`Nothing found for '${activeQuery}'.`}
                description="Check the spelling or try another title."
              />
            );
          }

          return (
            <div className="space-y-8">
              <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {urlType === 'movie'
                  ? movieItems.map((movie) => {
                      const key = `movie:${movie.id}`;
                      return (
                        <PosterCard
                          key={movie.id}
                          tmdbId={movie.id}
                          type="movie"
                          title={movie.title}
                          posterPath={movie.poster_path}
                          releaseYear={parseReleaseYear(movie.release_date)}
                          rating={movie.vote_average}
                          watched={myLogKeys.has(key)}
                          userRating={myLogKeys.get(key)}
                        />
                      );
                    })
                  : seriesItems.map((series) => {
                      const key = `series:${series.id}`;
                      return (
                        <PosterCard
                          key={series.id}
                          tmdbId={series.id}
                          type="series"
                          title={series.name}
                          posterPath={series.poster_path}
                          releaseYear={parseReleaseYear(series.first_air_date)}
                          rating={series.vote_average}
                          watched={myLogKeys.has(key)}
                          userRating={myLogKeys.get(key)}
                        />
                      );
                    })}
              </div>

              {activeSearch.hasNextPage ? (
                <div className="flex justify-center">
                  <Button
                    variant="secondary"
                    isLoading={activeSearch.isFetchingNextPage}
                    onClick={() => void activeSearch.fetchNextPage()}
                  >
                    Load more
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })()
      )}
    </div>
  );
}
