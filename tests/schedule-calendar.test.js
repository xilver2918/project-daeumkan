import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleDateCounts, selectScheduleEvents } from '../src/domain/scheduleCalendar.js';

const jobs = [{ id: 'a', status: '관심' }, { id: 'b', status: '면접' }, { id: 'closed', status: '불합격' }];
const event = (id, jobId, date, time = '') => ({ id, jobId, date, time, title: id });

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
