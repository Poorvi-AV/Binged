import { describe, expect, it } from 'vitest';
import {
  computeGenreBreakdown,
  computeMonthlyActivity,
  computeStatsSummary,
  type StatsLogEntry,
} from './stats';

function makeLog(
  id: number,
  overrides?: Partial<StatsLogEntry> & {
    type?: 'movie' | 'series';
    genres?: string[];
    runtime_minutes?: number | null;
    episode_count?: number | null;
    name?: string;
  }
): StatsLogEntry {
  return {
    id: `log-${id}`,
    rating: overrides?.rating !== undefined ? overrides.rating : 4.0,
    watched_on: overrides?.watched_on ?? '2026-12-05',
    episodes_watched:
      overrides?.episodes_watched !== undefined
        ? overrides.episodes_watched
        : null,
    title: {
      id,
      tmdb_id: 100 + id,
      type: overrides?.type ?? 'movie',
      name: overrides?.name ?? `Title ${id}`,
      genres: overrides?.genres ?? ['Drama'],
      original_language: 'en',
      runtime_minutes:
        overrides?.runtime_minutes !== undefined
          ? overrides.runtime_minutes
          : 120,
      episode_count:
        overrides?.episode_count !== undefined
          ? overrides.episode_count
          : null,
    },
  };
}

describe('computeStatsSummary', () => {
  it('matches hand-calculated totals across movies and series', () => {
    const logs = [
      makeLog(1, { type: 'movie', runtime_minutes: 120, rating: 4.5 }),
      makeLog(2, { type: 'movie', runtime_minutes: 90, rating: 3.5 }),
      makeLog(3, {
        type: 'series',
        runtime_minutes: 45,
        episodes_watched: 8,
        episode_count: 10,
        rating: 4.0,
      }),
    ];

    // Movie minutes: 120 + 90 = 210 (3.5h)
    // Series minutes: 45 * 8 = 360 (6.0h)
    // Total: 570 (9.5h), avg rating: (4.5 + 3.5 + 4.0) / 3 = 4.0
    expect(computeStatsSummary(logs)).toEqual({
      totalMinutes: 570,
      movieMinutes: 210,
      seriesMinutes: 360,
      totalHours: 9.5,
      movieHours: 3.5,
      seriesHours: 6,
      moviesLogged: 2,
      seriesLogged: 1,
      episodesWatched: 8,
      averageRating: 4,
      missingRuntimeCount: 0,
      missingRuntimeTitles: [],
    });
  });

  it('handles null runtime and series with no episode count', () => {
    const logs = [
      makeLog(1, {
        type: 'movie',
        name: 'Unknown Movie',
        runtime_minutes: null,
        rating: null,
      }),
      makeLog(2, {
        type: 'series',
        runtime_minutes: 50,
        episodes_watched: null,
        episode_count: null,
        rating: null,
      }),
    ];

    const summary = computeStatsSummary(logs);
    expect(summary.totalMinutes).toBe(0);
    expect(summary.totalHours).toBe(0);
    expect(summary.episodesWatched).toBe(0);
    expect(summary.averageRating).toBeNull();
    expect(summary.missingRuntimeCount).toBe(1);
    expect(summary.missingRuntimeTitles).toEqual(['Unknown Movie']);
  });
});

describe('computeGenreBreakdown', () => {
  it('counts a title with three genres once in each genre and aggregates beyond top 6', () => {
    const logs = [
      makeLog(1, {
        genres: ['Action', 'Adventure', 'Science Fiction'],
        runtime_minutes: 120,
      }),
      makeLog(2, { genres: ['Drama'], runtime_minutes: 60 }),
      makeLog(3, { genres: ['Comedy'], runtime_minutes: 60 }),
      makeLog(4, { genres: ['Thriller'], runtime_minutes: 60 }),
      makeLog(5, { genres: ['Mystery'], runtime_minutes: 60 }),
      makeLog(6, { genres: ['Horror'], runtime_minutes: 60 }),
    ];

    const slices = computeGenreBreakdown(logs, 'all');
    expect(slices).toHaveLength(7);
    expect(slices[6].genre).toBe('Other');
    expect(slices[6].titlesCount).toBe(2);
    expect(slices.find((s) => s.genre === 'Action')?.hours).toBe(2);
    expect(slices.find((s) => s.genre === 'Science Fiction')?.hours).toBe(2);
  });
});

describe('computeMonthlyActivity', () => {
  it('produces 12 monthly buckets with zero for empty months', () => {
    const now = new Date(2026, 11, 21); // Dec 2026
    const logs = [
      makeLog(1, { watched_on: '2026-12-10', runtime_minutes: 120 }),
      makeLog(2, { watched_on: '2026-12-15', runtime_minutes: 60 }),
      makeLog(3, { watched_on: '2026-01-04', runtime_minutes: 90 }),
      makeLog(4, { watched_on: '2025-11-20', runtime_minutes: 120 }), // outside 12m window
    ];

    const buckets = computeMonthlyActivity(logs, now);
    expect(buckets).toHaveLength(12);
    expect(buckets[0].monthKey).toBe('2026-01');
    expect(buckets[0].label).toBe("Jan '26");
    expect(buckets[0].fullLabel).toBe('January 2026');
    expect(buckets[0].isCurrentMonth).toBe(false);
    expect(buckets[0].hours).toBe(1.5);
    expect(buckets[0].titlesCount).toBe(1);

    expect(buckets[5].monthKey).toBe('2026-06');
    expect(buckets[5].label).toBe('Jun');
    expect(buckets[5].hours).toBe(0);
    expect(buckets[5].titlesCount).toBe(0);

    expect(buckets[11].monthKey).toBe('2026-12');
    expect(buckets[11].fullLabel).toBe('December 2026');
    expect(buckets[11].isCurrentMonth).toBe(true);
    expect(buckets[11].hours).toBe(3);
    expect(buckets[11].titlesCount).toBe(2);
  });
});
