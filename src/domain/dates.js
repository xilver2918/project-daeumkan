const DAY_MS = 86_400_000;

export function todayKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(value, offset) {
  if (!validDate(value)) throw new Error('올바른 날짜가 아닙니다.');
  return new Date(new Date(`${value}T00:00:00Z`).valueOf() + offset * DAY_MS).toISOString().slice(0, 10);
}

export function daysUntil(value, today) {
  if (!validDate(value) || !validDate(today)) return null;
  return Math.round((new Date(`${value}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / DAY_MS);
}

export function weekDates(today) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const monday = addDays(today, -(weekday === 0 ? 6 : weekday - 1));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function shortDate(value) {
  return validDate(value) ? value.slice(5).replace('-', '.') : '날짜 미정';
}

export function longDate(value) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
  }).format(new Date(`${value}T00:00:00Z`));
}
