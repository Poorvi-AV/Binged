import {
  pickBestTmdbMovieMatch,
  type LetterboxdMergeResult,
} from '../../lib/letterboxdImport';
import { supabase } from '../../lib/supabase';
import { mapMovieDetailsToTitle, type TitleInsert } from '../../lib/titleMapper';
import {
  getMovieDetails,
  searchMovies,
  TmdbError,
  type TmdbMovieDetails,
} from '../../lib/tmdb';

export interface ImportOptions {
  includeReviews: boolean;
  importWatchlist: boolean;
  overwriteExisting: boolean;
}

export interface ImportProgress {
  phase: 'matching' | 'saving_titles' | 'saving_logs' | 'saving_watchlist';
  completed: number;
  total: number;
  message: string;
}

export interface ImportReport {
  importedLogs: number;
  skippedExisting: number;
  importedWatchlist: number;
  unmatched: { name: string; year: number | null }[];
  errors: string[];
  cancelled: boolean;
  watchlistId: string | null;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function with429Retry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof TmdbError && err.code === 'rate_limited') {
      await sleep(1500);
      return await fn();
    }
    throw err;
  }
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  signal: AbortSignal,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let index = 0;

  const next = async () => {
    while (index < items.length) {
      if (signal.aborted) return;
      const current = items[index];
      index += 1;
      await worker(current);
    }
  };

  const workers = Array.from(
    { length: Math.min(limit, Math.max(1, items.length)) },
    () => next()
  );
  await Promise.all(workers);
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function bulkEnsureMovieTitles(
  inserts: TitleInsert[],
  errors: string[]
): Promise<Map<number, number>> {
  const tmdbToLocalId = new Map<number, number>();
  if (inserts.length === 0) return tmdbToLocalId;

  const uniqueInsertsMap = new Map<number, TitleInsert>();
  for (const ins of inserts) {
    if (!uniqueInsertsMap.has(ins.tmdb_id)) {
      uniqueInsertsMap.set(ins.tmdb_id, ins);
    }
  }
  const uniqueInserts = Array.from(uniqueInsertsMap.values());
  const allTmdbIds = uniqueInserts.map((i) => i.tmdb_id);

  // 1. Select existing rows first
  for (const idChunk of chunkArray(allTmdbIds, 200)) {
    const { data, error } = await supabase
      .from('titles')
      .select('id, tmdb_id')
      .eq('type', 'movie')
      .in('tmdb_id', idChunk);

    if (error) {
      errors.push(`Failed checking existing titles: ${error.message}`);
    } else {
      for (const row of data ?? []) {
        tmdbToLocalId.set(row.tmdb_id, row.id);
      }
    }
  }

  // 2. Insert only missing ones in chunks of 100 with ignoreDuplicates
  const missing = uniqueInserts.filter((ins) => !tmdbToLocalId.has(ins.tmdb_id));
  for (const chunk of chunkArray(missing, 100)) {
    const { error } = await supabase.from('titles').upsert(chunk, {
      onConflict: 'tmdb_id,type',
      ignoreDuplicates: true,
    });
    if (error) {
      errors.push(`Failed caching titles chunk: ${error.message}`);
    }
  }

  // 3. Select ids again for all newly inserted tmdb_ids
  const stillMissingIds = allTmdbIds.filter((id) => !tmdbToLocalId.has(id));
  for (const idChunk of chunkArray(stillMissingIds, 200)) {
    const { data, error } = await supabase
      .from('titles')
      .select('id, tmdb_id')
      .eq('type', 'movie')
      .in('tmdb_id', idChunk);

    if (error) {
      errors.push(`Failed reading cached title IDs: ${error.message}`);
    } else {
      for (const row of data ?? []) {
        tmdbToLocalId.set(row.tmdb_id, row.id);
      }
    }
  }

  return tmdbToLocalId;
}

export async function runLetterboxdImport(params: {
  userId: string;
  merged: LetterboxdMergeResult;
  options: ImportOptions;
  signal: AbortSignal;
  onProgress: (progress: ImportProgress) => void;
}): Promise<ImportReport> {
  const { userId, merged, options, signal, onProgress } = params;
  const errors: string[] = [];
  const unmatchedMap = new Map<string, { name: string; year: number | null }>();

  // Combine unique (name, year) items to match against TMDB
  const uniqueToMatch = new Map<
    string,
    { key: string; name: string; year: number | null }
  >();
  for (const f of merged.films) {
    uniqueToMatch.set(f.key, { key: f.key, name: f.name, year: f.year });
  }
  if (options.importWatchlist) {
    for (const w of merged.watchlist) {
      if (!uniqueToMatch.has(w.key)) {
        uniqueToMatch.set(w.key, { key: w.key, name: w.name, year: w.year });
      }
    }
  }

  const matchList = Array.from(uniqueToMatch.values());
  const matchedDetailsByKey = new Map<string, TmdbMovieDetails>();
  let completedMatches = 0;

  onProgress({
    phase: 'matching',
    completed: 0,
    total: matchList.length,
    message: 'Matching films on TMDB...',
  });

  await runWithConcurrency(matchList, 6, signal, async (item) => {
    try {
      const searchRes = await with429Retry(() =>
        searchMovies(item.name, 1, item.year)
      );
      const best = pickBestTmdbMovieMatch(
        { name: item.name, year: item.year },
        searchRes.results
      );

      if (!best) {
        unmatchedMap.set(item.key, { name: item.name, year: item.year });
      } else {
        const details = await with429Retry(() => getMovieDetails(best.id));
        matchedDetailsByKey.set(item.key, details);
      }
    } catch (err) {
      if (err instanceof TmdbError && err.code === 'missing_token') {
        throw err;
      }
      if (err instanceof TmdbError && err.code === 'unauthorized') {
        throw err;
      }
      unmatchedMap.set(item.key, { name: item.name, year: item.year });
    } finally {
      completedMatches += 1;
      onProgress({
        phase: 'matching',
        completed: completedMatches,
        total: matchList.length,
        message: `Matching films on TMDB (${completedMatches}/${matchList.length})...`,
      });
    }
  });

  const cancelled = signal.aborted;

  // Save matched titles in bulk
  const titleInserts = Array.from(matchedDetailsByKey.values()).map(
    mapMovieDetailsToTitle
  );

  onProgress({
    phase: 'saving_titles',
    completed: 0,
    total: titleInserts.length,
    message: 'Caching matched films...',
  });

  const tmdbToLocalId = await bulkEnsureMovieTitles(titleInserts, errors);

  // Load existing movie logs if overwrite is off
  const existingTitleIds = new Set<number>();
  if (!options.overwriteExisting) {
    const { data, error } = await supabase
      .from('watch_logs')
      .select('title_id, titles!inner(type)')
      .eq('user_id', userId)
      .eq('titles.type', 'movie')
      .limit(2000);

    if (error) {
      errors.push(`Could not check existing logs: ${error.message}`);
    } else {
      for (const row of data ?? []) {
        existingTitleIds.add(row.title_id);
      }
    }
  }

  let importedLogs = 0;
  let skippedExisting = 0;

  const logsToUpsert: {
    user_id: string;
    title_id: number;
    rating: number | null;
    review: string | null;
    watched_on: string;
    episodes_watched: null;
    season_episodes: null;
    status: 'completed';
  }[] = [];

  for (const film of merged.films) {
    const details = matchedDetailsByKey.get(film.key);
    if (!details) continue;
    const localTitleId = tmdbToLocalId.get(details.id);
    if (!localTitleId) continue;

    if (!options.overwriteExisting && existingTitleIds.has(localTitleId)) {
      skippedExisting += 1;
      continue;
    }

    logsToUpsert.push({
      user_id: userId,
      title_id: localTitleId,
      rating: film.rating,
      review: options.includeReviews ? film.review : null,
      watched_on: film.watchedOn,
      episodes_watched: null,
      season_episodes: null,
      status: 'completed',
    });
  }

  const logChunks = chunkArray(logsToUpsert, 50);
  for (let i = 0; i < logChunks.length; i += 1) {
    if (signal.aborted) break;
    onProgress({
      phase: 'saving_logs',
      completed: i,
      total: logChunks.length,
      message: `Saving watch logs (${i + 1}/${logChunks.length})...`,
    });

    const chunk = logChunks[i];
    const { error } = await supabase
      .from('watch_logs')
      .upsert(chunk, { onConflict: 'user_id,title_id' });

    if (error) {
      errors.push(`Log batch ${i + 1} failed: ${error.message}`);
    } else {
      importedLogs += chunk.length;
    }
  }

  // Watchlist -> "Letterboxd watchlist"
  let importedWatchlist = 0;
  let watchlistId: string | null = null;

  if (options.importWatchlist && merged.watchlist.length > 0 && !signal.aborted) {
    onProgress({
      phase: 'saving_watchlist',
      completed: 0,
      total: 1,
      message: 'Saving Letterboxd watchlist...',
    });

    const watchlistName = 'Letterboxd watchlist';
    const { data: existingCol, error: findErr } = await supabase
      .from('collections')
      .select('id')
      .eq('user_id', userId)
      .eq('type', 'movie')
      .eq('name', watchlistName)
      .maybeSingle();

    if (findErr) {
      errors.push(`Could not look up watchlist: ${findErr.message}`);
    } else if (existingCol) {
      watchlistId = existingCol.id;
    } else {
      const { data: createdCol, error: createErr } = await supabase
        .from('collections')
        .insert({
          user_id: userId,
          name: watchlistName,
          type: 'movie',
          kind: 'custom',
        })
        .select('id')
        .single();

      if (createErr) {
        errors.push(`Could not create watchlist: ${createErr.message}`);
      } else {
        watchlistId = createdCol.id;
      }
    }

    if (watchlistId) {
      const itemsToAdd: { collection_id: string; title_id: number }[] = [];
      for (const item of merged.watchlist) {
        const details = matchedDetailsByKey.get(item.key);
        if (!details) continue;
        const localId = tmdbToLocalId.get(details.id);
        if (!localId) continue;
        itemsToAdd.push({
          collection_id: watchlistId,
          title_id: localId,
        });
      }

      for (const chunk of chunkArray(itemsToAdd, 100)) {
        const { error } = await supabase
          .from('collection_items')
          .upsert(chunk, {
            onConflict: 'collection_id,title_id',
            ignoreDuplicates: true,
          });
        if (error) {
          errors.push(`Watchlist items batch failed: ${error.message}`);
        } else {
          importedWatchlist += chunk.length;
        }
      }
    }
  }

  return {
    importedLogs,
    skippedExisting,
    importedWatchlist,
    unmatched: Array.from(unmatchedMap.values()),
    errors,
    cancelled,
    watchlistId,
  };
}
