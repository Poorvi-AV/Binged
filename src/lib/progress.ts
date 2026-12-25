export interface SeasonEpisodeInfo {
  season_number: number;
  episode_count: number;
}

export interface SeriesProgress {
  season: number;
  episode: number;
  percent: number;
  watched: number;
  total: number;
  isUpToDate: boolean;
}

/**
 * Computes season/episode position and completion percent from TMDB seasons
 * (ignoring Season 0 specials) and episodesWatched.
 */
export function computeSeriesProgress(
  seasons: SeasonEpisodeInfo[] | null | undefined,
  episodesWatched: number | null | undefined,
  fallbackTotal?: number | null
): SeriesProgress {
  const regularSeasons = (seasons ?? [])
    .filter((s) => s.season_number > 0 && s.episode_count > 0)
    .sort((a, b) => a.season_number - b.season_number);

  const seasonTotal = regularSeasons.reduce(
    (sum, s) => sum + s.episode_count,
    0
  );
  const total =
    seasonTotal > 0
      ? seasonTotal
      : typeof fallbackTotal === 'number' && fallbackTotal > 0
        ? fallbackTotal
        : 0;

  const rawWatched =
    typeof episodesWatched === 'number' && Number.isFinite(episodesWatched)
      ? Math.max(0, Math.floor(episodesWatched))
      : 0;
  const watched = total > 0 ? Math.min(rawWatched, total) : rawWatched;

  const percent =
    total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : 0;
  const isUpToDate = total > 0 && watched >= total;

  if (regularSeasons.length === 0) {
    return {
      season: 1,
      episode: watched,
      percent,
      watched,
      total,
      isUpToDate,
    };
  }

  if (watched === 0) {
    return {
      season: regularSeasons[0].season_number,
      episode: 0,
      percent: 0,
      watched: 0,
      total,
      isUpToDate: false,
    };
  }

  let remaining = watched;
  for (const s of regularSeasons) {
    if (remaining <= s.episode_count) {
      return {
        season: s.season_number,
        episode: remaining,
        percent,
        watched,
        total,
        isUpToDate,
      };
    }
    remaining -= s.episode_count;
  }

  const last = regularSeasons[regularSeasons.length - 1];
  return {
    season: last.season_number,
    episode: last.episode_count,
    percent,
    watched,
    total,
    isUpToDate,
  };
}
