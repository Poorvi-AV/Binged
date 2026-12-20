import { useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import type { TitleType } from '../../lib/database.types';
import {
  deleteWatchLog,
  getMyLog,
  getMyLogs,
  getProfileByUsername,
  getUserHistoryGenres,
  getUserLogCounts,
  getUserLogsPage,
  getUserRatedLogs,
  upsertWatchLog,
  type WatchedSort,
} from '../../lib/logs';
import { ensureTitle } from '../../lib/titles';
import type { TitleInsert } from '../../lib/titleMapper';
import { isSupabaseConfigured } from '../../lib/supabase';

export function useMyLog(type: TitleType, tmdbId: number, enabled = true) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['log', user?.id, type, tmdbId],
    queryFn: () => getMyLog(user!.id, type, tmdbId),
    enabled: Boolean(user?.id && isSupabaseConfigured && enabled && tmdbId > 0),
    staleTime: 60_000,
  });
}

export function useMyLogs() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['logs', user?.id],
    queryFn: () => getMyLogs(user!.id),
    enabled: Boolean(user?.id && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useMyLogKeys(): Map<string, number | null> {
  const { data } = useMyLogs();

  return useMemo(() => {
    const map = new Map<string, number | null>();
    if (!data) return map;
    for (const log of data) {
      map.set(`${log.title.type}:${log.title.tmdb_id}`, log.rating);
    }
    return map;
  }, [data]);
}

export function useProfileByUsername(username: string | undefined) {
  return useQuery({
    queryKey: ['profileByUsername', username],
    queryFn: () => getProfileByUsername(username!),
    enabled: Boolean(username && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useUserLogCounts(userId: string | undefined) {
  return useQuery({
    queryKey: ['userLogCounts', userId],
    queryFn: () => getUserLogCounts(userId!),
    enabled: Boolean(userId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useUserLogs(
  userId: string | undefined,
  type: TitleType,
  sort: WatchedSort = 'recent',
  genre: string | null = null
) {
  return useInfiniteQuery({
    queryKey: ['userLogs', userId, type, sort, genre ?? 'All'],
    queryFn: ({ pageParam }) =>
      getUserLogsPage(userId!, type, pageParam, { sort, genre, pageSize: 20 }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length : undefined,
    enabled: Boolean(userId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useUserHistoryGenres(
  userId: string | undefined,
  type: TitleType
) {
  return useQuery({
    queryKey: ['userHistoryGenres', userId, type],
    queryFn: () => getUserHistoryGenres(userId!, type),
    enabled: Boolean(userId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useUserRatedLogs(
  userId: string | undefined,
  type: TitleType
) {
  return useQuery({
    queryKey: ['userRatedLogs', userId, type],
    queryFn: () => getUserRatedLogs(userId!, type),
    enabled: Boolean(userId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useSaveLog() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      titleInput: TitleInsert;
      rating: number | null;
      review: string | null;
      watched_on: string;
      episodes_watched: number | null;
    }) => {
      if (!user) {
        throw new Error('You must be signed in to save a log.');
      }

      const titleRow = await ensureTitle(params.titleInput);

      return upsertWatchLog({
        user_id: user.id,
        title_id: titleRow.id,
        rating: params.rating,
        review: params.review,
        watched_on: params.watched_on,
        episodes_watched:
          params.titleInput.type === 'series' ? params.episodes_watched : null,
      });
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['logs', user?.id] }),
        queryClient.invalidateQueries({
          queryKey: ['log', user?.id, saved.title.type, saved.title.tmdb_id],
        }),
        queryClient.invalidateQueries({ queryKey: ['userLogs', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['userLogCounts', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['userHistoryGenres', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['userRatedLogs', user?.id] }),
      ]);
    },
  });
}

export function useDeleteLog() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { logId: string; type: TitleType; tmdbId: number }) =>
      deleteWatchLog(params.logId),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['logs', user?.id] }),
        queryClient.invalidateQueries({
          queryKey: ['log', user?.id, variables.type, variables.tmdbId],
        }),
        queryClient.invalidateQueries({ queryKey: ['userLogs', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['userLogCounts', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['userHistoryGenres', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['userRatedLogs', user?.id] }),
      ]);
    },
  });
}
