import { addYears, validDate } from './dates.js';
import { appError } from './errors.js';
import { CLOSED_STATUSES } from './applicationState.js';

export const EVENT_LIMIT = 100;
export const eventDateBounds = (today) => ({ min: addYears(today, -1), max: addYears(today, 1) });
export const validEventId = (id) => typeof id === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(id);
export function validateEvent(values = {}, { today, originalDate } = {}) {
  const errors = {};
  const title = typeof values.title === 'string' ? values.title.trim() : '';
  const date = values.date ?? '', time = values.time ?? '';
  const notes = typeof values.notes === 'string' ? values.notes.trim() : values.notes === undefined ? '' : null;
  if (!title || title.length > 120) errors.title = '일정명을 1~120자로 입력해주세요.';
  if (typeof date !== 'string' || !validDate(date)) errors.date = '올바른 일정 날짜를 입력해주세요.';
  else if (today && date !== originalDate) {
    const { min, max } = eventDateBounds(today);
    if (date < min || date > max) errors.date = `일정 날짜는 ${min}부터 ${max}까지 등록할 수 있어요.`;
  }
  if (typeof time !== 'string' || (time !== '' && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time))) errors.time = '올바른 시간을 입력해주세요.';
  if (notes === null || notes.length > 2000) errors.notes = '일정 메모는 2,000자 이내로 입력해주세요.';
  return { errors, value: { title, date, time, notes: notes ?? '' } };
}
export function eventFields(value, policy) {
  const result = validateEvent(value, policy);
  if (Object.keys(result.errors).length) throw appError('daeumkan/invalid', Object.values(result.errors)[0]);
  return result.value;
}
export function validStoredEvent(event) {
  return !!event && validEventId(event.id) && ['title', 'date', 'time'].every((key) => typeof event[key] === 'string')
    && Object.keys(validateEvent(event).errors).length === 0;
}

// 종료 시각이 없는 일정이므로 같은 날짜·시작 시각만 안내한다.
export function eventConflicts(candidate, events, jobs, excluded = {}) {
  if (!validDate(candidate.date) || !candidate.time) return [];
  const active = new Set(jobs.filter((job) => !CLOSED_STATUSES.has(job.status)).map((job) => job.id));
  return events.filter((event) => active.has(event.jobId) && event.date === candidate.date && event.time === candidate.time
    && !(event.id === excluded.id && event.jobId === excluded.jobId));
}
