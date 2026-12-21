import type { PersonaKey } from '../../lib/persona';
import type { StatsLogEntry } from '../../lib/stats';

function monthsAgoDate(monthsAgo: number, day = 12): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dayStr = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayStr}`;
}

function makeSampleLog(
  id: number,
  opts: {
    type: 'movie' | 'series';
    name: string;
    genres: string[];
    language: string;
    runtime: number | null;
    episodesWatched: number | null;
    rating: number | null;
    monthsAgo: number;
  }
): StatsLogEntry {
  return {
    id: `demo-${id}`,
    rating: opts.rating,
    watched_on: monthsAgoDate(opts.monthsAgo, (id % 24) + 1),
    episodes_watched: opts.episodesWatched,
    title: {
      id,
      tmdb_id: 9000 + id,
      type: opts.type,
      name: opts.name,
      genres: opts.genres,
      original_language: opts.language,
      runtime_minutes: opts.runtime,
      episode_count: opts.type === 'series' ? 12 : null,
    },
  };
}

const GENRE_POOL = [
  ['Drama', 'Thriller'],
  ['Science Fiction', 'Adventure'],
  ['Comedy', 'Animation'],
  ['Crime', 'Mystery'],
  ['Romance', 'Drama'],
  ['Documentary', 'History'],
  ['Action', 'Fantasy'],
  ['Horror', 'Thriller'],
  ['Family', 'Animation'],
  ['War', 'Drama'],
];

const LANG_POOL = ['en', 'en', 'en', 'ko', 'ja', 'ta', 'hi', 'fr'];

export function getDemoStatsLogs(demoParam: string): StatsLogEntry[] {
  if (demoParam.startsWith('persona:')) {
    const key = demoParam.slice('persona:'.length) as PersonaKey;
    return buildPersonaDemoLogs(key);
  }

  // Default ?demo=1: ~45 varied sample logs across 12 months
  return Array.from({ length: 45 }, (_, idx) => {
    const id = idx + 1;
    const isSeries = idx % 3 === 0;
    const genres = GENRE_POOL[idx % GENRE_POOL.length];
    const language = LANG_POOL[idx % LANG_POOL.length];
    const missingRuntime = idx === 4 || idx === 19 || idx === 37;

    return makeSampleLog(id, {
      type: isSeries ? 'series' : 'movie',
      name: isSeries ? `Sample Series ${id}` : `Sample Movie ${id}`,
      genres,
      language,
      runtime: missingRuntime ? null : isSeries ? 48 : 118,
      episodesWatched: isSeries ? ((idx % 10) + 3) : null,
      rating: idx % 7 === 0 ? null : 3 + ((idx % 5) * 0.5),
      monthsAgo: idx % 12,
    });
  });
}

function buildPersonaDemoLogs(key: PersonaKey): StatsLogEntry[] {
  if (key === 'newcomer') {
    return Array.from({ length: 6 }, (_, i) =>
      makeSampleLog(i + 1, {
        type: 'movie',
        name: `Starter Film ${i + 1}`,
        genres: ['Drama'],
        language: 'en',
        runtime: 110,
        episodesWatched: null,
        rating: 4,
        monthsAgo: i % 6,
      })
    );
  }

  if (key === 'marathoner') {
    return [
      ...Array.from({ length: 10 }, (_, i) =>
        makeSampleLog(i + 1, {
          type: 'series',
          name: `Long Series ${i + 1}`,
          genres: ['Drama'],
          language: 'en',
          runtime: 55,
          episodesWatched: 14,
          rating: 4.5,
          monthsAgo: i % 12,
        })
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        makeSampleLog(100 + i, {
          type: 'movie',
          name: `Short Film ${i + 1}`,
          genres: ['Drama'],
          language: 'en',
          runtime: 95,
          episodesWatched: null,
          rating: 4,
          monthsAgo: i % 5,
        })
      ),
    ];
  }

  const presetMap: Record<
    Exclude<PersonaKey, 'newcomer' | 'marathoner'>,
    { genres: string[]; lang: string }[]
  > = {
    detective: [
      { genres: ['Crime', 'Thriller'], lang: 'en' },
      { genres: ['Mystery'], lang: 'en' },
    ],
    world_builder: [
      { genres: ['Science Fiction', 'Adventure'], lang: 'en' },
      { genres: ['Fantasy'], lang: 'en' },
    ],
    romantic: [
      { genres: ['Romance', 'Drama'], lang: 'en' },
      { genres: ['Romance'], lang: 'fr' },
    ],
    laugh_track: [
      { genres: ['Comedy', 'Animation'], lang: 'en' },
      { genres: ['Family'], lang: 'en' },
    ],
    historian: [
      { genres: ['Documentary', 'History'], lang: 'en' },
      { genres: ['War', 'Drama'], lang: 'en' },
    ],
    globetrotter: [
      { genres: ['Drama'], lang: 'ko' },
      { genres: ['Action'], lang: 'ta' },
    ],
    explorer: [
      { genres: ['Action'], lang: 'en' },
      { genres: ['Horror'], lang: 'en' },
      { genres: ['Western'], lang: 'en' },
      { genres: ['Music'], lang: 'en' },
      { genres: ['Drama'], lang: 'en' },
      { genres: ['Crime'], lang: 'en' },
      { genres: ['Fantasy'], lang: 'en' },
      { genres: ['Comedy'], lang: 'en' },
      { genres: ['History'], lang: 'en' },
      { genres: ['Mystery'], lang: 'en' },
    ],
    allrounder: [
      { genres: ['Action'], lang: 'en' },
      { genres: ['Horror'], lang: 'en' },
      { genres: ['Drama'], lang: 'en' },
    ],
  };

  const pattern = presetMap[key];
  return Array.from({ length: 12 }, (_, i) => {
    const pick = pattern[i % pattern.length];
    return makeSampleLog(i + 1, {
      type: i % 4 === 0 ? 'series' : 'movie',
      name: `Sample ${i + 1}`,
      genres: pick.genres,
      language: pick.lang,
      runtime: i % 4 === 0 ? 45 : 115,
      episodesWatched: i % 4 === 0 ? 6 : null,
      rating: 4,
      monthsAgo: i % 12,
    });
  });
}
