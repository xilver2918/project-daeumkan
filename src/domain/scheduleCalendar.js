import { addDays, daysUntil, validDate, weekDates } from './dates.js';
import { CLOSED_STATUSES } from './applicationState.js';
import { eventDateBounds } from './events.js';

function activeEvents(events, jobs) {
  const activeIds = new Set(jobs.filter((job) => !CLOSED_STATUSES.has(job.status)).map((job) => job.id));
  return events.filter((event) => activeIds.has(event.jobId) && validDate(event.date));
}

export function selectScheduleEvents(events, jobs, today, selectedDate = null, month = null) {
  return activeEvents(events, jobs)
    .filter((event) => (!month || event.date.startsWith(`${month}-`)) && (selectedDate ? event.date === selectedDate : event.date >= today))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99'));
}

export function scheduleDateCounts(events, jobs) {
  const counts = new Map();
  for (const event of activeEvents(events, jobs)) counts.set(event.date, (counts.get(event.date) ?? 0) + 1);
  return counts;
}

export const CALENDAR_TAPES_LIMIT = 2;
const shorten = (text, limit) => Array.from(text).length > limit ? Array.from(text).slice(0, limit - 1).join('') + '…' : text;

export function calendarEventLabel(company, title) {
  const name = company.replace(/^\[시연용\]\s*/, '').trim();
  return `${shorten(name, 10)} · ${shorten(title.trim(), 24)}`;
}

export function calendarEventsByDate(events, jobs) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const grouped = new Map();
  for (const event of activeEvents(events, jobs).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))) {
    const day = grouped.get(event.date) ?? [];
    day.push({ ...event, company: byId.get(event.jobId).company });
    grouped.set(event.date, day);
  }
  return grouped;
}

export const UPCOMING_SCHEDULE_DAYS = 10;

export function selectUpcomingScheduleEvents(events, jobs, today) {
  const end = addDays(today, UPCOMING_SCHEDULE_DAYS);
  return selectScheduleEvents(events, jobs, today).filter((event) => event.date <= end);
}

export function shiftCalendarMonth(anchor, offset) {
  if (!validDate(anchor) || !Number.isInteger(offset)) throw new RangeError('올바른 날짜와 월 이동 값을 입력해주세요.');
  const serial = Number(anchor.slice(0, 4)) * 12 + Number(anchor.slice(5, 7)) - 1 + offset;
  const year = Math.floor(serial / 12), month = serial - year * 12 + 1;
  if (year < 1 || year > 9999) throw new RangeError('표시 가능한 연도를 벗어났어요.');
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
}

export function clampCalendarMonth(anchor, today) {
  const first = shiftCalendarMonth(anchor, 0);
  const bounds = eventDateBounds(today);
  const min = bounds.min.slice(0, 7) + '-01', max = bounds.max.slice(0, 7) + '-01';
  return first < min ? min : first > max ? max : first;
}

export function clampScheduleDate(date, today) {
  const { min, max } = eventDateBounds(today);
  return date < min ? min : date > max ? max : date;
}

export function calendarMonthDates(anchor) {
  const first = shiftCalendarMonth(anchor, 0);
  const last = addDays(shiftCalendarMonth(first, 1), -1);
  const monday = weekDates(first)[0];
  const cells = Math.ceil((daysUntil(last, monday) + 1) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => {
    const date = addDays(monday, index);
    return date.slice(0, 7) === first.slice(0, 7) ? date : null;
  });
}

export function scheduleDayCountdown(date, today) {
  const days = daysUntil(date, today);
  if (days === null) return null;
  return {
    label: days === 0 ? 'D-DAY' : days > 0 ? `D-${days}` : `D+${-days}`,
    tone: days < 0 ? 'past' : days === 0 ? 'today' : days <= 3 ? 'soon' : 'future',
    description: days === 0 ? '오늘' : days > 0 ? `오늘부터 ${days}일 남음` : `${-days}일 지난 날짜`,
  };
}
