import test from 'node:test';
import assert from 'node:assert/strict';
import { PreviewWorkspaceFactory } from '../src/application/WorkspaceFactory.js';
import { JobFacade } from '../src/application/JobFacade.js';
import { MemoryJobRepository } from '../src/services/MemoryJobRepository.js';

const today = '2026-12-12';
const draft = { company: '권한 검증', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };

test('미리보기의 모든 변경 요청은 저장 호출·성공 알림·데이터 및 화면 상태 변경 없이 거절된다', async () => {
  const workspace = new PreviewWorkspaceFactory(today).createWorkspace();
  await workspace.refresh();
  const before = workspace.getSnapshot();
  const original = structuredClone(before.records);
  const id = before.records[0].id;
  let writes = 0;
  for (const method of ['create', 'update', 'remove']) workspace.repository[method] = async () => { writes += 1; throw new Error('호출되면 안 되는 저장소'); };
  const notices = [];
  workspace.events.register({ update: (event) => notices.push(event) });
  const actions = ['edit', 'status', 'taskAutomation', 'task', 'taskAdd', 'taskEdit', 'taskRemove', 'eventAdd', 'eventEdit', 'eventRemove'];
  await assert.rejects(workspace.create('new-job', draft), { code: 'daeumkan/auth-required' });
  for (const type of actions) await assert.rejects(workspace.update(id, { type }, 0), { code: 'daeumkan/auth-required' });
  await assert.rejects(workspace.remove(id), { code: 'daeumkan/auth-required' });
  assert.equal(writes, 0);
  assert.deepEqual(notices, []);
  assert.equal(workspace.getSnapshot(), before);
  assert.deepEqual(workspace.getSnapshot().records, original);
  assert.throws(() => { workspace.preview = false; }, TypeError);
});

test('미리보기의 할 일 Command 실행·재시도·되돌리기는 예시 데이터에 반영되지 않는다', async () => {
  const workspace = new PreviewWorkspaceFactory(today).createWorkspace();
  await workspace.refresh();
  const original = structuredClone(workspace.getSnapshot().records);
  const task = original.flatMap((record) => record.tasks).find((item) => !item.deleted);
  const command = workspace.taskCommand(task.id);
  for (let attempt = 0; attempt < 2; attempt += 1) await assert.rejects(workspace.commands.execute(command), { code: 'daeumkan/auth-required' });
  await assert.rejects(workspace.commands.undo(command), { code: 'daeumkan/command' });
  await workspace.refresh();
  assert.deepEqual(workspace.getSnapshot().records, original);
});

test('미리보기가 아닌 작업 공간의 등록·상태·할 일·일정 변경 계약은 유지된다', async () => {
  // 회원용 Facade의 제어 흐름만 확인한다. 실제 Firestore Rules 검증과 구분한다.
  const workspace = new JobFacade(new MemoryJobRepository([], () => '2026-12-12T00:00:00.000Z'), { preview: false });
  await workspace.refresh();
  await workspace.create('job-1', { ...draft, taskAutomation: true });
  await workspace.update('job-1', { type: 'status', status: '지원 완료', id: 'h1' });
  await workspace.update('job-1', { type: 'eventAdd', id: 'event-1', value: { title: '면접', date: '2026-12-15', time: '14:00', notes: '' } });
  const task = workspace.record('job-1').tasks[0];
  const command = workspace.taskCommand(task.id);
  await workspace.commands.execute(command);
  await workspace.commands.undo(command);
  await workspace.refresh();
  assert.equal(workspace.record('job-1').status, '지원 완료');
  assert.equal(workspace.record('job-1').events.length, 1);
  assert.equal(workspace.record('job-1').tasks[0].completed, task.completed);
  await workspace.remove('job-1');
  assert.equal(workspace.getSnapshot().records.length, 0);
});
