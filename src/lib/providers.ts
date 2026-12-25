import type { TmdbRegionProviders, TmdbWatchProvider } from './tmdb';

export const DEFAULT_REGION = 'IN';
export const REGION_STORAGE_KEY = 'binged.region';

export type ProviderGroupKey = 'stream' | 'free_ads' | 'rent' | 'buy';

export interface ProviderGroup {
  key: ProviderGroupKey;
  label: string;
  providers: TmdbWatchProvider[];
}

function dedupeProviders(list: TmdbWatchProvider[]): TmdbWatchProvider[] {
  const seen = new Set<number>();
  const result: TmdbWatchProvider[] = [];
  for (const item of list) {
    if (seen.has(item.provider_id)) continue;
    seen.add(item.provider_id);
    result.push(item);
  }
  return result;
}

export function groupProviders(
  regionResult: TmdbRegionProviders | null | undefined
): ProviderGroup[] {
  if (!regionResult) {
    return [];
  }

  const candidates: {
    key: ProviderGroupKey;
    label: string;
    items: TmdbWatchProvider[];
  }[] = [
    {
      key: 'stream',
      label: 'Stream',
      items: dedupeProviders(regionResult.flatrate ?? []),
    },
    {
      key: 'free_ads',
      label: 'Free with ads',
      items: dedupeProviders([
        ...(regionResult.free ?? []),
        ...(regionResult.ads ?? []),
      ]),
    },
    {
      key: 'rent',
      label: 'Rent',
      items: dedupeProviders(regionResult.rent ?? []),
    },
    {
      key: 'buy',
      label: 'Buy',
      items: dedupeProviders(regionResult.buy ?? []),
    },
  ];

  return candidates
    .filter((group) => group.items.length > 0)
    .map((group) => ({
      key: group.key,
      label: group.label,
      providers: group.items,
    }));
}

export function isStreamable(groups: ProviderGroup[]): boolean {
  return groups.some((g) => g.key === 'stream' || g.key === 'free_ads');
}

export function getStoredRegion(): string {
  try {
    const stored = window.localStorage.getItem(REGION_STORAGE_KEY);
    if (stored && /^[A-Z]{2}$/.test(stored.trim())) {
      return stored.trim();
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_REGION;
}

export function setStoredRegion(regionCode: string): void {
  try {
    window.localStorage.setItem(REGION_STORAGE_KEY, regionCode);
  } catch {
    // Ignore storage access errors
  }
}

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

export function formatRegionName(code: string, fallbackName?: string): string {
  try {
    const formatted = regionDisplayNames?.of(code);
    if (formatted && formatted.trim().length > 0) {
      return formatted;
    }
  } catch {
    // Fall back
  }
  return fallbackName || code;
}
