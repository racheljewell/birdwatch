import { describe, expect, it } from 'vitest';
import { birdFormSchema, sightingSchema } from '../lib/schemas';

describe('birdFormSchema', () => {
  it('trims names and coerces the observed count', () => {
    const result = birdFormSchema.parse({
      commonName: '  Carolina Chickadee ',
      count: '3',
      timestamp: '2026-10-29T12:00',
      notes: 'Near the feeder',
    });

    expect(result.commonName).toBe('Carolina Chickadee');
    expect(result.count).toBe(3);
  });

  it('rejects an empty name and non-positive count', () => {
    const result = birdFormSchema.safeParse({
      commonName: ' ',
      count: '0',
      timestamp: '2026-10-29T12:00',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.commonName).toContain(
        'Common name is required.',
      );
      expect(result.error.flatten().fieldErrors.count).toContain(
        'Enter at least 1 bird.',
      );
    }
  });

  it('accepts an optional http photo URL', () => {
    const result = birdFormSchema.parse({
      commonName: 'American Robin',
      count: '1',
      timestamp: '2026-10-29T12:00',
      photoUrl: 'https://example.com/robin.jpg',
    });

    expect(result.photoUrl).toBe('https://example.com/robin.jpg');
    expect(birdFormSchema.safeParse({
      commonName: 'American Robin',
      count: '1',
      timestamp: '2026-10-29T12:00',
      photoUrl: 'javascript:alert(1)',
    }).success).toBe(false);
  });
});

describe('sightingSchema', () => {
  it('defaults the count for legacy entries', () => {
    const result = sightingSchema.parse({
      id: 'legacy-entry',
      commonName: 'American Robin',
      scientificName: 'Turdus migratorius',
      family: 'Turdidae',
      timestamp: '2026-10-29T12:00',
      weather: {
        temp: 72,
        humidity: 45,
        windSpeed: 4,
        cloudCover: 10,
        latitude: 30.2672,
        longitude: -97.7431,
        source: 'open-meteo',
      },
    });

    expect(result.count).toBe(1);
  });
});
