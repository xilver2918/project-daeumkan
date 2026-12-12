import { addDays, validDate, weekDates } from './dates.js';
import { CLOSED_STATUSES } from './applicationState.js';

function activeEvents(events, jobs) {
  const activeIds = new Set(jobs.filter((job) => !CLOSED_STATUSES.has(job.status)).map((job) => job.id));
  return events.filter((event) => activeIds.has(event.jobId) && validDate(event.date));
}

export function selectScheduleEvents(events, jobs, today, selectedDate = null) {
  return activeEvents(events, jobs)
    .filter((event) => selectedDate ? event.date === selectedDate : event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99'));
}

export function scheduleDateCounts(events, jobs) {
  const counts = new Map();
  for (const event of activeEvents(events, jobs)) counts.set(event.date, (counts.get(event.date) ?? 0) + 1);
  return counts;
}

export function calendarWindow(anchor, weeks = 1) {
  if (weeks !== 1 && weeks !== 4) throw new RangeError('달력은 1주 또는 4주로 표시합니다.');
  const monday = weekDates(anchor)[0];
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(monday, index));
}
