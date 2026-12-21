import { describe, expect, it } from 'vitest';
import { computePersona } from './persona';
import type { StatsLogEntry } from './stats';

function makeLog(
  id: number,
  opts?: {
    type?: 'movie' | 'series';
    genres?: string[];
    original_language?: string | null;
    runtime_minutes?: number | null;
    episodes_watched?: number | null;
  }
): StatsLogEntry {
  return {
    id: `log-${id}`,
    rating: 4,
    watched_on: '2026-12-01',
    episodes_watched: opts?.episodes_watched ?? null,
    title: {
      id,
      tmdb_id: 2000 + id,
      type: opts?.type ?? 'movie',
      name: `Title ${id}`,
      genres: opts?.genres ?? ['Drama'],
      original_language:
        opts?.original_language !== undefined ? opts.original_language : 'en',
      runtime_minutes:
        opts?.runtime_minutes !== undefined ? opts.runtime_minutes : 100,
      episode_count: null,
    },
  };
}

function makeBatch(
  count: number,
  opts?: Parameters<typeof makeLog>[1],
  startId = 1
): StatsLogEntry[] {
  return Array.from({ length: count }, (_, idx) =>
    makeLog(startId + idx, opts)
  );
}

describe('computePersona', () => {
  it('returns The Newcomer for fewer than 10 distinct titles', () => {
    const logs = makeBatch(9, { genres: ['Crime'] });
    expect(computePersona(logs).key).toBe('newcomer');
  });

  it('returns The Marathoner when series > 60% of minutes and total >= 100h', () => {
    const seriesLogs = makeBatch(
      8,
      {
        type: 'series',
        genres: ['Drama'],
        runtime_minutes: 50,
        episodes_watched: 12, // 600 min each -> 4800 min (80h)
      },
      1
    );
    const movieLogs = makeBatch(
      12,
      {
        type: 'movie',
        genres: ['Drama'],
        runtime_minutes: 120, // 1440 min (24h) -> total 104h, series ~77%
      },
      100
    );
    expect(computePersona([...seriesLogs, ...movieLogs]).key).toBe('marathoner');
  });

  it('returns The Detective and prioritizes it over Globetrotter', () => {
    const logs = makeBatch(10, {
      genres: ['Crime', 'Thriller'],
      original_language: 'ko', // also matches Globetrotter (100%)
    });
    const result = computePersona(logs);
    expect(result.key).toBe('detective');
    expect(result.reasons[0]).toContain('Crime, Thriller or Mystery');
  });

  it('returns The World-Builder for Science Fiction / Fantasy / Adventure >= 35%', () => {
    const logs = [
      ...makeBatch(4, { genres: ['Science Fiction'] }, 1),
      ...makeBatch(6, { genres: ['Drama'] }, 20),
    ];
    expect(computePersona(logs).key).toBe('world_builder');
  });

  it('returns The Romantic when Romance+Drama >= 40% and Romance >= 15%', () => {
    const logs = [
      ...makeBatch(2, { genres: ['Romance'] }, 1),
      ...makeBatch(3, { genres: ['Drama'] }, 10),
      ...makeBatch(5, { genres: ['Action'] }, 20),
    ];
    expect(computePersona(logs).key).toBe('romantic');
  });

  it('returns The Laugh Track for Comedy / Animation / Family >= 40%', () => {
    const logs = [
      ...makeBatch(4, { genres: ['Comedy', 'Animation'] }, 1),
      ...makeBatch(6, { genres: ['Action'] }, 20),
    ];
    expect(computePersona(logs).key).toBe('laugh_track');
  });

  it('returns The Historian for Documentary / History / War >= 25%', () => {
    const logs = [
      ...makeBatch(3, { genres: ['Documentary'] }, 1),
      ...makeBatch(7, { genres: ['Action'] }, 20),
    ];
    expect(computePersona(logs).key).toBe('historian');
  });

  it('returns The Globetrotter for >= 40% non-English and handles null language', () => {
    const logs = [
      ...makeBatch(4, { genres: ['Action'], original_language: 'ja' }, 1),
      ...makeBatch(6, { genres: ['Action'], original_language: null }, 20),
    ];
    expect(computePersona(logs).key).toBe('globetrotter');
  });

  it('returns The Explorer when >= 8 genres each cover >= 5% of titles', () => {
    const genres = [
      'Action',
      'Horror',
      'Western',
      'Music',
      'Drama',
      'Crime',
      'Fantasy',
      'Comedy',
      'History',
      'Mystery',
    ];
    const logs = genres.map((g, idx) =>
      makeLog(idx + 1, { genres: [g], runtime_minutes: null })
    );
    expect(computePersona(logs).key).toBe('explorer');
  });

  it('returns The Allrounder as fallback when nothing matches', () => {
    const logs = [
      ...makeBatch(3, { genres: ['Action'] }, 1),
      ...makeBatch(3, { genres: ['Horror'] }, 10),
      ...makeBatch(4, { genres: ['Drama'] }, 20),
    ];
    expect(computePersona(logs).key).toBe('allrounder');
  });
});
