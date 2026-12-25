import { getLocalTodayString, REVIEW_MAX_LENGTH } from './logValidation';
import { parseReleaseYear } from './titleMapper';
import type { TmdbMovieSummary } from './tmdb';

export interface LetterboxdWatchedRow {
  Date?: string;
  Name?: string;
  Year?: string;
  'Letterboxd URI'?: string;
}

export interface LetterboxdDiaryRow {
  Date?: string;
  Name?: string;
  Year?: string;
  'Letterboxd URI'?: string;
  Rating?: string;
  Rewatch?: string;
  Tags?: string;
  'Watched Date'?: string;
}

export interface LetterboxdRatingRow {
  Date?: string;
  Name?: string;
  Year?: string;
  'Letterboxd URI'?: string;
  Rating?: string;
}

export interface LetterboxdReviewRow {
  Date?: string;
  Name?: string;
  Year?: string;
  'Letterboxd URI'?: string;
  Rating?: string;
  Rewatch?: string;
  Review?: string;
  Tags?: string;
  'Watched Date'?: string;
}

export interface LetterboxdWatchlistRow {
  Date?: string;
  Name?: string;
  Year?: string;
  'Letterboxd URI'?: string;
}

export interface MergedLetterboxdFilm {
  key: string;
  name: string;
  year: number | null;
  watchedOn: string;
  rating: number | null;
  review: string | null;
}

export interface LetterboxdWatchlistItem {
  key: string;
  name: string;
  year: number | null;
}

export interface LetterboxdMergeResult {
  films: MergedLetterboxdFilm[];
  watchlist: LetterboxdWatchlistItem[];
  truncatedReviewsCount: number;
  summary: {
    watchedCount: number;
    ratedCount: number;
    reviewedCount: number;
    watchlistCount: number;
  };
}

export function normalizeTitleName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseYear(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 10);
  return Number.isFinite(n) ? n : null;
}

export function filmKey(name: string, year: number | null): string {
  return `${normalizeTitleName(name)}::${year ?? ''}`;
}

export function parseLocalDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const y = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  const d = Number.parseInt(match[3], 10);

  const check = new Date(y, m - 1, d);
  if (
    check.getFullYear() !== y ||
    check.getMonth() !== m - 1 ||
    check.getDate() !== d
  ) {
    return null;
  }

  return trimmed;
}

export function parseHalfStepRating(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0.5 || n > 5) return null;
  if (Math.round(n * 2) !== n * 2) return null;
  return n;
}

export function cleanReviewText(raw: string | undefined): {
  text: string | null;
  truncated: boolean;
} {
  if (!raw) return { text: null, truncated: false };
  const withoutHtml = raw.replace(/<[^>]*>/g, ' ');
  const collapsed = withoutHtml.replace(/\s+/g, ' ').trim();
  if (!collapsed) return { text: null, truncated: false };

  if (collapsed.length <= REVIEW_MAX_LENGTH) {
    return { text: collapsed, truncated: false };
  }

  return {
    text: collapsed.slice(0, REVIEW_MAX_LENGTH).trimEnd(),
    truncated: true,
  };
}

export function validateCsvHeaders(
  headers: string[] | undefined,
  required: string[],
  fileName: string
): string | null {
  const actual = new Set((headers ?? []).map((h) => h.trim()));
  const missing = required.filter((col) => !actual.has(col));
  if (missing.length > 0) {
    return `${fileName} is missing required columns: ${missing.join(', ')}.`;
  }
  return null;
}

export function mergeLetterboxdExports(
  input: {
    watched?: LetterboxdWatchedRow[];
    diary?: LetterboxdDiaryRow[];
    ratings?: LetterboxdRatingRow[];
    reviews?: LetterboxdReviewRow[];
    watchlist?: LetterboxdWatchlistRow[];
  },
  today: string = getLocalTodayString()
): LetterboxdMergeResult {
  const filmsMap = new Map<
    string,
    {
      name: string;
      year: number | null;
      watchedDate: string | null;
      diaryDate: string | null;
      diaryRating: number | null;
      ratingsCsvRating: number | null;
      review: string | null;
      reviewDate: string | null;
      reviewTruncated: boolean;
    }
  >();

  const getOrCreate = (rawName: string | undefined, rawYear: string | undefined) => {
    const name = (rawName ?? '').trim();
    if (!name) return null;
    const year = parseYear(rawYear);
    const key = filmKey(name, year);
    let entry = filmsMap.get(key);
    if (!entry) {
      entry = {
        name,
        year,
        watchedDate: null,
        diaryDate: null,
        diaryRating: null,
        ratingsCsvRating: null,
        review: null,
        reviewDate: null,
        reviewTruncated: false,
      };
      filmsMap.set(key, entry);
    }
    return entry;
  };

  for (const row of input.watched ?? []) {
    const entry = getOrCreate(row.Name, row.Year);
    if (!entry) continue;
    const d = parseLocalDate(row.Date);
    if (d && (!entry.watchedDate || d > entry.watchedDate)) {
      entry.watchedDate = d;
    }
  }

  for (const row of input.diary ?? []) {
    const entry = getOrCreate(row.Name, row.Year);
    if (!entry) continue;
    const d =
      parseLocalDate(row['Watched Date']) ?? parseLocalDate(row.Date);
    const rating = parseHalfStepRating(row.Rating);

    if (d && (!entry.diaryDate || d >= entry.diaryDate)) {
      entry.diaryDate = d;
      if (rating !== null) {
        entry.diaryRating = rating;
      }
    } else if (!entry.diaryDate && rating !== null && entry.diaryRating === null) {
      entry.diaryRating = rating;
    }
  }

  for (const row of input.ratings ?? []) {
    const entry = getOrCreate(row.Name, row.Year);
    if (!entry) continue;
    const rating = parseHalfStepRating(row.Rating);
    if (rating !== null) {
      entry.ratingsCsvRating = rating;
    }
  }

  for (const row of input.reviews ?? []) {
    const entry = getOrCreate(row.Name, row.Year);
    if (!entry) continue;
    const cleaned = cleanReviewText(row.Review);
    if (!cleaned.text) continue;

    const d =
      parseLocalDate(row['Watched Date']) ?? parseLocalDate(row.Date) ?? '';
    if (!entry.review || d >= (entry.reviewDate ?? '')) {
      entry.review = cleaned.text;
      entry.reviewDate = d;
      entry.reviewTruncated = cleaned.truncated;
    }
  }

  let truncatedReviewsCount = 0;
  const films: MergedLetterboxdFilm[] = [];

  for (const [key, entry] of filmsMap.entries()) {
    if (entry.reviewTruncated) {
      truncatedReviewsCount += 1;
    }
    films.push({
      key,
      name: entry.name,
      year: entry.year,
      watchedOn: entry.diaryDate ?? entry.watchedDate ?? today,
      rating: entry.diaryRating ?? entry.ratingsCsvRating,
      review: entry.review,
    });
  }

  // Deduplicate watchlist
  const watchlistMap = new Map<string, LetterboxdWatchlistItem>();
  for (const row of input.watchlist ?? []) {
    const name = (row.Name ?? '').trim();
    if (!name) continue;
    const year = parseYear(row.Year);
    const key = filmKey(name, year);
    if (!watchlistMap.has(key)) {
      watchlistMap.set(key, { key, name, year });
    }
  }
  const watchlist = Array.from(watchlistMap.values());

  return {
    films,
    watchlist,
    truncatedReviewsCount,
    summary: {
      watchedCount: films.length,
      ratedCount: films.filter((f) => f.rating !== null).length,
      reviewedCount: films.filter((f) => f.review !== null).length,
      watchlistCount: watchlist.length,
    },
  };
}

export function pickBestTmdbMovieMatch(
  film: { name: string; year: number | null },
  candidates: TmdbMovieSummary[]
): TmdbMovieSummary | null {
  const targetNorm = normalizeTitleName(film.name);
  if (!targetNorm) return null;

  const titleMatches = candidates.filter(
    (c) => normalizeTitleName(c.title) === targetNorm
  );
  if (titleMatches.length === 0) {
    return null;
  }

  if (film.year === null) {
    return titleMatches.length === 1 ? titleMatches[0] : null;
  }

  const exactYear = titleMatches.find(
    (c) => parseReleaseYear(c.release_date) === film.year
  );
  if (exactYear) {
    return exactYear;
  }

  // Within one year only when there is a single matching-title candidate
  if (titleMatches.length === 1) {
    const candidateYear = parseReleaseYear(titleMatches[0].release_date);
    if (
      candidateYear !== null &&
      Math.abs(candidateYear - film.year) <= 1
    ) {
      return titleMatches[0];
    }
  }

  return null;
}

export function toUnmatchedCsv(
  unmatched: { name: string; year: number | null }[]
): string {
  const escapeCell = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const lines = ['Name,Year'];
  for (const item of unmatched) {
    lines.push(`${escapeCell(item.name)},${item.year ?? ''}`);
  }
  return lines.join('\n');
}
