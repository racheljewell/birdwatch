import { describe, expect, it } from 'vitest';
import { formatDateTimeLocal, localDateTimeToUtc } from '../lib/time';

describe('timezone helpers', () => {
  it('formats a UTC date in the configured location timezone', () => {
    const date = new Date('2026-01-15T12:30:00.000Z');

    expect(formatDateTimeLocal(date, 'America/Chicago')).toBe(
      '2026-01-15T06:30',
    );
  });

  it('converts a winter local timestamp to UTC', () => {
    expect(localDateTimeToUtc('2026-01-15T06:30', 'America/Chicago')).toBe(
      '2026-01-15T12:30:00.000Z',
    );
  });

  it('accounts for daylight-saving time', () => {
    expect(localDateTimeToUtc('2026-07-15T07:00', 'America/Chicago')).toBe(
      '2026-07-15T12:00:00.000Z',
    );
  });
});
