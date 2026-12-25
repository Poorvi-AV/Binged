const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';

export type TmdbImageSize = 'w92' | 'w185' | 'w342' | 'w500' | 'w780';

export type TmdbErrorCode =
  | 'missing_token'
  | 'unauthorized'
  | 'rate_limited'
  | 'not_found'
  | 'network'
  | 'unknown';

export class TmdbError extends Error {
  readonly code: TmdbErrorCode;
  readonly status?: number;

  constructor(code: TmdbErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'TmdbError';
    this.code = code;
    this.status = status;
  }
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMovieSummary {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date: string;
  vote_average: number;
  original_language: string;
}

export interface TmdbSeriesSummary {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  first_air_date: string;
  vote_average: number;
  original_language: string;
}

export interface TmdbPagedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
}

export interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

export interface TmdbSeason {
  id: number;
  name: string;
  season_number: number;
  episode_count: number;
  air_date: string | null;
}

export interface TmdbMovieDetails extends TmdbMovieSummary {
  tagline: string;
  runtime: number | null;
  genres: TmdbGenre[];
  credits: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  videos: {
    results: TmdbVideo[];
  };
  recommendations: TmdbPagedResponse<TmdbMovieSummary>;
}

export interface TmdbSeriesDetails extends TmdbSeriesSummary {
  tagline: string;
  status: string;
  episode_run_time: number[];
  last_episode_to_air: {
    runtime: number | null;
  } | null;
  next_episode_to_air?: {
    air_date: string | null;
    episode_number?: number;
    season_number?: number;
  } | null;
  number_of_seasons: number;
  number_of_episodes: number;
  seasons: TmdbSeason[];
  genres: TmdbGenre[];
  credits: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  videos: {
    results: TmdbVideo[];
  };
  recommendations: TmdbPagedResponse<TmdbSeriesSummary>;
}

export function tmdbImage(path: string | null, size: TmdbImageSize): string | null {
  if (!path) {
    return null;
  }
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}

async function tmdbFetch<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
  const token = (import.meta.env.VITE_TMDB_TOKEN as string | undefined)?.trim();

  if (!token) {
    throw new TmdbError(
      'missing_token',
      'TMDB read access token is missing. Add VITE_TMDB_TOKEN to your .env file.'
    );
  }

  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
  } catch {
    throw new TmdbError(
      'network',
      'Could not reach TMDB. Check your connection and try again.'
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new TmdbError(
        'unauthorized',
        'TMDB rejected the API token (401). Check VITE_TMDB_TOKEN in your .env file.',
        401
      );
    }
    if (response.status === 429) {
      throw new TmdbError(
        'rate_limited',
        'TMDB rate limit reached (429). Wait a moment and try again.',
        429
      );
    }
    if (response.status === 404) {
      throw new TmdbError('not_found', 'Title not found on TMDB.', 404);
    }
    throw new TmdbError(
      'unknown',
      `TMDB request failed (${response.status}).`,
      response.status
    );
  }

  return (await response.json()) as T;
}

export function searchMovies(
  query: string,
  page = 1,
  year?: number | null
): Promise<TmdbPagedResponse<TmdbMovieSummary>> {
  return tmdbFetch<TmdbPagedResponse<TmdbMovieSummary>>('/search/movie', {
    query,
    page: String(page),
    include_adult: 'false',
    ...(typeof year === 'number' ? { year: String(year) } : {}),
  });
}

export function searchSeries(
  query: string,
  page = 1
): Promise<TmdbPagedResponse<TmdbSeriesSummary>> {
  return tmdbFetch<TmdbPagedResponse<TmdbSeriesSummary>>('/search/tv', {
    query,
    page: String(page),
    include_adult: 'false',
  });
}

export function getTrending(
  mediaType: 'movie'
): Promise<TmdbPagedResponse<TmdbMovieSummary>>;
export function getTrending(
  mediaType: 'tv'
): Promise<TmdbPagedResponse<TmdbSeriesSummary>>;
export function getTrending(
  mediaType: 'movie' | 'tv'
): Promise<TmdbPagedResponse<TmdbMovieSummary | TmdbSeriesSummary>> {
  return tmdbFetch<TmdbPagedResponse<TmdbMovieSummary | TmdbSeriesSummary>>(
    `/trending/${mediaType}/week`
  );
}

export function getMovieDetails(tmdbId: number): Promise<TmdbMovieDetails> {
  return tmdbFetch<TmdbMovieDetails>(`/movie/${tmdbId}`, {
    append_to_response: 'credits,videos,recommendations',
  });
}

export interface TmdbWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority?: number;
}

export interface TmdbRegionProviders {
  link?: string;
  flatrate?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
  ads?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
}

export interface TmdbWatchProvidersResponse {
  id: number;
  results: Record<string, TmdbRegionProviders>;
}

export interface TmdbWatchRegion {
  iso_3166_1: string;
  english_name: string;
  native_name: string;
}

export interface TmdbWatchRegionsResponse {
  results: TmdbWatchRegion[];
}

export function getWatchProviders(
  type: 'movie' | 'series',
  tmdbId: number
): Promise<TmdbWatchProvidersResponse> {
  const media = type === 'movie' ? 'movie' : 'tv';
  return tmdbFetch<TmdbWatchProvidersResponse>(`/${media}/${tmdbId}/watch/providers`);
}

export function getWatchRegions(): Promise<TmdbWatchRegionsResponse> {
  return tmdbFetch<TmdbWatchRegionsResponse>('/watch/providers/regions');
}

export function getSeriesDetails(tmdbId: number): Promise<TmdbSeriesDetails> {
  return tmdbFetch<TmdbSeriesDetails>(`/tv/${tmdbId}`, {
    append_to_response: 'credits,videos,recommendations',
  });
}
