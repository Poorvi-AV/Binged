import { describe, expect, it } from 'vitest';
import { buildGenreShelves, type RatedLogItem } from './genreShelves';

function makeLog(
  id: number,
  genres: string[],
  rating: number | null,
  opts?: { review?: string | null; watched_on?: string }
): RatedLogItem {
  return {
    id: `log-${id}`,
    title_id: id,
    rating,
    review: opts?.review ?? null,
    watched_on: opts?.watched_on ?? '2026-12-01',
    created_at: `2026-12-01T00:00:0${id}Z`,
    title: {
      id,
      tmdb_id: 1000 + id,
      type: 'movie',
      name: `Title ${id}`,
      poster_path: null,
      backdrop_path: null,
      overview: null,
      release_year: 2024,
      runtime_minutes: 120,
      episode_count: null,
      genres,
      original_language: 'en',
      cached_at: '2026-12-01T00:00:00Z',
    },
  };
}

describe('buildGenreShelves', () => {
  it('excludes unrated logs', () => {
    const logs = [
      makeLog(1, ['Drama'], null),
      makeLog(2, ['Drama'], 4.5),
    ];
    const shelves = buildGenreShelves(logs);
    expect(shelves).toHaveLength(1);
    expect(shelves[0].items.map((i) => i.title_id)).toEqual([2]);
  });

  it('ranks by rating, then review presence, then watched_on', () => {
    const logs = [
      makeLog(1, ['Action'], 4.0, { review: null, watched_on: '2026-12-10' }),
      makeLog(2, ['Action'], 4.0, { review: 'Great!', watched_on: '2026-12-01' }),
      makeLog(3, ['Action'], 5.0, { review: null, watched_on: '2026-11-01' }),
      makeLog(4, ['Action'], 4.0, { review: 'Nice', watched_on: '2026-12-15' }),
    ];
    const shelves = buildGenreShelves(logs, { perGenre: 3 });
    expect(shelves[0].items.map((i) => i.title_id)).toEqual([3, 4, 2]);
  });

  it('never repeats a title across shelves and skips empty genres', () => {
    const logs = [
      makeLog(1, ['Drama', 'Thriller'], 5.0),
      makeLog(2, ['Drama'], 4.0),
      makeLog(3, ['Drama'], 3.5),
      makeLog(4, ['Thriller'], 4.5),
    ];
    // Drama has 3 titles, Thriller has 2 -> Drama processed first, takes 1, 2, 3.
    // Thriller then takes 4 (1 was already used in Drama).
    const shelves = buildGenreShelves(logs);
    expect(shelves.map((s) => s.genre)).toEqual(['Drama', 'Thriller']);
    expect(shelves[0].items.map((i) => i.title_id)).toEqual([1, 2, 3]);
    expect(shelves[1].items.map((i) => i.title_id)).toEqual([4]);

    // If Thriller only had title 1, Thriller would be skipped because it ends up empty
    const onlyOverlap = buildGenreShelves([
      makeLog(1, ['Drama', 'Thriller'], 5.0),
      makeLog(2, ['Drama'], 4.0),
    ]);
    expect(onlyOverlap.map((s) => s.genre)).toEqual(['Drama']);
  });

  it('respects maxGenres and alphabetical tie-breaking', () => {
    const logs = [
      makeLog(1, ['Western'], 4.0),
      makeLog(2, ['Comedy'], 4.0),
      makeLog(3, ['Action'], 4.0),
    ];
    const shelves = buildGenreShelves(logs, { maxGenres: 2 });
    expect(shelves.map((s) => s.genre)).toEqual(['Action', 'Comedy']);
  });
});
