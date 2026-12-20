/**
 * Clamps a numeric rating to [0.5, 5] and rounds to the nearest 0.5 step.
 */
export function snapRating(value: number): number {
  if (!Number.isFinite(value)) {
    return 0.5;
  }
  const clamped = Math.min(5, Math.max(0.5, value));
  return Math.round(clamped * 2) / 2;
}
