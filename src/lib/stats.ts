import type { TitleType } from './database.types';

export interface StatsTitleInfo {
  id: number;
  tmdb_id: number;
  type: TitleType;
  name: string;
  genres: string[];
  original_language: string | null;
  runtime_minutes: number | null;
  episode_count: number | null;
}

export interface StatsLogEntry {
  id: string;
  rating: number | null;
  watched_on: string;
  episodes_watched: number | null;
  title: StatsTitleInfo;
}

export interface StatsSummary {
  totalMinutes: number;
  movieMinutes: number;
  seriesMinutes: number;
  totalHours: number;
  movieHours: number;
  seriesHours: number;
  moviesLogged: number;
  seriesLogged: number;
  episodesWatched: number;
  averageRating: number | null;
  missingRuntimeCount: number;
  missingRuntimeTitles: string[];
}

export interface GenreSlice {
  genre: string;
  titlesCount: number;
  minutes: number;
  hours: number;
}

export interface MonthlyBucket {
  monthKey: string;
  label: string;
  fullLabel: string;
  minutes: number;
  hours: number;
  titlesCount: number;
  isCurrentMonth: boolean;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeLogMinutes(log: StatsLogEntry): number {
  const runtime = log.title.runtime_minutes;
  if (runtime === null || runtime <= 0) {
    return 0;
  }
  if (log.title.type === 'movie') {
    return runtime;
  }
  const episodes = log.episodes_watched ?? 0;
  return episodes > 0 ? runtime * episodes : 0;
}

export function computeStatsSummary(logs: StatsLogEntry[]): StatsSummary {
  let movieMinutes = 0;
  let seriesMinutes = 0;
  let moviesLogged = 0;
  let seriesLogged = 0;
  let episodesWatched = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  const missingRuntimeTitles: string[] = [];

  for (const log of logs) {
    const mins = computeLogMinutes(log);

    if (log.title.type === 'movie') {
      moviesLogged += 1;
      movieMinutes += mins;
    } else {
      seriesLogged += 1;
      seriesMinutes += mins;
      episodesWatched += log.episodes_watched ?? 0;
    }

    if (log.title.runtime_minutes === null) {
      missingRuntimeTitles.push(log.title.name);
    }

    if (typeof log.rating === 'number' && log.rating > 0) {
      ratingSum += log.rating;
      ratingCount += 1;
    }
  }

  const totalMinutes = movieMinutes + seriesMinutes;

  return {
    totalMinutes,
    movieMinutes,
    seriesMinutes,
    totalHours: roundOneDecimal(totalMinutes / 60),
    movieHours: roundOneDecimal(movieMinutes / 60),
    seriesHours: roundOneDecimal(seriesMinutes / 60),
    moviesLogged,
    seriesLogged,
    episodesWatched,
    averageRating:
      ratingCount > 0 ? roundOneDecimal(ratingSum / ratingCount) : null,
    missingRuntimeCount: missingRuntimeTitles.length,
    missingRuntimeTitles,
  };
}

export function computeGenreBreakdown(
  logs: StatsLogEntry[],
  filterType: 'all' | TitleType = 'all'
): GenreSlice[] {
  const filtered =
    filterType === 'all'
      ? logs
      : logs.filter((log) => log.title.type === filterType);

  const byGenre = new Map<string, { titlesCount: number; minutes: number }>();

  for (const log of filtered) {
    const mins = computeLogMinutes(log);
    const seenGenres = new Set<string>();
    for (const rawGenre of log.title.genres) {
      const genre = rawGenre.trim();
      if (!genre || seenGenres.has(genre)) continue;
      seenGenres.add(genre);

      const current = byGenre.get(genre);
      if (current) {
        current.titlesCount += 1;
        current.minutes += mins;
      } else {
        byGenre.set(genre, { titlesCount: 1, minutes: mins });
      }
    }
  }

  const sorted = Array.from(byGenre.entries())
    .map(([genre, data]) => ({
      genre,
      titlesCount: data.titlesCount,
      minutes: data.minutes,
      hours: roundOneDecimal(data.minutes / 60),
    }))
    .sort((a, b) => {
      if (b.titlesCount !== a.titlesCount) {
        return b.titlesCount - a.titlesCount;
      }
      if (b.minutes !== a.minutes) {
        return b.minutes - a.minutes;
      }
      return a.genre.localeCompare(b.genre);
    });

  if (sorted.length <= 6) {
    return sorted;
  }

  const top6 = sorted.slice(0, 6);
  const rest = sorted.slice(6);
  let otherTitles = 0;
  let otherMinutes = 0;
  for (const slice of rest) {
    otherTitles += slice.titlesCount;
    otherMinutes += slice.minutes;
  }

  return [
    ...top6,
    {
      genre: 'Other',
      titlesCount: otherTitles,
      minutes: otherMinutes,
      hours: roundOneDecimal(otherMinutes / 60),
    },
  ];
}

export function computeMonthlyActivity(
  logs: StatsLogEntry[],
  now: Date = new Date()
): MonthlyBucket[] {
  const buckets: MonthlyBucket[] = [];
  const byKey = new Map<string, MonthlyBucket>();

  // Build 12 monthly buckets ending at `now`'s month
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${month}`;
    const shortMonth = d.toLocaleDateString('en-US', { month: 'short' });
    const shortYear = String(year).slice(-2);
    const includeYear = i === 11 || d.getMonth() === 0;
    const label = includeYear ? `${shortMonth} '${shortYear}` : shortMonth;
    const fullLabel = d.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const bucket: MonthlyBucket = {
      monthKey,
      label,
      fullLabel,
      minutes: 0,
      hours: 0,
      titlesCount: 0,
      isCurrentMonth: i === 0,
    };
    buckets.push(bucket);
    byKey.set(monthKey, bucket);
  }

  for (const log of logs) {
    const monthKey = log.watched_on.slice(0, 7);
    const bucket = byKey.get(monthKey);
    if (!bucket) continue;

    bucket.minutes += computeLogMinutes(log);
    bucket.titlesCount += 1;
  }

  for (const bucket of buckets) {
    bucket.hours = roundOneDecimal(bucket.minutes / 60);
  }

  return buckets;
}
