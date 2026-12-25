import { useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import type { TitleType, WatchStatus } from '../../lib/database.types';
import {
  deleteWatchLog,
  getMyLog,
  getMyLogs,
  getProfileByUsername,
  getUserHistoryGenres,
  getUserLogCounts,
  getUserLogsPage,
  getUserRatedLogs,
  getUserWatchingSeries,
  updateWatchLogProgress,
  upsertWatchLog,
  type LogWithTitle,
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
  genre: string | null = null,
  status: 'all' | WatchStatus = 'all'
) {
  return useInfiniteQuery({
    queryKey: ['userLogs', userId, type, sort, genre ?? 'All', status],
    queryFn: ({ pageParam }) =>
      getUserLogsPage(userId!, type, pageParam, {
        sort,
        genre,
        status,
        pageSize: 20,
      }),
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

export function useUserWatchingSeries(userId: string | undefined, limit = 10) {
  return useQuery({
    queryKey: ['watchingSeries', userId, limit],
    queryFn: () => getUserWatchingSeries(userId!, limit),
    enabled: Boolean(userId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useContinueWatching() {
  const { user } = useAuth();
  return useUserWatchingSeries(user?.id, 10);
}

function invalidateAllLogRelated(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string | undefined,
  type: TitleType,
  tmdbId: number
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['logs', userId] }),
    queryClient.invalidateQueries({
      queryKey: ['log', userId, type, tmdbId],
    }),
    queryClient.invalidateQueries({ queryKey: ['userLogs', userId] }),
    queryClient.invalidateQueries({ queryKey: ['userLogCounts', userId] }),
    queryClient.invalidateQueries({ queryKey: ['userHistoryGenres', userId] }),
    queryClient.invalidateQueries({ queryKey: ['userRatedLogs', userId] }),
    queryClient.invalidateQueries({ queryKey: ['watchingSeries', userId] }),
    queryClient.invalidateQueries({ queryKey: ['statsData', userId] }),
    queryClient.invalidateQueries({ queryKey: ['friendFeed', userId] }),
  ]);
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
      season_episodes: Record<string, number> | null;
      status: WatchStatus;
    }) => {
      if (!user) {
        throw new Error('You must be signed in to save a log.');
      }

      const titleRow = await ensureTitle(params.titleInput);
      const isSeries = params.titleInput.type === 'series';

      return upsertWatchLog({
        user_id: user.id,
        title_id: titleRow.id,
        rating: params.rating,
        review: params.review,
        watched_on: params.watched_on,
        episodes_watched: isSeries ? params.episodes_watched : null,
        season_episodes: isSeries ? params.season_episodes : null,
        status: isSeries ? params.status : 'completed',
      });
    },
    onSuccess: async (saved) => {
      await invalidateAllLogRelated(
        queryClient,
        user?.id,
        saved.title.type,
        saved.title.tmdb_id
      );
    },
  });
}

export function useIncrementEpisode() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      logId: string;
      tmdbId: number;
      nextEpisodes: number;
      nextSeasonEpisodes?: Record<string, number> | null;
    }) =>
      updateWatchLogProgress(params.logId, {
        episodes_watched: params.nextEpisodes,
        ...(params.nextSeasonEpisodes !== undefined
          ? { season_episodes: params.nextSeasonEpisodes }
          : {}),
      }),
    onMutate: async (variables) => {
      const cwKey = ['watchingSeries', user?.id, 10];
      const logKey = ['log', user?.id, 'series', variables.tmdbId];

      await Promise.all([
        queryClient.cancelQueries({ queryKey: cwKey }),
        queryClient.cancelQueries({ queryKey: logKey }),
      ]);

      const prevCw = queryClient.getQueryData<LogWithTitle[]>(cwKey);
      const prevLog = queryClient.getQueryData<LogWithTitle | null>(logKey);

      if (prevCw) {
        queryClient.setQueryData<LogWithTitle[]>(
          cwKey,
          prevCw.map((item) =>
            item.id === variables.logId
              ? {
                  ...item,
                  episodes_watched: variables.nextEpisodes,
                  ...(variables.nextSeasonEpisodes !== undefined
                    ? { season_episodes: variables.nextSeasonEpisodes }
                    : {}),
                }
              : item
          )
        );
      }

      if (prevLog && prevLog.id === variables.logId) {
        queryClient.setQueryData<LogWithTitle>(logKey, {
          ...prevLog,
          episodes_watched: variables.nextEpisodes,
          ...(variables.nextSeasonEpisodes !== undefined
            ? { season_episodes: variables.nextSeasonEpisodes }
            : {}),
        });
      }

      return { cwKey, logKey, prevCw, prevLog };
    },
    onError: (_err, _variables, context) => {
      if (!context) return;
      if (context.prevCw !== undefined) {
        queryClient.setQueryData(context.cwKey, context.prevCw);
      }
      if (context.prevLog !== undefined) {
        queryClient.setQueryData(context.logKey, context.prevLog);
      }
    },
    onSettled: async (_data, _err, variables) => {
      await invalidateAllLogRelated(
        queryClient,
        user?.id,
        'series',
        variables.tmdbId
      );
    },
  });
}

export function useMarkCompleted() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      logId: string;
      tmdbId: number;
      episodesWatched?: number;
    }) =>
      updateWatchLogProgress(params.logId, {
        status: 'completed',
        ...(params.episodesWatched !== undefined
          ? { episodes_watched: params.episodesWatched }
          : {}),
      }),
    onSuccess: async (saved) => {
      await invalidateAllLogRelated(
        queryClient,
        user?.id,
        'series',
        saved.title.tmdb_id
      );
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
      await invalidateAllLogRelated(
        queryClient,
        user?.id,
        variables.type,
        variables.tmdbId
      );
    },
  });
}
