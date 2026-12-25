import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Title, TitleType } from '../../lib/database.types';
import { ensureTitle } from '../../lib/titles';
import type { TitleInsert } from '../../lib/titleMapper';
import {
  getMovieDetails,
  getSeriesDetails,
  getTrending,
  getWatchProviders,
  getWatchRegions,
  searchMovies,
  searchSeries,
} from '../../lib/tmdb';

const TEN_MINUTES_MS = 10 * 60 * 1000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export function useTrendingMovies() {
  return useQuery({
    queryKey: ['tmdb', 'trending', 'movie'],
    queryFn: () => getTrending('movie'),
    staleTime: TEN_MINUTES_MS,
  });
}

export function useTrendingSeries() {
  return useQuery({
    queryKey: ['tmdb', 'trending', 'tv'],
    queryFn: () => getTrending('tv'),
    staleTime: TEN_MINUTES_MS,
  });
}

export function useSearchMovies(query: string) {
  const trimmed = query.trim();
  return useInfiniteQuery({
    queryKey: ['tmdb', 'search', 'movie', trimmed],
    queryFn: ({ pageParam }) => searchMovies(trimmed, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
    enabled: trimmed.length > 0,
    staleTime: TEN_MINUTES_MS,
  });
}

export function useSearchSeries(query: string) {
  const trimmed = query.trim();
  return useInfiniteQuery({
    queryKey: ['tmdb', 'search', 'series', trimmed],
    queryFn: ({ pageParam }) => searchSeries(trimmed, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
    enabled: trimmed.length > 0,
    staleTime: TEN_MINUTES_MS,
  });
}

export function useMovieDetails(tmdbId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['tmdb', 'details', 'movie', tmdbId],
    queryFn: () => getMovieDetails(tmdbId),
    enabled: enabled && Number.isFinite(tmdbId) && tmdbId > 0,
    staleTime: TEN_MINUTES_MS,
  });
}

export function useSeriesDetails(tmdbId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['tmdb', 'details', 'series', tmdbId],
    queryFn: () => getSeriesDetails(tmdbId),
    enabled: enabled && Number.isFinite(tmdbId) && tmdbId > 0,
    staleTime: TEN_MINUTES_MS,
  });
}

export function useEnsureTitle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (titleInput: TitleInsert) => ensureTitle(titleInput),
    onSuccess: (row) => {
      queryClient.setQueryData<Title>(
        ['localTitle', row.type, row.tmdb_id],
        row
      );
    },
  });
}

export function useCachedTitle(type: TitleType, tmdbId: number) {
  return useQuery<Title | null>({
    queryKey: ['localTitle', type, tmdbId],
    queryFn: () => null,
    enabled: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useWatchProviders(
  type: TitleType,
  tmdbId: number,
  enabled: boolean
) {
  return useQuery({
    queryKey: ['tmdb', 'providers', type, tmdbId],
    queryFn: () => getWatchProviders(type, tmdbId),
    enabled: enabled && Number.isFinite(tmdbId) && tmdbId > 0,
    staleTime: SIX_HOURS_MS,
  });
}

export function useWatchRegions() {
  return useQuery({
    queryKey: ['tmdb', 'watchRegions'],
    queryFn: () => getWatchRegions(),
    staleTime: SIX_HOURS_MS,
  });
}

export function isValidTitleType(value: string | undefined): value is TitleType {
  return value === 'movie' || value === 'series';
}
