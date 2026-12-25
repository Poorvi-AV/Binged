import type { Profile, Title, WatchStatus } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

export function escapeIlikePattern(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export async function searchProfiles(params: {
  query: string;
  currentUserId: string;
  page: number;
  pageSize?: number;
}): Promise<{ items: Profile[]; hasMore: boolean }> {
  const pageSize = params.pageSize ?? 20;
  const escaped = escapeIlikePattern(params.query.trim());
  const from = params.page * pageSize;
  const to = from + pageSize; // fetch 1 extra to detect hasMore

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .neq('id', params.currentUserId)
    .or(`username.ilike.%${escaped}%,display_name.ilike.%${escaped}%`)
    .order('username', { ascending: true })
    .range(from, to);

  if (error) {
    throw error;
  }

  const rows = data ?? [];
  const hasMore = rows.length > pageSize;
  return {
    items: hasMore ? rows.slice(0, pageSize) : rows,
    hasMore,
  };
}

export async function getPeopleToFollow(
  currentUserId: string,
  limit = 20
): Promise<Profile[]> {
  const { data: followRows, error: followsError } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', currentUserId);

  if (followsError) {
    throw followsError;
  }

  const excludedIds = [
    currentUserId,
    ...(followRows ?? []).map((row) => row.following_id),
  ];

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .not('id', 'in', `(${excludedIds.join(',')})`)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function getFollowState(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const { count, error } = await supabase
    .from('follows')
    .select('*', { count: 'exact', head: true })
    .eq('follower_id', followerId)
    .eq('following_id', followingId);

  if (error) {
    throw error;
  }

  return (count ?? 0) > 0;
}

export async function followUser(
  followerId: string,
  followingId: string
): Promise<void> {
  const { error } = await supabase.from('follows').insert({
    follower_id: followerId,
    following_id: followingId,
  });

  if (error) {
    throw error;
  }
}

export async function unfollowUser(
  followerId: string,
  followingId: string
): Promise<void> {
  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);

  if (error) {
    throw error;
  }
}

export async function getFollowCounts(
  userId: string
): Promise<{ followers: number; following: number }> {
  const [followersRes, followingRes] = await Promise.all([
    supabase
      .from('follows')
      .select('*', { count: 'exact', head: true })
      .eq('following_id', userId),
    supabase
      .from('follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', userId),
  ]);

  if (followersRes.error) {
    throw followersRes.error;
  }
  if (followingRes.error) {
    throw followingRes.error;
  }

  return {
    followers: followersRes.count ?? 0,
    following: followingRes.count ?? 0,
  };
}

export async function getFollowersPage(
  userId: string,
  page: number,
  pageSize = 30
): Promise<{ items: Profile[]; hasMore: boolean }> {
  const from = page * pageSize;
  const to = from + pageSize;

  const { data, error } = await supabase
    .from('follows')
    .select('follower:profiles!follows_follower_id_fkey(*)')
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as unknown as { follower: Profile | null }[];
  const profiles = rows
    .map((r) => r.follower)
    .filter((p): p is Profile => p !== null);

  const hasMore = profiles.length > pageSize;
  return {
    items: hasMore ? profiles.slice(0, pageSize) : profiles,
    hasMore,
  };
}

export async function getFollowingPage(
  userId: string,
  page: number,
  pageSize = 30
): Promise<{ items: Profile[]; hasMore: boolean }> {
  const from = page * pageSize;
  const to = from + pageSize;

  const { data, error } = await supabase
    .from('follows')
    .select('following:profiles!follows_following_id_fkey(*)')
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as unknown as { following: Profile | null }[];
  const profiles = rows
    .map((r) => r.following)
    .filter((p): p is Profile => p !== null);

  const hasMore = profiles.length > pageSize;
  return {
    items: hasMore ? profiles.slice(0, pageSize) : profiles,
    hasMore,
  };
}

export interface FriendFeedItem {
  log_id: string;
  user_id: string;
  username: string;
  avatar_url: string | null;
  title_id: number;
  rating: number | null;
  review: string | null;
  status: WatchStatus;
  episodes_watched: number | null;
  created_at: string;
  title: Title | null;
}

export async function getFriendFeedPage(params: {
  limit?: number;
  before?: string;
}): Promise<{ items: FriendFeedItem[]; nextBefore: string | undefined }> {
  const limit = params.limit ?? 20;

  const { data, error } = await supabase.rpc('get_friend_feed', {
    p_limit: limit,
    ...(params.before ? { p_before: params.before } : {}),
  });

  if (error) {
    throw error;
  }

  const rows = data ?? [];
  if (rows.length === 0) {
    return { items: [], nextBefore: undefined };
  }

  const titleIds = Array.from(new Set(rows.map((r) => r.title_id)));
  const { data: titleRows, error: titlesError } = await supabase
    .from('titles')
    .select('*')
    .in('id', titleIds);

  if (titlesError) {
    throw titlesError;
  }

  const titleById = new Map<number, Title>();
  for (const t of titleRows ?? []) {
    titleById.set(t.id, t);
  }

  const items: FriendFeedItem[] = rows.map((row) => ({
    ...row,
    title: titleById.get(row.title_id) ?? null,
  }));

  const nextBefore =
    rows.length === limit ? rows[rows.length - 1].created_at : undefined;

  return { items, nextBefore };
}
