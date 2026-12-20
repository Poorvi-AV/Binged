import { describe, expect, it } from 'vitest';
import {
  diffListSelection,
  formatLanguageName,
  planAutoGroups,
  validateListName,
} from './lists';

describe('validateListName', () => {
  it('rejects empty or whitespace-only names', () => {
    expect(validateListName('', [])).toEqual({
      valid: false,
      trimmed: '',
      error: 'Enter a list name.',
    });
    expect(validateListName('   ', [])).toEqual({
      valid: false,
      trimmed: '',
      error: 'Enter a list name.',
    });
  });

  it('rejects names over 40 characters', () => {
    const longName = 'a'.repeat(41);
    const result = validateListName(longName, []);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('List name must be 40 characters or less.');
  });

  it('rejects case-insensitive duplicate names', () => {
    const result = validateListName('  To Watch ', ['to watch', 'Sci-Fi']);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('You already have a list with that name.');
  });

  it('accepts valid unique names up to 40 chars', () => {
    const name40 = 'a'.repeat(40);
    expect(validateListName(` ${name40} `, ['Other'])).toEqual({
      valid: true,
      trimmed: name40,
    });
  });
});

describe('formatLanguageName', () => {
  it('formats ISO codes using Intl.DisplayNames', () => {
    expect(formatLanguageName('ta')).toBe('Tamil');
    expect(formatLanguageName('hi')).toBe('Hindi');
    expect(formatLanguageName('en')).toBe('English');
  });

  it('returns Other when language is missing', () => {
    expect(formatLanguageName(null)).toBe('Other');
    expect(formatLanguageName('')).toBe('Other');
  });
});

describe('planAutoGroups', () => {
  it('groups by first genre and puts missing genres in Other, sorted largest first', () => {
    const groups = planAutoGroups(
      [
        { id: 1, genres: ['Thriller', 'Drama'], original_language: 'en' },
        { id: 2, genres: ['Thriller'], original_language: 'ko' },
        { id: 3, genres: ['Comedy', 'Thriller'], original_language: 'en' },
        { id: 4, genres: [], original_language: 'fr' },
      ],
      'genre'
    );

    expect(groups).toEqual([
      { name: 'Thriller', kind: 'auto_genre', titleIds: [1, 2] },
      { name: 'Comedy', kind: 'auto_genre', titleIds: [3] },
      { name: 'Other', kind: 'auto_genre', titleIds: [4] },
    ]);
  });

  it('groups by language display name and puts missing language in Other', () => {
    const groups = planAutoGroups(
      [
        { id: 10, genres: ['Drama'], original_language: 'ta' },
        { id: 11, genres: ['Action'], original_language: 'ta' },
        { id: 12, genres: ['Drama'], original_language: 'hi' },
        { id: 13, genres: ['Drama'], original_language: null },
      ],
      'language'
    );

    expect(groups).toEqual([
      { name: 'Tamil', kind: 'auto_language', titleIds: [10, 11] },
      { name: 'Hindi', kind: 'auto_language', titleIds: [12] },
      { name: 'Other', kind: 'auto_language', titleIds: [13] },
    ]);
  });
});

describe('diffListSelection', () => {
  it('handles add only', () => {
    expect(diffListSelection(['a'], ['a', 'b', 'c'])).toEqual({
      toAdd: ['b', 'c'],
      toRemove: [],
    });
  });

  it('handles remove only', () => {
    expect(diffListSelection(['a', 'b'], ['a'])).toEqual({
      toAdd: [],
      toRemove: ['b'],
    });
  });

  it('handles both add and remove', () => {
    expect(diffListSelection(['a', 'b'], ['b', 'c'])).toEqual({
      toAdd: ['c'],
      toRemove: ['a'],
    });
  });

  it('handles no change', () => {
    expect(diffListSelection(['a', 'b'], ['b', 'a'])).toEqual({
      toAdd: [],
      toRemove: [],
    });
  });

  it('handles a newly staged list alongside existing lists', () => {
    expect(diffListSelection(['a'], ['a', 'staged:1'])).toEqual({
      toAdd: ['staged:1'],
      toRemove: [],
    });
  });
});
