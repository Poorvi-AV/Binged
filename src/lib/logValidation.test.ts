import { describe, expect, it } from 'vitest';
import { getLocalTodayString, validateLogInput } from './logValidation';

describe('getLocalTodayString', () => {
  it('formats local year, month, and day as YYYY-MM-DD', () => {
    const localDate = new Date(2026, 0, 5, 0, 30, 0);
    expect(getLocalTodayString(localDate)).toBe('2026-01-05');
  });
});

describe('validateLogInput', () => {
  it('accepts a valid movie log', () => {
    const result = validateLogInput(
      {
        rating: 4.5,
        watchedOn: '2026-12-20',
        review: 'Great cinematography.',
        episodesWatched: null,
      },
      { type: 'movie', episodeCount: null, today: '2026-12-20' }
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('rejects a future watched date', () => {
    const result = validateLogInput(
      {
        rating: null,
        watchedOn: '2026-12-21',
        review: '',
        episodesWatched: null,
      },
      { type: 'movie', episodeCount: null, today: '2026-12-20' }
    );
    expect(result.valid).toBe(false);
    expect(result.errors.watchedOn).toBe('Watched date cannot be in the future.');
  });

  it('rejects invalid rating steps', () => {
    const result = validateLogInput(
      {
        rating: 3.3,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: null,
      },
      { type: 'movie', episodeCount: null, today: '2026-12-20' }
    );
    expect(result.valid).toBe(false);
    expect(result.errors.rating).toBeDefined();
  });

  it('rejects reviews over 500 characters', () => {
    const result = validateLogInput(
      {
        rating: 4,
        watchedOn: '2026-12-20',
        review: 'a'.repeat(501),
        episodesWatched: null,
      },
      { type: 'movie', episodeCount: null, today: '2026-12-20' }
    );
    expect(result.valid).toBe(false);
    expect(result.errors.review).toBeDefined();
  });

  it('validates series episode range against episodeCount', () => {
    const tooHigh = validateLogInput(
      {
        rating: 4,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: 11,
      },
      { type: 'series', episodeCount: 10, today: '2026-12-20' }
    );
    expect(tooHigh.valid).toBe(false);
    expect(tooHigh.errors.episodesWatched).toBe('Cannot exceed 10 total episodes.');

    const negative = validateLogInput(
      {
        rating: 4,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: -1,
      },
      { type: 'series', episodeCount: 10, today: '2026-12-20' }
    );
    expect(negative.valid).toBe(false);
    expect(negative.errors.episodesWatched).toBe('Episodes watched must be 0 or more.');
  });

  it('rejects watching status for movies and allows it for series', () => {
    const movieWatching = validateLogInput(
      {
        rating: null,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: null,
        status: 'watching',
      },
      { type: 'movie', episodeCount: null, today: '2026-12-20' }
    );
    expect(movieWatching.valid).toBe(false);
    expect(movieWatching.errors.status).toBe(
      'Only series can be marked as watching.'
    );

    const seriesWatching = validateLogInput(
      {
        rating: 4,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: 3,
        status: 'watching',
      },
      { type: 'series', episodeCount: 10, today: '2026-12-20' }
    );
    expect(seriesWatching.valid).toBe(true);
  });

  it('validates seasonEpisodes for series and rejects it for movies', () => {
    const movieWithSeasons = validateLogInput(
      {
        rating: 4,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: null,
        seasonEpisodes: { '1': 2 },
      },
      { type: 'movie', episodeCount: null, today: '2026-12-20' }
    );
    expect(movieWithSeasons.valid).toBe(false);
    expect(movieWithSeasons.errors.seasonEpisodes).toBe(
      'Movies cannot have season episode counts.'
    );

    const outOfRange = validateLogInput(
      {
        rating: 4,
        watchedOn: '2026-12-20',
        review: '',
        episodesWatched: 12,
        seasonEpisodes: { '1': 12 },
      },
      {
        type: 'series',
        episodeCount: 10,
        seasons: [{ season_number: 1, episode_count: 10 }],
        today: '2026-12-20',
      }
    );
    expect(outOfRange.valid).toBe(false);
    expect(outOfRange.errors.seasonEpisodes).toBe(
      'Season 1 cannot exceed 10 episodes.'
    );
  });
});
