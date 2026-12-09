import { describe, expect, it } from '@jest/globals';

import { formatIsoDay, rangeLabel, rangeWindow, toIsoDate } from '../date-range';

// Fixed local noon so no timezone offset can move the calendar day.
const TODAY = new Date(2026, 11, 10, 12, 0, 0);

describe('toIsoDate', () => {
  it('uses local calendar parts, not the UTC instant', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(toIsoDate(TODAY)).toBe('2026-12-10');
  });
});

describe('rangeWindow', () => {
  it('covers only today for the today preset', () => {
    expect(rangeWindow('today', TODAY)).toEqual({
      start_date: '2026-12-10',
      end_date: '2026-12-10',
    });
  });

  it('counts the preset inclusively, ending today', () => {
    expect(rangeWindow('7d', TODAY)).toEqual({
      start_date: '2026-12-04',
      end_date: '2026-12-10',
    });
    expect(rangeWindow('15d', TODAY)).toEqual({
      start_date: '2026-11-26',
      end_date: '2026-12-10',
    });
    expect(rangeWindow('30d', TODAY)).toEqual({
      start_date: '2026-11-11',
      end_date: '2026-12-10',
    });
  });

  it('crosses month and year boundaries correctly', () => {
    expect(rangeWindow('7d', new Date(2027, 0, 2, 9))).toEqual({
      start_date: '2026-12-27',
      end_date: '2027-01-02',
    });
  });
});

describe('rangeLabel', () => {
  it('formats a single day without a second date', () => {
    expect(rangeLabel('today', TODAY)).toBe('10 Dec 2026');
  });

  it('formats both bounds for a multi-day window', () => {
    expect(rangeLabel('7d', TODAY)).toBe('4 Dec 2026 – 10 Dec 2026');
  });

  it('falls back to the raw value for a malformed date', () => {
    expect(formatIsoDay('not-a-date')).toBe('not-a-date');
  });
});
