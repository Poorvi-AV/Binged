import { describe, expect, it } from 'vitest';
import { groupProviders, isStreamable } from './providers';

describe('groupProviders', () => {
  it('returns empty array when regionResult is null or undefined', () => {
    expect(groupProviders(null)).toEqual([]);
    expect(groupProviders(undefined)).toEqual([]);
  });

  it('orders groups as Stream, Free with ads, Rent, Buy and omits empty groups', () => {
    const groups = groupProviders({
      link: 'https://www.themoviedb.org/movie/123/watch?locale=IN',
      buy: [{ provider_id: 3, provider_name: 'Apple TV', logo_path: '/a.png' }],
      flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.png' }],
      rent: [],
    });

    expect(groups.map((g) => g.key)).toEqual(['stream', 'buy']);
    expect(groups.map((g) => g.label)).toEqual(['Stream', 'Buy']);
  });

  it('merges free and ads into Free with ads and removes duplicates by provider_id', () => {
    const groups = groupProviders({
      free: [
        { provider_id: 10, provider_name: 'JioCinema', logo_path: '/j.png' },
        { provider_id: 10, provider_name: 'JioCinema', logo_path: '/j.png' },
      ],
      ads: [
        { provider_id: 10, provider_name: 'JioCinema', logo_path: '/j.png' },
        { provider_id: 20, provider_name: 'MX Player', logo_path: '/m.png' },
      ],
      rent: [
        { provider_id: 30, provider_name: 'YouTube', logo_path: '/y.png' },
        { provider_id: 30, provider_name: 'YouTube', logo_path: '/y.png' },
      ],
    });

    expect(groups).toHaveLength(2);
    expect(groups[0].key).toBe('free_ads');
    expect(groups[0].providers.map((p) => p.provider_id)).toEqual([10, 20]);
    expect(groups[1].key).toBe('rent');
    expect(groups[1].providers.map((p) => p.provider_id)).toEqual([30]);
  });

  it('handles missing fields gracefully and identifies streamable groups', () => {
    const rentOnly = groupProviders({
      rent: [{ provider_id: 2, provider_name: 'Google Play', logo_path: null }],
    });
    expect(isStreamable(rentOnly)).toBe(false);

    const stream = groupProviders({
      flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.png' }],
    });
    expect(isStreamable(stream)).toBe(true);
  });
});
