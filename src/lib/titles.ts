import type { Title } from './database.types';
import { supabase } from './supabase';
import type { TitleInsert } from './titleMapper';

export async function ensureTitle(titleInput: TitleInsert): Promise<Title> {
  const { data: existing, error: selectError } = await supabase
    .from('titles')
    .select('*')
    .eq('tmdb_id', titleInput.tmdb_id)
    .eq('type', titleInput.type)
    .maybeSingle();

  if (selectError) {
    throw selectError;
  }

  if (existing) {
    return existing;
  }

  const { data: inserted, error: insertError } = await supabase
    .from('titles')
    .insert(titleInput)
    .select('*')
    .single();

  if (!insertError && inserted) {
    return inserted;
  }

  // Unique violation (23505) means another user cached this title concurrently
  if (insertError?.code === '23505') {
    const { data: retried, error: retryError } = await supabase
      .from('titles')
      .select('*')
      .eq('tmdb_id', titleInput.tmdb_id)
      .eq('type', titleInput.type)
      .single();

    if (retryError) {
      throw retryError;
    }

    return retried;
  }

  throw insertError ?? new Error('Failed to cache title.');
}
