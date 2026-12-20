import type { Title } from './database.types';

export interface RatedLogItem {
  id: string;
  title_id: number;
  rating: number | null;
  review: string | null;
  watched_on: string;
  created_at: string;
  title: Title;
}

export interface GenreShelf {
  genre: string;
  totalCount: number;
  items: RatedLogItem[];
}

function compareLogRank(a: RatedLogItem, b: RatedLogItem): number {
  const ratingDiff = (b.rating ?? 0) - (a.rating ?? 0);
  if (ratingDiff !== 0) return ratingDiff;

  const aHasReview = Boolean(a.review && a.review.trim().length > 0);
  const bHasReview = Boolean(b.review && b.review.trim().length > 0);
  if (aHasReview !== bHasReview) {
    return bHasReview ? 1 : -1;
  }

  if (b.watched_on !== a.watched_on) {
    return b.watched_on.localeCompare(a.watched_on);
  }

  return b.created_at.localeCompare(a.created_at);
}

export function buildGenreShelves(
  logs: RatedLogItem[],
  options?: { perGenre?: number; maxGenres?: number }
): GenreShelf[] {
  const perGenre = options?.perGenre ?? 3;
  const maxGenres = options?.maxGenres ?? 8;

  // 1. Only rated logs qualify
  const ratedLogs = logs.filter(
    (log) => typeof log.rating === 'number' && log.rating > 0
  );

  if (ratedLogs.length === 0) {
    return [];
  }

  // Group eligible logs by each genre of their title
  const byGenre = new Map<string, RatedLogItem[]>();
  for (const log of ratedLogs) {
    for (const rawGenre of log.title.genres) {
      const genre = rawGenre.trim();
      if (!genre) continue;
      const list = byGenre.get(genre);
      if (list) {
        list.push(log);
      } else {
        byGenre.set(genre, [log]);
      }
    }
  }

  // 3. Process genres from most watched titles to fewest (ties alphabetically)
  const orderedGenres = Array.from(byGenre.entries()).sort(([gA, listA], [gB, listB]) => {
    if (listB.length !== listA.length) {
      return listB.length - listA.length;
    }
    return gA.localeCompare(gB);
  });

  const usedTitleIds = new Set<number>();
  const shelves: GenreShelf[] = [];

  for (const [genre, genreLogs] of orderedGenres) {
    const sorted = [...genreLogs].sort(compareLogRank);
    const picked: RatedLogItem[] = [];

    for (const log of sorted) {
      if (usedTitleIds.has(log.title_id)) continue;
      picked.push(log);
      usedTitleIds.add(log.title_id);
      if (picked.length >= perGenre) break;
    }

    // 4. Skip genres that end up empty
    if (picked.length > 0) {
      shelves.push({
        genre,
        totalCount: genreLogs.length,
        items: picked,
      });
    }

    if (shelves.length >= maxGenres) {
      break;
    }
  }

  return shelves;
}
