import type { Database } from './database.types';
import type { TmdbGenre, TmdbMovieDetails, TmdbSeriesDetails } from './tmdb';

export type TitleInsert = Database['public']['Tables']['titles']['Insert'];

const COMBINED_TV_GENRES: Record<string, string[]> = {
  'Sci-Fi & Fantasy': ['Science Fiction', 'Fantasy'],
  'Action & Adventure': ['Action', 'Adventure'],
  'War & Politics': ['War'],
};

export function normalizeGenres(genres: TmdbGenre[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const genre of genres) {
    const mapped = COMBINED_TV_GENRES[genre.name] ?? [genre.name];
    for (const name of mapped) {
      const trimmed = name.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
    }
  }

  return result;
}

export function parseReleaseYear(dateStr: string | null | undefined): number | null {
  if (!dateStr || dateStr.length < 4) {
    return null;
  }
  const year = Number.parseInt(dateStr.slice(0, 4), 10);
  return Number.isFinite(year) ? year : null;
}

export function resolveSeriesRuntime(details: {
  episode_run_time: number[];
  last_episode_to_air: { runtime: number | null } | null;
}): number | null {
  const firstRunTime = details.episode_run_time[0];
  if (typeof firstRunTime === 'number' && firstRunTime > 0) {
    return firstRunTime;
  }

  const lastEpRuntime = details.last_episode_to_air?.runtime;
  if (typeof lastEpRuntime === 'number' && lastEpRuntime > 0) {
    return lastEpRuntime;
  }

  return null;
}

export function mapMovieDetailsToTitle(details: TmdbMovieDetails): TitleInsert {
  return {
    tmdb_id: details.id,
    type: 'movie',
    name: details.title,
    poster_path: details.poster_path,
    backdrop_path: details.backdrop_path,
    overview: details.overview || null,
    release_year: parseReleaseYear(details.release_date),
    runtime_minutes:
      typeof details.runtime === 'number' && details.runtime > 0 ? details.runtime : null,
    episode_count: null,
    genres: normalizeGenres(details.genres),
    original_language: details.original_language || null,
  };
}

export function mapSeriesDetailsToTitle(details: TmdbSeriesDetails): TitleInsert {
  return {
    tmdb_id: details.id,
    type: 'series',
    name: details.name,
    poster_path: details.poster_path,
    backdrop_path: details.backdrop_path,
    overview: details.overview || null,
    release_year: parseReleaseYear(details.first_air_date),
    runtime_minutes: resolveSeriesRuntime(details),
    episode_count:
      typeof details.number_of_episodes === 'number' ? details.number_of_episodes : null,
    genres: normalizeGenres(details.genres),
    original_language: details.original_language || null,
  };
}
