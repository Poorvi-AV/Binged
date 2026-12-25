import type { TitleType, WatchStatus } from './database.types';

export const REVIEW_MAX_LENGTH = 500;

export interface LogInput {
  rating: number | null;
  watchedOn: string;
  review: string;
  episodesWatched: number | null;
  status?: WatchStatus;
}

export interface LogValidationOptions {
  type: TitleType;
  episodeCount: number | null;
  today?: string;
}

export interface LogValidationErrors {
  rating?: string;
  watchedOn?: string;
  review?: string;
  episodesWatched?: string;
  status?: string;
}

export function getLocalTodayString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateLogInput(
  input: LogInput,
  options: LogValidationOptions
): { valid: boolean; errors: LogValidationErrors } {
  const errors: LogValidationErrors = {};
  const today = options.today ?? getLocalTodayString();
  const status = input.status ?? 'completed';

  if (status !== 'watching' && status !== 'completed') {
    errors.status = 'Invalid watch status.';
  } else if (options.type === 'movie' && status === 'watching') {
    errors.status = 'Only series can be marked as watching.';
  }

  if (input.rating !== null) {
    const inRange = input.rating >= 0.5 && input.rating <= 5;
    const isHalfStep = Math.round(input.rating * 2) === input.rating * 2;
    if (!Number.isFinite(input.rating) || !inRange || !isHalfStep) {
      errors.rating = 'Rating must be between 0.5 and 5 in 0.5 steps.';
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.watchedOn)) {
    errors.watchedOn = 'Enter a valid date.';
  } else if (input.watchedOn > today) {
    errors.watchedOn = 'Watched date cannot be in the future.';
  }

  if (input.review.length > REVIEW_MAX_LENGTH) {
    errors.review = `Review must be ${REVIEW_MAX_LENGTH} characters or less.`;
  }

  if (options.type === 'series') {
    const ep = input.episodesWatched;
    if (ep === null || !Number.isInteger(ep) || ep < 0) {
      errors.episodesWatched = 'Episodes watched must be 0 or more.';
    } else if (options.episodeCount !== null && ep > options.episodeCount) {
      errors.episodesWatched = `Cannot exceed ${options.episodeCount} total episodes.`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
