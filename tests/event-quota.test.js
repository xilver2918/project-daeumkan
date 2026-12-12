import test from 'node:test';
import assert from 'node:assert/strict';
import { countStoredEvents, nextEventCount, validEventQuota } from '../src/domain/eventQuota.js';
import { MemoryJobRepository } from '../src/services/MemoryJobRepository.js';
import { JobFacade } from '../src/application/JobFacade.js';
import { newRecord } from '../src/domain/records.js';

const now = '2026-12-12T00:00:00.000Z';
const draft = { company: '한도 검증', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };
const event = (id) => ({ id, title: '전형 일정', date: '2026-12-13', time: '', notes: '' });
const record = (id, count) => ({ ...newRecord(draft, 'demo', now, id), id, events: Array.from({ length: count }, (_, i) => event(id + '-event-' + i)) });

test('300개에서는 추가만 막고 수정·삭제와 기존 초과 기록의 감소를 허용한다', () => {
  assert.equal(nextEventCount(299, 1), 300);
  assert.throws(() => nextEventCount(300, 1), { code: 'daeumkan/limit' });
  assert.equal(nextEventCount(300, 0), 300); assert.equal(nextEventCount(300, -1), 299);
  assert.equal(nextEventCount(400, -100), 300);
  assert.throws(() => nextEventCount(0, -1), { code: 'daeumkan/quota-data' });
  assert.equal(validEventQuota({ count: 1, revision: 0, lastJobId: 'job-1' }), true);
  assert.equal(validEventQuota({ count: -1, revision: 0, lastJobId: '' }), false);
});

test('지난 일정과 종료 공고도 저장된 개수에 포함하고 원본을 바꾸지 않는다', () => {
  const records = [{ status: '불합격', events: [{ date: '2020-01-01' }] }, { status: '관심', events: [{ date: '2027-01-01' }] }];
  const original = structuredClone(records);
  assert.equal(countStoredEvents(records), 2); assert.deepEqual(records, original);
});

test('299개에서 두 Facade가 동시에 추가해도 한 번만 성공하고 실패가 조회를 잠그지 않는다', async () => {
  const repository = new MemoryJobRepository([record('a', 100), record('b', 100), record('c', 99), record('d', 0)], () => now);
  const first = new JobFacade(repository), second = new JobFacade(repository);
  await Promise.all([first.refresh(), second.refresh()]);
  const results = await Promise.allSettled([first.update('c', { type: 'eventAdd', id: 'last-c', value: event('last-c') }), second.update('d', { type: 'eventAdd', id: 'last-d', value: event('last-d') })]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(results.find((item) => item.status === 'rejected').reason.code, 'daeumkan/limit');
  assert.equal(repository.eventUsage.count, 300);
  assert.equal(second.getSnapshot().error, '');
});

test('한도에서도 메모 수정과 삭제는 유지하고 공고 전체 삭제가 연결된 일정만큼 여유를 복구한다', async () => {
  const repository = new MemoryJobRepository([record('a', 100), record('b', 100), record('c', 100), record('d', 0)], () => now);
  await assert.rejects(repository.update('d', 0, { type: 'eventAdd', id: 'blocked', value: event('blocked') }), { code: 'daeumkan/limit' });
  await repository.update('a', 0, { type: 'eventEdit', id: 'a-event-0', value: { ...event('a-event-0'), notes: '메모 수정' } });
  assert.equal(repository.eventUsage.count, 300);
  await repository.remove('c', 0); assert.equal(repository.eventUsage.count, 200);
  await repository.update('d', 0, { type: 'eventAdd', id: 'allowed', value: event('allowed') });
  assert.equal(repository.eventUsage.count, 201);
});
