export interface SeasonInfo {
  season_number: number;
  episode_count: number;
  name?: string;
  air_date?: string | null;
}

export type SeasonMap = Record<string, number>;

export interface SeasonSegment {
  season: number;
  watched: number;
  count: number;
}

export interface SeasonSummary {
  watched: number;
  total: number;
  percent: number;
  currentSeason: number;
  currentEpisode: number;
  isUpToDate: boolean;
  segments: SeasonSegment[];
}

export function getRealSeasons(
  tmdbSeasons: SeasonInfo[] | null | undefined
): SeasonInfo[] {
  return (tmdbSeasons ?? [])
    .filter((s) => s.season_number > 0 && s.episode_count > 0)
    .sort((a, b) => a.season_number - b.season_number);
}

export function seriesTotal(seasons: SeasonInfo[]): number {
  return seasons.reduce((sum, s) => sum + s.episode_count, 0);
}

export function toSeasonMap(
  seasons: SeasonInfo[],
  episodesWatched: number | null | undefined
): SeasonMap {
  const real = getRealSeasons(seasons);
  const map: SeasonMap = {};
  let remaining =
    typeof episodesWatched === 'number' && Number.isFinite(episodesWatched)
      ? Math.max(0, Math.floor(episodesWatched))
      : 0;

  for (const s of real) {
    const take = Math.min(remaining, s.episode_count);
    map[String(s.season_number)] = take;
    remaining -= take;
  }

  return map;
}

export function setUpTo(
  seasons: SeasonInfo[],
  seasonNumber: number,
  episodeNumber: number
): SeasonMap {
  const real = getRealSeasons(seasons);
  const map: SeasonMap = {};

  for (const s of real) {
    const key = String(s.season_number);
    if (seasonNumber <= 0) {
      map[key] = 0;
    } else if (s.season_number < seasonNumber) {
      map[key] = s.episode_count;
    } else if (s.season_number === seasonNumber) {
      const clamped = Math.min(
        s.episode_count,
        Math.max(0, Math.floor(episodeNumber))
      );
      map[key] = clamped;
    } else {
      map[key] = 0;
    }
  }

  return map;
}

export function mapTotal(map: SeasonMap | null | undefined): number {
  if (!map) return 0;
  let sum = 0;
  for (const val of Object.values(map)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      sum += Math.floor(val);
    }
  }
  return sum;
}

export function incrementNext(
  map: SeasonMap,
  seasons: SeasonInfo[]
): SeasonMap {
  const real = getRealSeasons(seasons);
  if (real.length === 0) return map;

  // Find highest season with at least 1 watched episode
  let highestIdx = -1;
  for (let i = 0; i < real.length; i += 1) {
    const count = map[String(real[i].season_number)] ?? 0;
    if (count > 0) {
      highestIdx = i;
    }
  }

  const nextMap: SeasonMap = { ...map };

  if (highestIdx === -1) {
    const first = real[0];
    nextMap[String(first.season_number)] = 1;
    return nextMap;
  }

  const highestSeason = real[highestIdx];
  const highestKey = String(highestSeason.season_number);
  const highestWatched = nextMap[highestKey] ?? 0;

  if (highestWatched < highestSeason.episode_count) {
    nextMap[highestKey] = highestWatched + 1;
    return nextMap;
  }

  // Highest started season is full -> advance to next season with episodes
  if (highestIdx + 1 < real.length) {
    const nextSeason = real[highestIdx + 1];
    nextMap[String(nextSeason.season_number)] = 1;
    return nextMap;
  }

  // Everything is full
  return map;
}

export function summarize(
  map: SeasonMap | null | undefined,
  seasons: SeasonInfo[]
): SeasonSummary {
  const real = getRealSeasons(seasons);
  const total = seriesTotal(real);

  if (real.length === 0) {
    const watched = mapTotal(map);
    return {
      watched,
      total: 0,
      percent: 0,
      currentSeason: 1,
      currentEpisode: watched,
      isUpToDate: false,
      segments: [],
    };
  }

  const segments: SeasonSegment[] = real.map((s) => {
    const raw = map?.[String(s.season_number)] ?? 0;
    const watched = Math.min(
      s.episode_count,
      Math.max(0, Number.isFinite(raw) ? Math.floor(raw) : 0)
    );
    return {
      season: s.season_number,
      watched,
      count: s.episode_count,
    };
  });

  const watched = segments.reduce((sum, seg) => sum + seg.watched, 0);
  const percent =
    total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : 0;
  const isUpToDate = total > 0 && watched >= total;

  let currentSeason = real[0].season_number;
  let currentEpisode = 0;

  for (const seg of segments) {
    if (seg.watched > 0) {
      currentSeason = seg.season;
      currentEpisode = seg.watched;
    }
  }

  return {
    watched,
    total,
    percent,
    currentSeason,
    currentEpisode,
    isUpToDate,
    segments,
  };
}

export function isContiguousMap(
  map: SeasonMap | null | undefined,
  seasons: SeasonInfo[]
): boolean {
  const real = getRealSeasons(seasons);
  if (real.length === 0 || !map) return true;

  const summary = summarize(map, real);
  if (summary.watched === 0) return true;

  const expected = setUpTo(
    real,
    summary.currentSeason,
    summary.currentEpisode
  );

  for (const s of real) {
    const key = String(s.season_number);
    if ((map[key] ?? 0) !== (expected[key] ?? 0)) {
      return false;
    }
  }
  return true;
}
