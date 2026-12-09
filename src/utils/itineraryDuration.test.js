import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getItineraryDayCount, formatItineraryDuration } from './itineraryDuration.js';

describe('getItineraryDayCount', () => {
  it('uses inclusive dates, not title text', () => {
    const days = getItineraryDayCount({
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      title: 'Tour 7N6Đ Đà Nẵng',
    });
    assert.equal(days, 3);
  });

  it('treats a same-day trip as 1 day', () => {
    assert.equal(getItineraryDayCount({ startDate: '2026-12-09', endDate: '2026-12-09' }), 1);
  });
});

describe('formatItineraryDuration', () => {
  it('uses 0 nights for a 1-day trip', () => {
    assert.equal(formatItineraryDuration(1), '1N0Đ');
  });

  it('formats a 3-day trip as 3N2Đ', () => {
    assert.equal(formatItineraryDuration(3), '3N2Đ');
  });
});
