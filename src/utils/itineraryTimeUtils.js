export function normalizeHHMM(rawTime) {
  const m = String(rawTime || '').trim().match(/(\d{1,2})\s*[:hH]\s*(\d{2})/);
  if (!m) return null;
  const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getDayOccupiedTimes(tripOrDays, dayNumber, excludeId = null) {
  const occupied = new Map();
  const targetDay = Number(dayNumber) || 1;
  if (!tripOrDays) return occupied;

  const list = Array.isArray(tripOrDays)
    ? (() => {
        const dayObj = tripOrDays.find((d) => Number(d.dayNumber) === targetDay);
        return dayObj?.activities || [];
      })()
    : Array.isArray(tripOrDays.details)
      ? tripOrDays.details.filter((d) => Number(d.dayNumber) === targetDay)
      : Array.isArray(tripOrDays.days)
        ? (tripOrDays.days.find((d) => Number(d.dayNumber) === targetDay)?.activities || [])
        : [];

  for (const item of list) {
    if (excludeId != null && (String(item.id) === String(excludeId) || item.title === excludeId)) {
      continue;
    }
    const hhmm = normalizeHHMM(item.startTime || item.time);
    if (hhmm && !occupied.has(hhmm)) {
      occupied.set(hhmm, item.locationName || item.title || 'Điểm dừng đã có');
    }
  }
  return occupied;
}

export function findTimeConflict(tripOrDays, dayNumber, rawTime, excludeId = null) {
  const hhmm = normalizeHHMM(rawTime);
  if (!hhmm) return null;
  const occupied = getDayOccupiedTimes(tripOrDays, dayNumber, excludeId);
  if (!occupied.has(hhmm)) return null;
  return { hhmm, existingTitle: occupied.get(hhmm) };
}

export function suggestNextFreeTime(tripOrDays, dayNumber, preferredTime = '08:30', excludeId = null) {
  const occupied = getDayOccupiedTimes(tripOrDays, dayNumber, excludeId);
  const startHHMM = normalizeHHMM(preferredTime) || '08:30';
  const [sh, sm] = startHHMM.split(':').map(Number);
  const startMin = sh * 60 + sm;

  // Try +30m increments from preferred time up to 22:30, then 07:00..startMin
  const candidates = [];
  for (let m = startMin + 30; m <= 22 * 60 + 30; m += 30) {
    candidates.push(m);
  }
  for (let m = 7 * 60; m < startMin; m += 30) {
    candidates.push(m);
  }
  for (const totalMin of candidates) {
    const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    const slot = `${hh}:${mm}`;
    if (!occupied.has(slot)) return slot;
  }
  return startHHMM;
}

export function hasTimeOrderMismatch(activities = []) {
  if (!Array.isArray(activities) || activities.length < 2) return false;
  let prevMinutes = null;
  for (const act of activities) {
    const hhmm = normalizeHHMM(act?.time || act?.startTime);
    if (!hhmm) continue;
    const [hh, mm] = hhmm.split(':').map(Number);
    const mins = hh * 60 + mm;
    if (prevMinutes !== null && mins < prevMinutes) {
      return true;
    }
    prevMinutes = mins;
  }
  return false;
}

