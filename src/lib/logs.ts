import type { Profile, Title, TitleType, WatchLog } from './database.types';
import { supabase } from './supabase';

export interface LogWithTitle extends WatchLog {
  title: Title;
}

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
  pageSize = 20
): Promise<{ items: LogWithTitle[]; hasMore: boolean }> {
  const from = page * pageSize;
  const to = from + pageSize; // fetch one extra to detect hasMore

  const { data, error } = await supabase
    .from('watch_logs')
    .select('*, title:titles!inner(*)')
    .eq('user_id', userId)
    .eq('title.type', type)
    .order('watched_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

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

export async function upsertWatchLog(payload: {
  user_id: string;
  title_id: number;
  rating: number | null;
  review: string | null;
  watched_on: string;
  episodes_watched: number | null;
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

export async function deleteWatchLog(logId: string): Promise<void> {
  const { error } = await supabase.from('watch_logs').delete().eq('id', logId);
  if (error) {
    throw error;
  }
}
