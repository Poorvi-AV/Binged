import { describe, expect, it } from 'vitest';
import { formatFriendlyDate } from './date';

describe('formatFriendlyDate', () => {
  it('formats YYYY-MM-DD as "D Mon YYYY"', () => {
    expect(formatFriendlyDate('2026-12-21')).toBe('21 Dec 2026');
    expect(formatFriendlyDate('2026-01-05')).toBe('5 Jan 2026');
  });

  it('handles empty or invalid strings safely', () => {
    expect(formatFriendlyDate('')).toBe('');
    expect(formatFriendlyDate('not-a-date')).toBe('not-a-date');
  });
});
