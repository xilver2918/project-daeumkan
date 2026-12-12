import test from 'node:test';
import assert from 'node:assert/strict';
import { addYears, todayKey } from '../src/domain/dates.js';
import { eventDateBounds, validateEvent, validStoredEvent } from '../src/domain/events.js';
import { clampCalendarMonth, clampScheduleDate } from '../src/domain/scheduleCalendar.js';
import { newRecord, reviseRecord } from '../src/domain/records.js';

const today = '2026-12-12', now = '2026-12-12T00:00:00.000Z';
const draft = { company: '일정 검증', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };
const value = { title: '면접', date: today, time: '14:00', notes: '' };

test('앞뒤 1년은 달력상의 같은 날짜를 사용하고 윤년 2월 29일은 28일로 맞춘다', () => {
  assert.deepEqual(eventDateBounds(today), { min: '2025-12-12', max: '2027-12-12' });
  assert.deepEqual(eventDateBounds('2028-02-29'), { min: '2027-02-28', max: '2029-02-28' });
  assert.equal(addYears('2027-02-28', 1), '2028-02-28');
  assert.throws(() => addYears('2027-02-30', 1), RangeError);
});

test('등록 가능 날짜의 양 끝은 허용하고 바로 바깥 날짜는 필드 오류로 안내한다', () => {
  for (const date of ['2025-12-12', today, '2027-12-12']) assert.deepEqual(validateEvent({ ...value, date }, { today }).errors, {});
  for (const date of ['2025-12-11', '2027-12-13']) assert.ok(validateEvent({ ...value, date }, { today }).errors.date);
});

test('기간 밖의 기존 기록은 읽기·메모 수정·삭제가 가능하고 새 날짜 변경은 제한한다', () => {
  const old = { id: 'old', ...value, date: '2020-01-01' };
  assert.equal(validStoredEvent(old), true);
  const record = { ...newRecord(draft, 'a', now, 'job'), id: 'job', events: [old] };
  const edited = reviseRecord(record, 0, { type: 'eventEdit', id: 'old', value: { ...old, notes: '메모 보완' } }, now);
  assert.equal(edited.events[0].notes, '메모 보완');
  assert.throws(() => reviseRecord(record, 0, { type: 'eventEdit', id: 'old', value: { ...old, date: '2020-01-02' } }, now), { code: 'daeumkan/invalid' });
  assert.equal(reviseRecord(record, 0, { type: 'eventRemove', id: 'old' }, now).events.length, 0);
});

test('저장 검사는 UTC 자정이 아닌 한국 날짜를 기준으로 제한한다', () => {
  const justAfterMidnight = '2026-12-11T15:01:00.000Z';
  assert.equal(todayKey(new Date(justAfterMidnight)), today);
  const record = { ...newRecord(draft, 'a', now, 'job'), id: 'job' };
  assert.equal(reviseRecord(record, 0, { type: 'eventAdd', id: 'last', value: { ...value, date: '2027-12-12' } }, justAfterMidnight).events.length, 1);
  assert.throws(() => reviseRecord(record, 0, { type: 'eventAdd', id: 'past', value: { ...value, date: '2025-12-11' } }, justAfterMidnight), { code: 'daeumkan/invalid' });
});

test('달력 월과 날짜 선택은 앞뒤 1년의 끝에서 더 넘어가지 않는다', () => {
  assert.equal(clampCalendarMonth('2024-01-01', today), '2025-12-01');
  assert.equal(clampCalendarMonth('2030-02-01', today), '2027-12-01');
  assert.equal(clampCalendarMonth('2026-06-15', today), '2026-06-01');
  assert.equal(clampScheduleDate('2025-12-01', today), '2025-12-12');
  assert.equal(clampScheduleDate('2027-12-31', today), '2027-12-12');
});
