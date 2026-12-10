import test from 'node:test';
import assert from 'node:assert/strict';
import { ApplicationProgress, STATUSES } from '../src/domain/applicationState.js';
import { DeadlineFirstStrategy, JobOrdering, RecentFirstStrategy } from '../src/domain/jobOrdering.js';

const today = '2026-12-10';
const deadline = { deadlineKind: 'date', deadline: '2026-12-11' };
const tasks = [{ id: 'todo', completed: false }, { id: 'done', completed: true }];

test('State Context의 상태를 바꾸면 마감 안내·집계·할 일 정책도 바뀐다', () => {
  const progress = new ApplicationProgress('관심');
  assert.equal(progress.deadlineSoon(deadline, today), true);
  assert.equal(progress.countsInProgress(), false);
  assert.deepEqual(progress.visibleTasks(tasks).map((task) => task.id), ['todo']);
  progress.changeTo('면접');
  assert.equal(progress.deadlineSoon(deadline, today), false);
  assert.equal(progress.countsInProgress(), true);
  progress.changeTo('불합격');
  assert.equal(progress.isActive(), false);
  assert.deepEqual(progress.visibleTasks(tasks), []);
  progress.changeTo('지원 완료');
  assert.equal(progress.isActive(), true);
  assert.equal(progress.countsInProgress(), true);
  assert.equal(progress.status, '지원 완료');
});

test('같은 상태는 전환하지 않고 잘못된 상태는 기존 상태를 보존한다', () => {
  const progress = new ApplicationProgress('관심');
  assert.equal(progress.changeTo('관심'), false);
  assert.throws(() => progress.changeTo('알 수 없음'), { code: 'daeumkan/invalid' });
  assert.equal(progress.status, '관심');
});

test('모든 지원 단계에서 관심 상태만 마감을 안내하고 세 종료 상태를 제외한다', () => {
  for (const status of STATUSES) {
    const progress = new ApplicationProgress(status);
    assert.equal(progress.deadlineSoon(deadline, today), status === '관심');
    assert.equal(progress.isActive(), !['최종 합격', '불합격', '지원 취소'].includes(status));
    assert.equal(progress.countsInProgress(), !['관심', '최종 합격', '불합격', '지원 취소'].includes(status));
  }
});

test('정렬 Context의 전략 교체가 원본과 지원 상태를 변경하지 않는다', () => {
  const jobs = [
    { id: 'older', status: '관심', ...deadline, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'newer', status: '관심', ...deadline, deadline: '2026-12-15', createdAt: '2026-12-10T00:00:00Z' },
  ];
  const before = structuredClone(jobs);
  const ordering = new JobOrdering(new RecentFirstStrategy());
  assert.deepEqual(ordering.sort(jobs, today).map((job) => job.id), ['newer', 'older']);
  ordering.setStrategy(new DeadlineFirstStrategy());
  assert.deepEqual(ordering.sort(jobs, today).map((job) => job.id), ['older', 'newer']);
  assert.deepEqual(jobs, before);
});

test('마감순은 날짜 미정·기한 경과·종료 공고를 뒤로 보내고 동률이면 최근순이다', () => {
  const base = { ...deadline, status: '관심', createdAt: '2026-12-10T00:00:00Z' };
  const jobs = [
    { ...base, id: 'unknown', deadlineKind: 'unknown', deadline: '' },
    { ...base, id: 'expired', deadline: '2026-12-09', createdAt: '2026-12-09T00:00:00Z' },
    { ...base, id: 'closed', status: '불합격', createdAt: '2026-12-08T00:00:00Z' },
    { ...base, id: 'same-old', createdAt: '2026-12-01T00:00:00Z' },
    { ...base, id: 'same-new' },
  ];
  assert.deepEqual(new DeadlineFirstStrategy().sort(jobs, today).map((job) => job.id), ['same-new', 'same-old', 'unknown', 'expired', 'closed']);
});
