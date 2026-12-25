import { describe, expect, it } from 'vitest';
import {
  getRealSeasons,
  incrementNext,
  isContiguousMap,
  mapTotal,
  seriesTotal,
  setUpTo,
  summarize,
  toSeasonMap,
} from './seasons';

const SAMPLE_SEASONS = [
  { season_number: 0, episode_count: 4, name: 'Specials' },
  { season_number: 2, episode_count: 10, name: 'Season 2' },
  { season_number: 1, episode_count: 10, name: 'Season 1' },
  { season_number: 3, episode_count: 8, name: 'Season 3' },
];

describe('getRealSeasons & seriesTotal', () => {
  it('excludes Season 0 specials and sorts ascending', () => {
    const real = getRealSeasons(SAMPLE_SEASONS);
    expect(real.map((s) => s.season_number)).toEqual([1, 2, 3]);
    expect(seriesTotal(real)).toBe(28);
  });

  it('handles missing or empty seasons', () => {
    expect(getRealSeasons(null)).toEqual([]);
    expect(getRealSeasons([])).toEqual([]);
    expect(seriesTotal([])).toBe(0);
  });
});

describe('toSeasonMap', () => {
  it('fills seasons contiguously and clamps to total', () => {
    const real = getRealSeasons(SAMPLE_SEASONS);
    expect(toSeasonMap(real, 14)).toEqual({ '1': 10, '2': 4, '3': 0 });
    expect(toSeasonMap(real, 99)).toEqual({ '1': 10, '2': 10, '3': 8 });
    expect(toSeasonMap(real, 0)).toEqual({ '1': 0, '2': 0, '3': 0 });
  });
});

describe('setUpTo', () => {
  const real = getRealSeasons(SAMPLE_SEASONS);

  it('sets first episode, season boundary, and last episode', () => {
    expect(setUpTo(real, 1, 1)).toEqual({ '1': 1, '2': 0, '3': 0 });
    expect(setUpTo(real, 1, 10)).toEqual({ '1': 10, '2': 0, '3': 0 });
    expect(setUpTo(real, 3, 8)).toEqual({ '1': 10, '2': 10, '3': 8 });
    expect(setUpTo(real, 0, 0)).toEqual({ '1': 0, '2': 0, '3': 0 });
  });
});

describe('incrementNext', () => {
  const real = getRealSeasons(SAMPLE_SEASONS);

  it('increments inside a season, across a boundary, and stays unchanged when full', () => {
    const start = { '1': 10, '2': 9, '3': 0 };
    const atBoundary = incrementNext(start, real);
    expect(atBoundary).toEqual({ '1': 10, '2': 10, '3': 0 });

    const nextSeason = incrementNext(atBoundary, real);
    expect(nextSeason).toEqual({ '1': 10, '2': 10, '3': 1 });

    const full = { '1': 10, '2': 10, '3': 8 };
    expect(incrementNext(full, real)).toBe(full);
  });
});

describe('summarize & isContiguousMap', () => {
  const real = getRealSeasons(SAMPLE_SEASONS);

  it('summarizes non-contiguous maps using the highest started season', () => {
    const custom = { '1': 10, '2': 0, '3': 4 };
    expect(mapTotal(custom)).toBe(14);
    expect(isContiguousMap(custom, real)).toBe(false);
    expect(summarize(custom, real)).toEqual({
      watched: 14,
      total: 28,
      percent: 50,
      currentSeason: 3,
      currentEpisode: 4,
      isUpToDate: false,
      segments: [
        { season: 1, watched: 10, count: 10 },
        { season: 2, watched: 0, count: 10 },
        { season: 3, watched: 4, count: 8 },
      ],
    });
  });

  it('detects contiguous maps', () => {
    expect(isContiguousMap({ '1': 10, '2': 4, '3': 0 }, real)).toBe(true);
  });
});
