import { describe, expect, it } from 'vitest';
import {
  cleanReviewText,
  mergeLetterboxdExports,
  normalizeTitleName,
  parseHalfStepRating,
  parseLocalDate,
  pickBestTmdbMovieMatch,
} from './letterboxdImport';
import type { TmdbMovieSummary } from './tmdb';

describe('normalizeTitleName', () => {
  it('lowercases, strips accents and punctuation, and collapses spaces', () => {
    expect(normalizeTitleName('Amélie')).toBe('amelie');
    expect(normalizeTitleName('I, Daniel Blake')).toBe('i daniel blake');
    expect(normalizeTitleName("C'est   la vie!")).toBe('c est la vie');
  });
});

describe('parseLocalDate', () => {
  it('parses valid YYYY-MM-DD dates as local strings without UTC shift', () => {
    expect(parseLocalDate('2026-10-11')).toBe('2026-10-11');
    expect(parseLocalDate('2026-02-30')).toBeNull();
    expect(parseLocalDate('10/11/2026')).toBeNull();
  });
});

describe('parseHalfStepRating', () => {
  it('accepts 0.5 to 5 in half steps and rejects invalid ratings', () => {
    expect(parseHalfStepRating('4.5')).toBe(4.5);
    expect(parseHalfStepRating('0.5')).toBe(0.5);
    expect(parseHalfStepRating('5')).toBe(5);
    expect(parseHalfStepRating('0')).toBeNull();
    expect(parseHalfStepRating('5.5')).toBeNull();
    expect(parseHalfStepRating('3.3')).toBeNull();
    expect(parseHalfStepRating('')).toBeNull();
  });
});

describe('cleanReviewText', () => {
  it('strips HTML tags, collapses whitespace, and truncates to 500 chars', () => {
    expect(cleanReviewText('<p>Hello <b>world</b>!</p>  <br> Nice.')).toEqual({
      text: 'Hello world ! Nice.',
      truncated: false,
    });

    const long = `<p>${'a'.repeat(520)}</p>`;
    const res = cleanReviewText(long);
    expect(res.truncated).toBe(true);
    expect(res.text?.length).toBe(500);
  });
});

describe('mergeLetterboxdExports', () => {
  it('merges watched, diary, ratings, reviews, and watchlist with precedence and rewatch deduplication', () => {
    const result = mergeLetterboxdExports(
      {
        watched: [
          { Date: '2026-10-12', Name: 'Amélie', Year: '2001' },
          { Date: '2026-11-15', Name: "C'est la vie!", Year: '2017' },
        ],
        diary: [
          {
            Date: '2026-10-01',
            Name: 'Amélie',
            Year: '2001',
            Rating: '4',
            'Watched Date': '2026-09-30',
          },
          {
            Date: '2026-10-12',
            Name: 'Amélie',
            Year: '2001',
            Rating: '4.5',
            Rewatch: 'Yes',
            'Watched Date': '2026-10-11',
          },
        ],
        ratings: [
          { Date: '2026-10-12', Name: 'Amélie', Year: '2001', Rating: '3.5' },
          { Date: '2026-11-15', Name: "C'est la vie!", Year: '2017', Rating: '3.5' },
        ],
        reviews: [
          {
            Date: '2026-10-12',
            Name: 'Amélie',
            Year: '2001',
            Review: '<p>Charming</p>',
            'Watched Date': '2026-10-11',
          },
        ],
        watchlist: [
          { Date: '2026-12-01', Name: 'Portrait of a Lady on Fire', Year: '2019' },
        ],
      },
      '2026-12-25'
    );

    expect(result.films).toHaveLength(2);
    const amelie = result.films.find((f) => f.name === 'Amélie');
    expect(amelie).toEqual({
      key: 'amelie::2001',
      name: 'Amélie',
      year: 2001,
      watchedOn: '2026-10-11', // diary Watched Date over watched.csv Date
      rating: 4.5, // latest diary rating over ratings.csv
      review: 'Charming',
    });

    const cest = result.films.find((f) => f.name === "C'est la vie!");
    expect(cest).toEqual({
      key: 'c est la vie::2017',
      name: "C'est la vie!",
      year: 2017,
      watchedOn: '2026-11-15', // watched.csv Date when missing from diary
      rating: 3.5, // ratings.csv fallback
      review: null,
    });
    expect(result.watchlist).toHaveLength(1);
  });
});

describe('pickBestTmdbMovieMatch', () => {
  const makeCandidate = (
    id: number,
    title: string,
    release_date: string
  ): TmdbMovieSummary => ({
    id,
    title,
    poster_path: null,
    backdrop_path: null,
    overview: '',
    release_date,
    vote_average: 7,
    original_language: 'en',
  });

  it('matches exact normalized title and exact year, or within 1 year for single candidate', () => {
    const exact = pickBestTmdbMovieMatch(
      { name: 'Amélie', year: 2001 },
      [makeCandidate(194, 'Amélie', '2001-04-25')]
    );
    expect(exact?.id).toBe(194);

    const offByOne = pickBestTmdbMovieMatch(
      { name: 'I, Daniel Blake', year: 2016 },
      [makeCandidate(374473, 'I, Daniel Blake', '2017-01-05')]
    );
    expect(offByOne?.id).toBe(374473);

    const mismatch = pickBestTmdbMovieMatch(
      { name: 'Dune', year: 2021 },
      [makeCandidate(841, 'Dune', '1984-12-14')]
    );
    expect(mismatch).toBeNull();
  });
});
