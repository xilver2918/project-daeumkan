import test from 'node:test';
import assert from 'node:assert/strict';
import { todayKey, validDate, daysUntil, weekDates } from '../src/domain/dates.js';
import { dashboardSummary, deadlineLabel, filterJobs, isDeadlineSoon, normalizeUrl, validateJob, visibleTasks } from '../src/domain/jobs.js';
import { createDemoData } from '../src/data/demo.js';

const today = '2026-12-10';
const draft = { company: '지원 기업', title: '사무 인턴', sourceUrl: '', region: '', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };

test('한국 시간 자정 전후를 서로 다른 날짜로 계산한다', () => {
  assert.equal(todayKey(new Date('2026-12-09T14:59:59Z')), '2026-12-09');
  assert.equal(todayKey(new Date('2026-12-09T15:00:00Z')), today);
});

test('존재하지 않는 날짜를 정규화해서 저장하지 않는다', () => {
  assert.equal(validDate('2026-02-29'), false);
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(validDate('2026-13-01'), false);
  assert.equal(daysUntil('', today), null);
  assert.ok(validateJob({ ...draft, deadlineKind: 'date', deadline: '2026-02-29' }, []).errors.deadline);
});

test('미확인 마감에 임의 날짜를 넣지 않는다', () => {
  const result = validateJob({ ...draft, deadline: '2026-12-31' }, []);
  assert.equal(result.value.deadline, '');
  assert.equal(deadlineLabel(result.value, today), '마감일 미확인');
  assert.equal(isDeadlineSoon({ ...result.value, status: '관심' }, today), false);
});

test('공고 식별 쿼리를 보존하면서 같은 원문 링크의 중복을 잡는다', () => {
  assert.equal(normalizeUrl('https://example.com/job?id=123#apply'), 'https://example.com/job?id=123');
  const existing = [{ ...draft, id: 'a', sourceUrl: 'https://example.com/job?id=123' }];
  assert.ok(validateJob({ ...draft, sourceUrl: 'https://example.com/job?id=123#apply' }, existing).errors.sourceUrl);
  assert.equal(validateJob({ ...draft, sourceUrl: 'https://example.com/job?id=124' }, existing).errors.sourceUrl, undefined);
  assert.equal(validateJob({ ...draft, sourceUrl: existing[0].sourceUrl }, existing, 'a').errors.sourceUrl, undefined);
  assert.ok(validateJob({ ...draft, sourceUrl: 'javascript:alert(1)' }, []).errors.sourceUrl);
});

test('지원한 공고와 종료한 지원을 접수 마감 안내에서 제외한다', () => {
  const base = { ...draft, id: 'a', deadlineKind: 'date', deadline: '2026-12-11' };
  assert.equal(isDeadlineSoon({ ...base, status: '관심' }, today), true);
  for (const status of ['지원 완료', '면접', '최종 합격', '불합격', '지원 취소']) {
    assert.equal(isDeadlineSoon({ ...base, status }, today), false);
  }
  assert.equal(isDeadlineSoon({ ...base, status: '관심', deadline: '2026-12-09' }, today), false);
});

test('마감이 지나도 지원 상태를 자동으로 변경하지 않는다', () => {
  const job = { ...draft, deadlineKind: 'date', deadline: '2026-12-09', status: '관심' };
  assert.equal(deadlineLabel(job, today), '접수 종료');
  assert.equal(job.status, '관심');
});

test('완료한 일, 삭제된 공고, 종료한 지원의 할 일을 활성 목록에서 제외한다', () => {
  const tasks = [{ id: '1', jobId: 'active', completed: false }, { id: '2', jobId: 'closed', completed: false }, { id: '3', jobId: 'missing', completed: false }, { id: '4', jobId: 'active', completed: true }];
  assert.deepEqual(visibleTasks(tasks, [{ id: 'active', status: '면접' }, { id: 'closed', status: '불합격' }]).map((task) => task.id), ['1']);
});

test('월요일부터 일요일까지 집계하고 종료한 지원의 일정을 제외한다', () => {
  assert.deepEqual(weekDates('2026-12-13'), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  const data = createDemoData(today);
  assert.deepEqual(dashboardSummary(data.jobs, data.events, today), { active: 8, urgent: 3, events: 2 });
  data.jobs.find((job) => job.id === 'demo-4').status = '지원 취소';
  assert.equal(dashboardSummary(data.jobs, data.events, today).events, 1);
});

test('검색과 상태·지역 필터를 함께 적용하고 원본 순서를 바꾸지 않는다', () => {
  const data = createDemoData(today);
  const before = data.jobs.map((job) => job.id);
  const result = filterJobs(data.jobs, { query: '인턴', status: '관심', region: '전주', sort: 'deadline' }, today);
  assert.deepEqual(result.map((job) => job.id), ['demo-1', 'demo-11']);
  assert.deepEqual(data.jobs.map((job) => job.id), before);
});
