import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  followUser,
  getFollowCounts,
  getFollowersPage,
  getFollowingPage,
  getFollowState,
  getFriendFeedPage,
  getPeopleToFollow,
  searchProfiles,
  unfollowUser,
} from './api';

export function useSearchPeople(query: string) {
  const { user } = useAuth();
  const trimmed = query.trim();

  return useInfiniteQuery({
    queryKey: ['searchPeople', user?.id, trimmed],
    queryFn: ({ pageParam }) =>
      searchProfiles({
        query: trimmed,
        currentUserId: user!.id,
        page: pageParam,
        pageSize: 20,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length : undefined,
    enabled: Boolean(user?.id && isSupabaseConfigured && trimmed.length >= 2),
    staleTime: 60_000,
  });
}

export function usePeopleToFollow(limit = 20) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['peopleToFollow', user?.id, limit],
    queryFn: () => getPeopleToFollow(user!.id, limit),
    enabled: Boolean(user?.id && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useFollowState(targetUserId: string | undefined) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['followState', user?.id, targetUserId],
    queryFn: () => getFollowState(user!.id, targetUserId!),
    enabled: Boolean(
      user?.id &&
        targetUserId &&
        user.id !== targetUserId &&
        isSupabaseConfigured
    ),
    staleTime: 60_000,
  });
}

export function useFollowCounts(userId: string | undefined) {
  return useQuery({
    queryKey: ['followCounts', userId],
    queryFn: () => getFollowCounts(userId!),
    enabled: Boolean(userId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useFollowersList(
  userId: string | undefined,
  enabled: boolean
) {
  return useInfiniteQuery({
    queryKey: ['followers', userId],
    queryFn: ({ pageParam }) => getFollowersPage(userId!, pageParam, 30),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length : undefined,
    enabled: Boolean(userId && enabled && isSupabaseConfigured),
    staleTime: 30_000,
  });
}

export function useFollowingList(
  userId: string | undefined,
  enabled: boolean
) {
  return useInfiniteQuery({
    queryKey: ['following', userId],
    queryFn: ({ pageParam }) => getFollowingPage(userId!, pageParam, 30),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length : undefined,
    enabled: Boolean(userId && enabled && isSupabaseConfigured),
    staleTime: 30_000,
  });
}

export function useFollow() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) => {
      if (!user) throw new Error('You must be signed in to follow users.');
      return followUser(user.id, targetUserId);
    },
    onMutate: async (targetUserId) => {
      const stateKey = ['followState', user?.id, targetUserId];
      const targetCountsKey = ['followCounts', targetUserId];
      const myCountsKey = ['followCounts', user?.id];

      await Promise.all([
        queryClient.cancelQueries({ queryKey: stateKey }),
        queryClient.cancelQueries({ queryKey: targetCountsKey }),
        queryClient.cancelQueries({ queryKey: myCountsKey }),
      ]);

      const prevState = queryClient.getQueryData<boolean>(stateKey);
      const prevTargetCounts = queryClient.getQueryData<{
        followers: number;
        following: number;
      }>(targetCountsKey);
      const prevMyCounts = queryClient.getQueryData<{
        followers: number;
        following: number;
      }>(myCountsKey);

      queryClient.setQueryData(stateKey, true);
      if (prevTargetCounts) {
        queryClient.setQueryData(targetCountsKey, {
          ...prevTargetCounts,
          followers: prevTargetCounts.followers + 1,
        });
      }
      if (prevMyCounts) {
        queryClient.setQueryData(myCountsKey, {
          ...prevMyCounts,
          following: prevMyCounts.following + 1,
        });
      }

      return {
        stateKey,
        targetCountsKey,
        myCountsKey,
        prevState,
        prevTargetCounts,
        prevMyCounts,
      };
    },
    onError: (_err, _targetUserId, context) => {
      if (!context) return;
      queryClient.setQueryData(context.stateKey, context.prevState);
      if (context.prevTargetCounts) {
        queryClient.setQueryData(
          context.targetCountsKey,
          context.prevTargetCounts
        );
      }
      if (context.prevMyCounts) {
        queryClient.setQueryData(context.myCountsKey, context.prevMyCounts);
      }
    },
    onSettled: async (_data, _err, targetUserId) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['followState', user?.id, targetUserId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['followCounts', targetUserId],
        }),
        queryClient.invalidateQueries({ queryKey: ['followCounts', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['friendFeed', user?.id] }),
        queryClient.invalidateQueries({
          queryKey: ['peopleToFollow', user?.id],
        }),
        queryClient.invalidateQueries({ queryKey: ['followers', targetUserId] }),
        queryClient.invalidateQueries({ queryKey: ['following', user?.id] }),
      ]);
    },
  });
}

export function useUnfollow() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) => {
      if (!user) throw new Error('You must be signed in to unfollow users.');
      return unfollowUser(user.id, targetUserId);
    },
    onMutate: async (targetUserId) => {
      const stateKey = ['followState', user?.id, targetUserId];
      const targetCountsKey = ['followCounts', targetUserId];
      const myCountsKey = ['followCounts', user?.id];

      await Promise.all([
        queryClient.cancelQueries({ queryKey: stateKey }),
        queryClient.cancelQueries({ queryKey: targetCountsKey }),
        queryClient.cancelQueries({ queryKey: myCountsKey }),
      ]);

      const prevState = queryClient.getQueryData<boolean>(stateKey);
      const prevTargetCounts = queryClient.getQueryData<{
        followers: number;
        following: number;
      }>(targetCountsKey);
      const prevMyCounts = queryClient.getQueryData<{
        followers: number;
        following: number;
      }>(myCountsKey);

      queryClient.setQueryData(stateKey, false);
      if (prevTargetCounts) {
        queryClient.setQueryData(targetCountsKey, {
          ...prevTargetCounts,
          followers: Math.max(0, prevTargetCounts.followers - 1),
        });
      }
      if (prevMyCounts) {
        queryClient.setQueryData(myCountsKey, {
          ...prevMyCounts,
          following: Math.max(0, prevMyCounts.following - 1),
        });
      }

      return {
        stateKey,
        targetCountsKey,
        myCountsKey,
        prevState,
        prevTargetCounts,
        prevMyCounts,
      };
    },
    onError: (_err, _targetUserId, context) => {
      if (!context) return;
      queryClient.setQueryData(context.stateKey, context.prevState);
      if (context.prevTargetCounts) {
        queryClient.setQueryData(
          context.targetCountsKey,
          context.prevTargetCounts
        );
      }
      if (context.prevMyCounts) {
        queryClient.setQueryData(context.myCountsKey, context.prevMyCounts);
      }
    },
    onSettled: async (_data, _err, targetUserId) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['followState', user?.id, targetUserId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['followCounts', targetUserId],
        }),
        queryClient.invalidateQueries({ queryKey: ['followCounts', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['friendFeed', user?.id] }),
        queryClient.invalidateQueries({
          queryKey: ['peopleToFollow', user?.id],
        }),
        queryClient.invalidateQueries({ queryKey: ['followers', targetUserId] }),
        queryClient.invalidateQueries({ queryKey: ['following', user?.id] }),
      ]);
    },
  });
}

export function useFriendFeed() {
  const { user } = useAuth();

  return useInfiniteQuery({
    queryKey: ['friendFeed', user?.id],
    queryFn: ({ pageParam }) =>
      getFriendFeedPage({
        limit: 20,
        before: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
    enabled: Boolean(user?.id && isSupabaseConfigured),
    staleTime: 60_000,
  });
}
