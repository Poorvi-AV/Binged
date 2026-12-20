import type { CollectionKind, TitleType } from './database.types';

export const LIST_NAME_MAX_LENGTH = 40;

export const LIST_SUGGESTIONS: Record<TitleType, string[]> = {
  movie: ['To watch', 'Weekend picks', 'Comfort rewatches'],
  series: ['To watch', 'Binge next', 'Finished and loved'],
};

export interface AutoGroupableTitle {
  id: number;
  genres: string[];
  original_language: string | null;
}

export type AutoGroupMode = 'genre' | 'language';

export interface PlannedAutoGroup {
  name: string;
  kind: Extract<CollectionKind, 'auto_genre' | 'auto_language'>;
  titleIds: number[];
}

export function validateListName(
  name: string,
  existingNames: string[]
): { valid: boolean; trimmed: string; error?: string } {
  const trimmed = name.trim();

  if (trimmed.length === 0) {
    return { valid: false, trimmed, error: 'Enter a list name.' };
  }

  if (trimmed.length > LIST_NAME_MAX_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: `List name must be ${LIST_NAME_MAX_LENGTH} characters or less.`,
    };
  }

  const lower = trimmed.toLowerCase();
  const isDuplicate = existingNames.some(
    (existing) => existing.trim().toLowerCase() === lower
  );

  if (isDuplicate) {
    return {
      valid: false,
      trimmed,
      error: 'You already have a list with that name.',
    };
  }

  return { valid: true, trimmed };
}

const languageDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'language' })
    : null;

export function formatLanguageName(code: string | null | undefined): string {
  const clean = code?.trim();
  if (!clean) {
    return 'Other';
  }

  try {
    const formatted = languageDisplayNames?.of(clean);
    if (formatted && formatted.trim().length > 0) {
      // Capitalize first letter if needed
      return formatted.charAt(0).toUpperCase() + formatted.slice(1);
    }
  } catch {
    // Fall back to raw code
  }

  return clean;
}

export function planAutoGroups(
  items: AutoGroupableTitle[],
  mode: AutoGroupMode
): PlannedAutoGroup[] {
  const kind: PlannedAutoGroup['kind'] =
    mode === 'genre' ? 'auto_genre' : 'auto_language';
  const groups = new Map<string, number[]>();

  for (const item of items) {
    const groupName =
      mode === 'genre'
        ? item.genres[0]?.trim() || 'Other'
        : formatLanguageName(item.original_language);

    const existing = groups.get(groupName);
    if (existing) {
      existing.push(item.id);
    } else {
      groups.set(groupName, [item.id]);
    }
  }

  return Array.from(groups.entries())
    .map(([name, titleIds]) => ({ name, kind, titleIds }))
    .sort((a, b) => {
      if (b.titleIds.length !== a.titleIds.length) {
        return b.titleIds.length - a.titleIds.length;
      }
      return a.name.localeCompare(b.name);
    });
}

export function diffListSelection(
  initialIds: Iterable<string>,
  selectedIds: Iterable<string>
): { toAdd: string[]; toRemove: string[] } {
  const initialSet = new Set(initialIds);
  const selectedSet = new Set(selectedIds);

  const toAdd: string[] = [];
  for (const id of selectedSet) {
    if (!initialSet.has(id)) {
      toAdd.push(id);
    }
  }

  const toRemove: string[] = [];
  for (const id of initialSet) {
    if (!selectedSet.has(id)) {
      toRemove.push(id);
    }
  }

  return { toAdd, toRemove };
}

