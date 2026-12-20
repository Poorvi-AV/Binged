import { describe, expect, it } from 'vitest';
import {
  mapMovieDetailsToTitle,
  mapSeriesDetailsToTitle,
  normalizeGenres,
  parseReleaseYear,
  resolveSeriesRuntime,
} from './titleMapper';
import type { TmdbMovieDetails, TmdbSeriesDetails } from './tmdb';

describe('normalizeGenres', () => {
  it('splits combined TV genres and removes duplicates', () => {
    const result = normalizeGenres([
      { id: 10765, name: 'Sci-Fi & Fantasy' },
      { id: 10759, name: 'Action & Adventure' },
      { id: 10768, name: 'War & Politics' },
      { id: 14, name: 'Fantasy' },
      { id: 18, name: 'Drama' },
    ]);

    expect(result).toEqual([
      'Science Fiction',
      'Fantasy',
      'Action',
      'Adventure',
      'War',
      'Drama',
    ]);
  });

  it('keeps standard movie genres intact', () => {
    expect(
      normalizeGenres([
        { id: 878, name: 'Science Fiction' },
        { id: 53, name: 'Thriller' },
      ])
    ).toEqual(['Science Fiction', 'Thriller']);
  });
});

describe('resolveSeriesRuntime', () => {
  it('prefers episode_run_time[0] when available', () => {
    expect(
      resolveSeriesRuntime({
        episode_run_time: [48, 52],
        last_episode_to_air: { runtime: 60 },
      })
    ).toBe(48);
  });

  it('falls back to last_episode_to_air.runtime when episode_run_time is empty', () => {
    expect(
      resolveSeriesRuntime({
        episode_run_time: [],
        last_episode_to_air: { runtime: 55 },
      })
    ).toBe(55);
  });

  it('returns null when neither runtime is available', () => {
    expect(
      resolveSeriesRuntime({
        episode_run_time: [],
        last_episode_to_air: null,
      })
    ).toBeNull();

    expect(
      resolveSeriesRuntime({
        episode_run_time: [0],
        last_episode_to_air: { runtime: null },
      })
    ).toBeNull();
  });
});

describe('parseReleaseYear', () => {
  it('extracts year from ISO date strings', () => {
    expect(parseReleaseYear('2024-03-01')).toBe(2024);
    expect(parseReleaseYear('')).toBeNull();
    expect(parseReleaseYear(null)).toBeNull();
  });
});

describe('mapMovieDetailsToTitle & mapSeriesDetailsToTitle', () => {
  it('maps movie details to titles insert shape', () => {
    const movie: TmdbMovieDetails = {
      id: 693134,
      title: 'Dune: Part Two',
      poster_path: '/poster.jpg',
      backdrop_path: '/backdrop.jpg',
      overview: 'Follow the mythic journey.',
      release_date: '2024-02-27',
      vote_average: 8.3,
      original_language: 'en',
      tagline: 'Long live the fighters.',
      runtime: 166,
      genres: [
        { id: 878, name: 'Science Fiction' },
        { id: 12, name: 'Adventure' },
      ],
      credits: { cast: [], crew: [] },
      videos: { results: [] },
      recommendations: { page: 1, results: [], total_pages: 1, total_results: 0 },
    };

    expect(mapMovieDetailsToTitle(movie)).toEqual({
      tmdb_id: 693134,
      type: 'movie',
      name: 'Dune: Part Two',
      poster_path: '/poster.jpg',
      backdrop_path: '/backdrop.jpg',
      overview: 'Follow the mythic journey.',
      release_year: 2024,
      runtime_minutes: 166,
      episode_count: null,
      genres: ['Science Fiction', 'Adventure'],
      original_language: 'en',
    });
  });

  it('maps series details with split genres and runtime fallback', () => {
    const series: TmdbSeriesDetails = {
      id: 1396,
      name: 'Severance',
      poster_path: '/sev.jpg',
      backdrop_path: null,
      overview: 'Work-life balance.',
      first_air_date: '2022-02-18',
      vote_average: 8.4,
      original_language: 'en',
      tagline: '',
      status: 'Returning Series',
      episode_run_time: [],
      last_episode_to_air: { runtime: 50 },
      number_of_seasons: 2,
      number_of_episodes: 19,
      seasons: [],
      genres: [{ id: 10765, name: 'Sci-Fi & Fantasy' }],
      credits: { cast: [], crew: [] },
      videos: { results: [] },
      recommendations: { page: 1, results: [], total_pages: 1, total_results: 0 },
    };

    expect(mapSeriesDetailsToTitle(series)).toEqual({
      tmdb_id: 1396,
      type: 'series',
      name: 'Severance',
      poster_path: '/sev.jpg',
      backdrop_path: null,
      overview: 'Work-life balance.',
      release_year: 2022,
      runtime_minutes: 50,
      episode_count: 19,
      genres: ['Science Fiction', 'Fantasy'],
      original_language: 'en',
    });
  });
});
