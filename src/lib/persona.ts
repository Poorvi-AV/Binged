import { computeLogMinutes, type StatsLogEntry } from './stats';

export type PersonaKey =
  | 'newcomer'
  | 'marathoner'
  | 'detective'
  | 'world_builder'
  | 'romantic'
  | 'laugh_track'
  | 'historian'
  | 'globetrotter'
  | 'explorer'
  | 'allrounder';

export interface PersonaResult {
  key: PersonaKey;
  name: string;
  blurb: string;
  reasons: string[];
}

interface PersonaMeta {
  key: PersonaKey;
  name: string;
  blurb: string;
}

export const PERSONA_CATALOG: Record<PersonaKey, PersonaMeta> = {
  newcomer: {
    key: 'newcomer',
    name: 'The Newcomer',
    blurb: 'Just getting started. Log 10 titles to reveal your viewing character.',
  },
  marathoner: {
    key: 'marathoner',
    name: 'The Marathoner',
    blurb: 'Long arcs, late nights, and just one more episode.',
  },
  detective: {
    key: 'detective',
    name: 'The Detective',
    blurb: 'Drawn to mysteries, suspects, and tight suspense.',
  },
  world_builder: {
    key: 'world_builder',
    name: 'The World-Builder',
    blurb: 'Always looking for distant galaxies, magic systems, and grand quests.',
  },
  romantic: {
    key: 'romantic',
    name: 'The Romantic',
    blurb: 'Here for heartfelt connections, longing, and emotional drama.',
  },
  laugh_track: {
    key: 'laugh_track',
    name: 'The Laugh Track',
    blurb: 'Keeps the queue bright with comedy, animation, and feel-good stories.',
  },
  historian: {
    key: 'historian',
    name: 'The Historian',
    blurb: 'Grounded in real events, documentaries, and stories from the past.',
  },
  globetrotter: {
    key: 'globetrotter',
    name: 'The Globetrotter',
    blurb: 'Subtitles on, borders off—cinema and series from all over the world.',
  },
  explorer: {
    key: 'explorer',
    name: 'The Explorer',
    blurb: 'Curious across every corner of the catalogue without sticking to one lane.',
  },
  allrounder: {
    key: 'allrounder',
    name: 'The Allrounder',
    blurb: 'A balanced mix of genres, moods, and formats.',
  },
};

export function getPersonaMeta(keyOrName: string | null | undefined): PersonaMeta {
  if (!keyOrName) {
    return PERSONA_CATALOG.newcomer;
  }
  const normalized = keyOrName.trim().toLowerCase();
  for (const meta of Object.values(PERSONA_CATALOG)) {
    if (meta.key === normalized || meta.name.toLowerCase() === normalized) {
      return meta;
    }
  }
  return PERSONA_CATALOG.newcomer;
}

function hasAnyGenre(genres: string[], targets: Set<string>): boolean {
  for (const g of genres) {
    if (targets.has(g.trim())) return true;
  }
  return false;
}

function toPercent(count: number, total: number): number {
  return Math.round((count / total) * 100);
}

export function computePersona(logs: StatsLogEntry[]): PersonaResult {
  // Deduplicate by title id for distinct logged titles, while summing minutes across logs
  const distinctTitles = new Map<number, StatsLogEntry['title']>();
  let totalMinutes = 0;
  let seriesMinutes = 0;

  for (const log of logs) {
    const mins = computeLogMinutes(log);
    totalMinutes += mins;
    if (log.title.type === 'series') {
      seriesMinutes += mins;
    }
    if (!distinctTitles.has(log.title.id)) {
      distinctTitles.set(log.title.id, log.title);
    }
  }

  const titles = Array.from(distinctTitles.values());
  const totalTitles = titles.length;

  // 0. Fewer than 10 logged titles
  if (totalTitles < 10) {
    return {
      ...PERSONA_CATALOG.newcomer,
      reasons: [
        `You have logged ${totalTitles} ${totalTitles === 1 ? 'title' : 'titles'} so far (10 needed to unlock).`,
      ],
    };
  }

  // 1. The Marathoner: series minutes > 60% and total >= 100h (6000 min)
  if (totalMinutes >= 6000 && seriesMinutes / totalMinutes > 0.6) {
    const seriesShare = Math.round((seriesMinutes / totalMinutes) * 100);
    const totalHours = Math.round(totalMinutes / 60);
    return {
      ...PERSONA_CATALOG.marathoner,
      reasons: [
        `${seriesShare}% of your ${totalHours} hours watched is spent on series.`,
      ],
    };
  }

  const countWithGenres = (targets: string[]): number => {
    const set = new Set(targets);
    return titles.filter((t) => hasAnyGenre(t.genres, set)).length;
  };

  // 2. The Detective: Crime, Thriller, Mystery >= 35%
  const detectiveCount = countWithGenres(['Crime', 'Thriller', 'Mystery']);
  if (detectiveCount / totalTitles >= 0.35) {
    return {
      ...PERSONA_CATALOG.detective,
      reasons: [
        `${toPercent(detectiveCount, totalTitles)}% of what you watch is Crime, Thriller or Mystery.`,
      ],
    };
  }

  // 3. The World-Builder: Science Fiction, Fantasy, Adventure >= 35%
  const worldCount = countWithGenres([
    'Science Fiction',
    'Fantasy',
    'Adventure',
  ]);
  if (worldCount / totalTitles >= 0.35) {
    return {
      ...PERSONA_CATALOG.world_builder,
      reasons: [
        `${toPercent(worldCount, totalTitles)}% of your titles feature Science Fiction, Fantasy or Adventure.`,
      ],
    };
  }

  // 4. The Romantic: (Romance or Drama) >= 40% AND Romance >= 15%
  const romanceOrDramaCount = countWithGenres(['Romance', 'Drama']);
  const romanceCount = countWithGenres(['Romance']);
  if (
    romanceOrDramaCount / totalTitles >= 0.4 &&
    romanceCount / totalTitles >= 0.15
  ) {
    return {
      ...PERSONA_CATALOG.romantic,
      reasons: [
        `${toPercent(romanceOrDramaCount, totalTitles)}% of your queue is Romance or Drama, with ${toPercent(romanceCount, totalTitles)}% Romance.`,
      ],
    };
  }

  // 5. The Laugh Track: Comedy, Animation, Family >= 40%
  const laughCount = countWithGenres(['Comedy', 'Animation', 'Family']);
  if (laughCount / totalTitles >= 0.4) {
    return {
      ...PERSONA_CATALOG.laugh_track,
      reasons: [
        `${toPercent(laughCount, totalTitles)}% of what you watch is Comedy, Animation or Family.`,
      ],
    };
  }

  // 6. The Historian: Documentary, History, War >= 25%
  const historianCount = countWithGenres(['Documentary', 'History', 'War']);
  if (historianCount / totalTitles >= 0.25) {
    return {
      ...PERSONA_CATALOG.historian,
      reasons: [
        `${toPercent(historianCount, totalTitles)}% of your titles cover Documentary, History or War.`,
      ],
    };
  }

  // 7. The Globetrotter: >= 40% non-English original_language
  const nonEnglishCount = titles.filter(
    (t) =>
      typeof t.original_language === 'string' &&
      t.original_language.trim().length > 0 &&
      t.original_language.trim().toLowerCase() !== 'en'
  ).length;
  if (nonEnglishCount / totalTitles >= 0.4) {
    return {
      ...PERSONA_CATALOG.globetrotter,
      reasons: [
        `${toPercent(nonEnglishCount, totalTitles)}% of your logged titles are in languages other than English.`,
      ],
    };
  }

  // 8. The Explorer: 8 or more genres each covering >= 5% of titles
  const genreCounts = new Map<string, number>();
  for (const title of titles) {
    const seen = new Set<string>();
    for (const raw of title.genres) {
      const g = raw.trim();
      if (!g || seen.has(g)) continue;
      seen.add(g);
      genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
  }
  const qualifyingGenres = Array.from(genreCounts.values()).filter(
    (count) => count / totalTitles >= 0.05
  ).length;

  if (qualifyingGenres >= 8) {
    return {
      ...PERSONA_CATALOG.explorer,
      reasons: [
        `You watch across ${qualifyingGenres} different genres, each making up at least 5% of your library.`,
      ],
    };
  }

  // 9. Fallback: The Allrounder
  return {
    ...PERSONA_CATALOG.allrounder,
    reasons: [
      `Your ${totalTitles} logged titles span a balanced mix without leaning on a single genre.`,
    ],
  };
}
