import type {
  Profile,
  Title,
  TitleType,
  WatchLog,
  WatchStatus,
} from './database.types';
import { supabase } from './supabase';

export interface LogWithTitle extends WatchLog {
  title: Title;
}

export type WatchedSort = 'recent' | 'rating' | 'title';

export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

export async function getUserLogCounts(
  userId: string
): Promise<{ moviesLogged: number; seriesLogged: number }> {
  const { data, error } = await supabase
    .from('user_stats')
    .select('movies_logged, series_logged')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return {
    moviesLogged: data?.movies_logged ?? 0,
    seriesLogged: data?.series_logged ?? 0,
  };
}

export async function getMyLog(
  userId: string,
  type: TitleType,
  tmdbId: number
): Promise<LogWithTitle | null> {
  const { data, error } = await supabase
    .from('watch_logs')
    .select('*, title:titles!inner(*)')
    .eq('user_id', userId)
    .eq('title.type', type)
    .eq('title.tmdb_id', tmdbId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as LogWithTitle | null;
}

export async function getMyLogs(userId: string): Promise<LogWithTitle[]> {
  const { data, error } = await supabase
    .from('watch_logs')
    .select('*, title:titles!inner(*)')
    .eq('user_id', userId)
    .order('watched_on', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as LogWithTitle[];
}

export async function getUserLogsPage(
  userId: string,
  type: TitleType,
  page: number,
  options?: {
    sort?: WatchedSort;
    genre?: string | null;
    status?: 'all' | WatchStatus;
    pageSize?: number;
  }
): Promise<{ items: LogWithTitle[]; hasMore: boolean }> {
  const pageSize = options?.pageSize ?? 20;
  const sort = options?.sort ?? 'recent';
  const genre = options?.genre ?? null;
  const status = options?.status ?? 'all';
  const from = page * pageSize;
  const to = from + pageSize; // fetch one extra to detect hasMore

  let query = supabase
    .from('watch_logs')
    .select('*, title:titles!inner(*)')
    .eq('user_id', userId)
    .eq('title.type', type);

  if (genre && genre !== 'All') {
    query = query.contains('title.genres', [genre]);
  }

  if (type === 'series' && status !== 'all') {
    query = query.eq('status', status);
  }

  if (sort === 'rating') {
    query = query
      .order('rating', { ascending: false, nullsFirst: false })
      .order('watched_on', { ascending: false });
  } else if (sort === 'title') {
    query = query.order('name', { referencedTable: 'titles', ascending: true });
  } else {
    query = query
      .order('watched_on', { ascending: false })
      .order('created_at', { ascending: false });
  }

  const { data, error } = await query.range(from, to);

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as LogWithTitle[];
  const hasMore = rows.length > pageSize;
  return {
    items: hasMore ? rows.slice(0, pageSize) : rows,
    hasMore,
  };
}

export async function getUserHistoryGenres(
  userId: string,
  type: TitleType
): Promise<string[]> {
  const { data, error } = await supabase
    .from('watch_logs')
    .select('title:titles!inner(genres)')
    .eq('user_id', userId)
    .eq('title.type', type)
    .limit(2000);

  if (error) {
    throw error;
  }

  const genreSet = new Set<string>();
  const rows = (data ?? []) as unknown as { title: { genres: string[] } }[];
  for (const row of rows) {
    for (const g of row.title.genres) {
      const trimmed = g.trim();
      if (trimmed) genreSet.add(trimmed);
    }
  }

  return Array.from(genreSet).sort((a, b) => a.localeCompare(b));
}

export async function getUserRatedLogs(
  userId: string,
  type: TitleType
): Promise<LogWithTitle[]> {
  const { data, error } = await supabase
    .from('watch_logs')
    .select('*, title:titles!inner(*)')
    .eq('user_id', userId)
    .eq('title.type', type)
    .not('rating', 'is', null)
    .limit(2000);

  if (error) {
    throw error;
  }

  return (data ?? []) as LogWithTitle[];
}

export async function getUserWatchingSeries(
  userId: string,
  limit = 10
): Promise<LogWithTitle[]> {
  const { data, error } = await supabase
    .from('watch_logs')
    .select('*, title:titles!inner(*)')
    .eq('user_id', userId)
    .eq('title.type', 'series')
    .eq('status', 'watching')
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return (data ?? []) as LogWithTitle[];
}

export async function upsertWatchLog(payload: {
  user_id: string;
  title_id: number;
  rating: number | null;
  review: string | null;
  watched_on: string;
  episodes_watched: number | null;
  season_episodes: Record<string, number> | null;
  status: WatchStatus;
}): Promise<LogWithTitle> {
  const { data, error } = await supabase
    .from('watch_logs')
    .upsert(payload, { onConflict: 'user_id,title_id' })
    .select('*, title:titles!inner(*)')
    .single();

  if (error) {
    throw error;
  }

  return data as LogWithTitle;
}

export async function updateWatchLogProgress(
  logId: string,
  updates: {
    episodes_watched?: number;
    season_episodes?: Record<string, number> | null;
    status?: WatchStatus;
  }
): Promise<LogWithTitle> {
  const { data, error } = await supabase
    .from('watch_logs')
    .update(updates)
    .eq('id', logId)
    .select('*, title:titles!inner(*)')
    .single();

  if (error) {
    throw error;
  }

  return data as LogWithTitle;
}

export async function deleteWatchLog(logId: string): Promise<void> {
  const { error } = await supabase.from('watch_logs').delete().eq('id', logId);
  if (error) {
    throw error;
  }
}
