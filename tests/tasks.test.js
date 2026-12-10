import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecord, newRecord } from '../src/domain/records.js';
import { mergeGeneratedTasks, TASK_TEMPLATES, validateTask } from '../src/domain/tasks.js';
import { JobFacade } from '../src/application/JobFacade.js';
import { MemoryJobRepository } from '../src/services/MemoryJobRepository.js';

const draft = { company: '검증 기업', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };
const now = '2026-12-11T00:00:00.000Z';

test('선택한 공고에만 기한을 추측하지 않는 기본 할 일 두 개를 함께 구성한다', () => {
  const plain = newRecord(draft, 'a', now, 'job-1');
  const automatic = newRecord({ ...draft, taskAutomation: true }, 'a', now, 'job-2');
  assert.equal(plain.tasks.length, 0);
  assert.equal(automatic.tasks.length, 2);
  assert.ok(automatic.tasks.every((task) => task.dueDate === '' && task.dueTime === '' && !task.completed));
  assert.equal(checkRecord(automatic, 'a'), automatic);
  assert.notEqual(automatic.tasks[0].id, newRecord({ ...draft, taskAutomation: true }, 'a', now, 'job-3').tasks[0].id);
});

test('자동 생성 재실행은 수정·완료·삭제된 항목을 덮어쓰거나 재생성하지 않는다', () => {
  const initial = newRecord({ ...draft, taskAutomation: true }, 'a', now, 'job-1').tasks;
  const changed = initial.map((task, index) => ({ ...task, title: '직접 정한 내용', userEdited: true, completed: index === 0, deleted: index === 1 }));
  assert.equal(mergeGeneratedTasks(changed, TASK_TEMPLATES.interested, 'job-1'), changed);
});

test('고정 ID 등록 재시도는 자동 할 일을 중복 생성하지 않고 옵션 변경은 충돌로 처리한다', async () => {
  const facade = new JobFacade(new MemoryJobRepository()); await facade.refresh();
  const value = { ...draft, taskAutomation: true };
  await facade.create('job-1', value); await facade.create('job-1', value);
  assert.equal(facade.record('job-1').tasks.length, 2);
  assert.equal((await facade.repository.load()).length, 1);
  await assert.rejects(facade.create('job-1', { ...value, taskAutomation: false }), { code: 'daeumkan/conflict' });
  await assert.rejects(facade.create('job-2', { ...value, taskAutomation: 'yes' }), { code: 'daeumkan/invalid' });
});

test('잘못된 할 일의 제목·날짜·시각과 날짜 없는 시각을 거절한다', () => {
  for (const value of [
    { title: ' ' }, { title: '가'.repeat(121) }, { title: '확인', dueDate: '2026-02-30' },
    { title: '확인', dueDate: '2026-12-11', dueTime: '24:00' }, { title: '확인', dueTime: '12:00' },
  ]) assert.ok(Object.keys(validateTask(value).errors).length);
  assert.deepEqual(validateTask({ title: ' 확인 ', dueDate: '', dueTime: '' }).value, { title: '확인', dueDate: '', dueTime: '' });
});

test('기존 메타데이터 없는 할 일은 읽고 잘못된 자동 메타데이터·중복 ID는 거절한다', () => {
  const legacy = newRecord(draft, 'a', now);
  delete legacy.taskAutomation;
  legacy.tasks = [{ id: 'task-1', title: '기존 할 일', dueDate: '', dueTime: '', completed: false }];
  assert.equal(checkRecord(legacy, 'a'), legacy);
  for (const tasks of [[{ ...legacy.tasks[0], deleted: 'yes' }], [{ ...legacy.tasks[0], templateKey: 'unknown' }], [legacy.tasks[0], legacy.tasks[0]]]) {
    assert.throws(() => checkRecord({ ...legacy, tasks }, 'a'), { code: 'daeumkan/data' });
  }
});
