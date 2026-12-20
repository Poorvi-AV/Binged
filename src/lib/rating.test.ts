import { describe, expect, it } from 'vitest';
import { snapRating } from './rating';

describe('snapRating', () => {
  it('clamps values below 0.5 to 0.5', () => {
    expect(snapRating(0)).toBe(0.5);
    expect(snapRating(-3)).toBe(0.5);
    expect(snapRating(0.1)).toBe(0.5);
  });

  it('clamps values above 5 to 5', () => {
    expect(snapRating(5.4)).toBe(5);
    expect(snapRating(10)).toBe(5);
  });

  it('rounds to the nearest half step', () => {
    expect(snapRating(3.24)).toBe(3);
    expect(snapRating(3.26)).toBe(3.5);
    expect(snapRating(3.74)).toBe(3.5);
    expect(snapRating(3.76)).toBe(4);
    expect(snapRating(4.5)).toBe(4.5);
  });

  it('handles non-finite numbers safely', () => {
    expect(snapRating(Number.NaN)).toBe(0.5);
    expect(snapRating(Number.POSITIVE_INFINITY)).toBe(0.5);
  });
});
