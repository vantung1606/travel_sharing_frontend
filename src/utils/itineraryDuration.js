const DAY_MS = 24 * 60 * 60 * 1000;

function parseDateOnly(value) {
  if (!value) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (dateOnly) {
    return Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

/**
 * Duration from start/end dates (inclusive). Title text is never used.
 * One calendar day is 1 day / 0 nights.
 */
export function getItineraryDayCount(itinerary) {
  if (!itinerary) return 1;

  let dayCount = 0;
  const start = parseDateOnly(itinerary.startDate);
  const end = parseDateOnly(itinerary.endDate);

  if (start !== null && end !== null) {
    const rangeDays = Math.round((end - start) / DAY_MS) + 1;
    if (rangeDays > 0 && rangeDays <= 365) {
      dayCount = rangeDays;
    }
  }

  if (!dayCount && itinerary.durationDays && Number(itinerary.durationDays) > 0) {
    dayCount = Math.round(Number(itinerary.durationDays));
  }

  if (!dayCount && itinerary.daysCount && Number(itinerary.daysCount) > 0) {
    dayCount = Math.round(Number(itinerary.daysCount));
  }

  const detailDays = [
    ...(itinerary.details || []),
    ...(itinerary.days || []),
  ].reduce((max, item) => Math.max(max, Number(item?.dayNumber) || 0), 0);

  return Math.max(1, dayCount, detailDays);
}

export function formatItineraryDuration(dayCount) {
  const days = Math.max(1, Math.round(Number(dayCount) || 1));
  return `${days}N${Math.max(0, days - 1)}Đ`;
}
