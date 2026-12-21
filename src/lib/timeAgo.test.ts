import { describe, expect, it } from 'vitest';
import { timeAgo } from './timeAgo';

describe('timeAgo', () => {
  const now = new Date('2026-12-21T12:00:00Z');

  it('returns "just now" for less than 60 seconds', () => {
    expect(timeAgo(new Date('2026-12-21T11:59:30Z'), now)).toBe('just now');
    expect(timeAgo(new Date('2026-12-21T12:00:00Z'), now)).toBe('just now');
  });

  it('returns minutes ago under 1 hour', () => {
    expect(timeAgo(new Date('2026-12-21T11:45:00Z'), now)).toBe('15m ago');
  });

  it('returns hours ago under 24 hours', () => {
    expect(timeAgo(new Date('2026-12-21T09:00:00Z'), now)).toBe('3h ago');
  });

  it('returns days ago up to 7 days', () => {
    expect(timeAgo(new Date('2026-12-19T12:00:00Z'), now)).toBe('2d ago');
    expect(timeAgo(new Date('2026-12-14T12:00:00Z'), now)).toBe('7d ago');
  });

  it('returns a short date after 7 days', () => {
    expect(timeAgo(new Date('2026-12-10T12:00:00Z'), now)).toBe('Dec 10');
    expect(timeAgo(new Date('2025-11-05T12:00:00Z'), now)).toBe('Nov 5, 2025');
  });
});
