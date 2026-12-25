import { describe, expect, it } from 'vitest';
import { computeSeriesProgress } from './progress';

const SAMPLE_SEASONS = [
  { season_number: 0, episode_count: 5 }, // Specials: must be ignored
  { season_number: 1, episode_count: 10 },
  { season_number: 2, episode_count: 8 },
];

describe('computeSeriesProgress', () => {
  it('handles first episode and ignores Season 0 specials', () => {
    expect(computeSeriesProgress(SAMPLE_SEASONS, 1)).toEqual({
      season: 1,
      episode: 1,
      percent: 6,
      watched: 1,
      total: 18,
      isUpToDate: false,
    });
  });

  it('handles exact season boundary', () => {
    expect(computeSeriesProgress(SAMPLE_SEASONS, 10)).toEqual({
      season: 1,
      episode: 10,
      percent: 56,
      watched: 10,
      total: 18,
      isUpToDate: false,
    });

    expect(computeSeriesProgress(SAMPLE_SEASONS, 11)).toEqual({
      season: 2,
      episode: 1,
      percent: 61,
      watched: 11,
      total: 18,
      isUpToDate: false,
    });
  });

  it('handles finished series', () => {
    expect(computeSeriesProgress(SAMPLE_SEASONS, 18)).toEqual({
      season: 2,
      episode: 8,
      percent: 100,
      watched: 18,
      total: 18,
      isUpToDate: true,
    });
  });

  it('clamps when more episodes are watched than aired', () => {
    expect(computeSeriesProgress(SAMPLE_SEASONS, 25)).toEqual({
      season: 2,
      episode: 8,
      percent: 100,
      watched: 18,
      total: 18,
      isUpToDate: true,
    });
  });

  it('falls back to episode count when season data is missing', () => {
    expect(computeSeriesProgress(null, 4, 12)).toEqual({
      season: 1,
      episode: 4,
      percent: 33,
      watched: 4,
      total: 12,
      isUpToDate: false,
    });
  });
});
