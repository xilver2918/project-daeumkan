import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarMonthDates, shiftCalendarMonth, scheduleDateCounts, selectScheduleEvents, scheduleDayCountdown, selectUpcomingScheduleEvents, calendarEventLabel, calendarEventsByDate } from '../src/domain/scheduleCalendar.js';
import { addDays } from '../src/domain/dates.js';

const jobs = [{ id: 'a', status: '관심' }, { id: 'b', status: '면접' }, { id: 'closed', status: '불합격' }];
const event = (id, jobId, date, time = '') => ({ id, jobId, date, time, title: id });

test('달력 띠는 기업명을 앞에 두고 긴 기업명·일정명을 제한하며 원본 이름은 보존한다', () => {
  assert.equal(calendarEventLabel('[시연용] 온결데이터', '서류 발표'), '온결데이터 · 서류 발표');
  const label = calendarEventLabel('가'.repeat(20), '나'.repeat(50));
  assert.equal(label, '가'.repeat(9) + '… · ' + '나'.repeat(23) + '…');
  assert.equal(Array.from(calendarEventLabel('😀'.repeat(20), '면접')).length, 15);
});

test('달력 띠 자료는 날짜별 기업·일정 정보를 보존하고 시각 미정은 뒤에 표시한다', () => {
  const named = jobs.map((job) => ({ ...job, company: job.id + ' 기업' }));
  const events = [event('unknown', 'a', '2026-12-13'), event('early', 'b', '2026-12-13', '09:00'), event('closed', 'closed', '2026-12-13')];
  const before = structuredClone(events);
  const day = calendarEventsByDate(events, named).get('2026-12-13');
  assert.deepEqual(day.map((item) => [item.id, item.company]), [['early', 'b 기업'], ['unknown', 'a 기업']]);
  assert.deepEqual(events, before);
});

test('가까운 일정은 오늘부터 D-10까지 포함하고 과거·D-11 이후를 제외한다', () => {
  const events = [event('past', 'a', '2026-12-11'), event('today', 'a', '2026-12-12'), event('limit', 'b', '2026-12-22'), event('later', 'a', '2026-12-23')];
  const before = structuredClone(events);
  assert.deepEqual(selectUpcomingScheduleEvents(events, jobs, '2026-12-12').map((item) => item.id), ['today', 'limit']);
  assert.deepEqual(events, before);
});

test('가까운 일정의 10일 범위는 표시 월·선택 날짜와 독립적이며 연도 경계를 넘는다', () => {
  const events = [event('dec', 'a', '2026-12-31'), event('jan', 'b', '2027-01-07'), event('outside', 'a', '2027-01-08'), event('selected', 'a', '2027-02-01')];
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-28', '2027-02-01').map((item) => item.id), ['selected']);
  assert.deepEqual(selectUpcomingScheduleEvents(events, jobs, '2026-12-28').map((item) => item.id), ['dec', 'jan']);
  assert.deepEqual(selectUpcomingScheduleEvents(events, jobs, '2027-01-08').map((item) => item.id), ['outside']);
});

test('가까운 일정도 유효한 진행 공고만 포함하고 날짜·시각순으로 시간 미정은 뒤에 둔다', () => {
  const events = [event('unknown', 'a', '2026-12-13'), event('late', 'a', '2026-12-13', '15:00'), event('early', 'b', '2026-12-13', '09:00'), event('closed', 'closed', '2026-12-13'), event('missing', 'missing', '2026-12-13'), event('invalid', 'a', '2026-02-30')];
  assert.deepEqual(selectUpcomingScheduleEvents(events, jobs, '2026-12-12').map((item) => item.id), ['early', 'late', 'unknown']);
});

test('날짜 선택은 과거·오늘의 해당 일정만 조회하고 선택 해제는 다가오는 일정으로 돌아간다', () => {
  const events = [event('past', 'a', '2026-12-11'), event('today', 'b', '2026-12-12'), event('future', 'a', '2026-12-13')];
  const before = structuredClone(events);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12').map((item) => item.id), ['today', 'future']);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12', '2026-12-11').map((item) => item.id), ['past']);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12', '2026-12-14'), []);
  assert.deepEqual(events, before);
});

test('선택한 날의 여러 일정을 생략하지 않고 시각순으로 표시하며 시간 미정은 뒤에 둔다', () => {
  const events = [event('same-id', 'a', '2026-12-13'), event('afternoon', 'a', '2026-12-13', '15:00'), event('same-id', 'b', '2026-12-13', '09:30')];
  const result = selectScheduleEvents(events, jobs, '2026-12-12', '2026-12-13');
  assert.equal(result.length, 3);
  assert.deepEqual(result.map((item) => item.time), ['09:30', '15:00', '']);
  assert.equal(scheduleDateCounts(events, jobs).get('2026-12-13'), 3);
});

test('날짜 표시 개수와 선택 목록은 종료 공고·삭제된 공고·잘못된 날짜를 함께 제외한다', () => {
  const events = [event('active', 'a', '2026-12-13'), event('closed', 'closed', '2026-12-13'), event('missing', 'missing', '2026-12-13'), event('invalid', 'b', '2026-02-30')];
  assert.deepEqual([...scheduleDateCounts(events, jobs)], [['2026-12-13', 1]]);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12').map((item) => item.id), ['active']);
});

test('월 달력은 그달의 모든 날짜를 한 번씩 표시하고 다른 달의 자리는 비워둔다', () => {
  const cells = calendarMonthDates('2026-12-12');
  const dates = cells.filter(Boolean);
  assert.equal(cells.length, 35);
  assert.equal(cells[0], null); // 12월 1일은 화요일이다.
  assert.equal(cells[1], '2026-12-01');
  assert.equal(dates.at(-1), '2026-12-31');
  assert.equal(dates.length, 31);
  assert.equal(new Set(dates).size, 31);
  dates.slice(1).forEach((date, index) => assert.equal(date, addDays(dates[index], 1)));
  const sixRows = calendarMonthDates('2026-11-12');
  assert.equal(sixRows.length, 42);
  assert.equal(sixRows[6], '2026-11-01');
  assert.ok(sixRows.filter(Boolean).every((date) => date.startsWith('2026-11-')));
});

test('월 이동은 월말과 연도 경계에서도 다음 달을 건너뛰지 않는다', () => {
  assert.equal(shiftCalendarMonth('2027-01-31', 1), '2027-02-01');
  assert.equal(shiftCalendarMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftCalendarMonth('2027-01-01', -1), '2026-12-01');
  assert.equal(shiftCalendarMonth('2027-03-31', -1), '2027-02-01');
  assert.throws(() => shiftCalendarMonth('2027-02-30', 1), RangeError);
  assert.throws(() => shiftCalendarMonth('2027-02-01', 1.5), RangeError);
});

test('월 달력은 평년 2월의 28일과 윤년 2월의 29일을 구분한다', () => {
  const normal = calendarMonthDates('2027-02-15').filter(Boolean);
  const leap = calendarMonthDates('2028-02-15').filter(Boolean);
  assert.equal(normal.length, 28);
  assert.equal(normal.at(-1), '2027-02-28');
  assert.equal(leap.length, 29);
  assert.equal(leap.at(-1), '2028-02-29');
});

test('표시 월의 가까운 일정과 선택 날짜 조회에 다른 달의 일정을 섞지 않는다', () => {
  const events = [event('dec', 'a', '2026-12-26'), event('jan', 'b', '2027-01-04'), event('past', 'a', '2026-11-30')];
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12', null, '2026-12').map((item) => item.id), ['dec']);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12', null, '2027-01').map((item) => item.id), ['jan']);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12', '2026-11-30', '2026-11').map((item) => item.id), ['past']);
  assert.deepEqual(selectScheduleEvents(events, jobs, '2026-12-12', '2027-01-04', '2026-12'), []);
});

test('선택 날짜의 디데이는 오늘을 기준으로 미래·당일·지난 날짜를 구분한다', () => {
  assert.deepEqual(scheduleDayCountdown('2026-12-15', '2026-12-12'), { label: 'D-3', tone: 'soon', description: '오늘부터 3일 남음' });
  assert.equal(scheduleDayCountdown('2026-12-26', '2026-12-12').label, 'D-14');
  assert.equal(scheduleDayCountdown('2026-12-26', '2026-12-12').tone, 'future');
  assert.deepEqual(scheduleDayCountdown('2026-12-12', '2026-12-12'), { label: 'D-DAY', tone: 'today', description: '오늘' });
  assert.deepEqual(scheduleDayCountdown('2026-12-10', '2026-12-12'), { label: 'D+2', tone: 'past', description: '2일 지난 날짜' });
});

test('디데이는 연도·윤년 경계의 실제 일수를 계산하고 잘못된 날짜에는 표시하지 않는다', () => {
  assert.equal(scheduleDayCountdown('2027-01-01', '2026-12-31').label, 'D-1');
  assert.equal(scheduleDayCountdown('2028-03-01', '2028-02-28').label, 'D-2');
  assert.equal(scheduleDayCountdown('2027-03-01', '2027-02-28').label, 'D-1');
  assert.equal(scheduleDayCountdown('2027-02-29', '2027-02-28'), null);
  assert.equal(scheduleDayCountdown('2027-02-28', ''), null);
});
