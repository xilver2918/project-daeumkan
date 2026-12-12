import test from 'node:test';
import assert from 'node:assert/strict';
import { JobFacade } from '../src/application/JobFacade.js';
import { WorkspaceSubject } from '../src/application/WorkspaceSubject.js';
import { FirebaseWorkspaceFactory, PreviewWorkspaceFactory, WorkspaceFactory } from '../src/application/WorkspaceFactory.js';
import { MemoryJobRepository, demoRecords } from '../src/services/MemoryJobRepository.js';
import { FirestoreJobRepositoryAdapter } from '../src/services/jobRepository.js';

const today = '2026-12-10';
const draft = { company: '검증 기업', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
// 변경 계약은 회원용 Facade와 메모리 대역으로 검사하고, 미리보기 권한은 별도로 검사한다.
const workspace = () => new JobFacade(new MemoryJobRepository(demoRecords(today)), { preview: false });

test('오래된 목록을 가진 두 Facade에서도 공유 저장소의 같은 URL 등록은 한 번만 허용한다', async () => {
  const repository = new MemoryJobRepository();
  const first = new JobFacade(repository), second = new JobFacade(repository);
  await Promise.all([first.refresh(), second.refresh()]);
  const value = { ...draft, sourceUrl: 'https://example.com/jobs/shared' };
  const results = await Promise.allSettled([first.create('first', value), second.create('second', value)]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(results.find((item) => item.status === 'rejected').reason.code, 'daeumkan/duplicate');
  assert.equal((await repository.load()).length, 1);
});

test('Subject는 두 구독자에게 통지하고 같은 객체 중복 등록을 막는다', () => {
  const subject = new WorkspaceSubject();
  const events = [];
  const first = { update: (event) => events.push(`first:${event.value}`) };
  const second = { update: (event) => events.push(`second:${event.value}`) };
  const unsubscribe = subject.register(first);
  subject.register(first); subject.register(second);
  subject.notify({ value: 1 }); unsubscribe(); subject.notify({ value: 2 });
  assert.deepEqual(events, ['first:1', 'second:1', 'second:2']);
});

test('통지 도중 구독 해제는 다음 통지부터 반영하고 구독자 예외를 격리한다', () => {
  const failures = [], seen = [];
  const subject = new WorkspaceSubject((error) => failures.push(error.message));
  const second = { update: () => seen.push('second') };
  subject.register({ update() { subject.unregister(second); throw new Error('알림 실패'); } });
  subject.register(second);
  subject.notify({}); subject.notify({});
  assert.deepEqual(seen, ['second']);
  assert.deepEqual(failures, ['알림 실패', '알림 실패']);
});

test('공통 워크스페이스 생성 절차가 실제 두 하위 생성자의 저장 제품을 사용한다', async () => {
  assert.throws(() => new WorkspaceFactory().createWorkspace(), /createRepository/);
  const preview = new PreviewWorkspaceFactory(today).createWorkspace();
  const cloud = new FirebaseWorkspaceFactory({ auth: { currentUser: { uid: 'a' } }, db: {}, storeSDK: {
    collection: (_db, ...path) => { assert.deepEqual(path, ['users', 'a', 'jobs']); return path; },
    doc: (_db, ...path) => path,
    getDocFromServer: async () => ({ exists: () => false }),
    getDocsFromServer: async () => ({ docs: [] }),
  } }, 'a').createWorkspace();
  assert.ok(preview.repository instanceof MemoryJobRepository);
  assert.ok(cloud.repository instanceof FirestoreJobRepositoryAdapter);
  assert.equal(preview.preview, true); assert.equal(cloud.preview, false);
  await preview.refresh(); await cloud.refresh();
  assert.equal(preview.getSnapshot().records.length, 12);
  assert.equal(cloud.getSnapshot().records.length, 0);
});

test('미리보기 워크스페이스는 변경을 거절하고 다른 인스턴스와 조회 객체도 분리한다', async () => {
  const factory = new PreviewWorkspaceFactory(today);
  const first = factory.createWorkspace(), second = factory.createWorkspace();
  await first.refresh(); await second.refresh();
  await assert.rejects(first.create('new-job', draft), { code: 'daeumkan/auth-required' });
  first.getSnapshot().records[0].title = '화면에서만 바꾼 제목';
  await first.refresh();
  assert.equal(first.getSnapshot().records.length, 12);
  assert.equal(second.getSnapshot().records.length, 12);
  assert.notEqual(first.getSnapshot().records[0].title, '화면에서만 바꾼 제목');
  assert.notEqual(second.getSnapshot().records[0].title, '화면에서만 바꾼 제목');
});

test('Memory 저장소도 고정 ID 재시도·revision·삭제 계약을 지킨다', async () => {
  const repository = new MemoryJobRepository();
  await repository.create('new-job', draft); await repository.create('new-job', draft);
  assert.equal((await repository.load()).length, 1);
  await repository.update('new-job', 0, { type: 'status', status: '면접', id: 'h1' });
  await assert.rejects(repository.remove('new-job', 0), { code: 'daeumkan/conflict' });
  await repository.remove('new-job', 1); await repository.remove('new-job', 1);
  assert.deepEqual(await repository.load(), []);
});

test('Memory 저장소에서 읽은 객체 변경이 저장 원본을 바꾸지 않는다', async () => {
  const repository = new MemoryJobRepository(demoRecords(today));
  const records = await repository.load(); records[0].tasks[0].title = '외부 변경';
  assert.notEqual((await repository.load())[0].tasks[0].title, '외부 변경');
});

test('Facade는 저장과 데이터 반영 후 성공 이벤트를 두 구독자에게 전달한다', async () => {
  const facade = workspace(); await facade.refresh();
  const calls = [];
  for (const name of ['data', 'notice']) facade.events.register({ update(event) {
    if (event.type === 'saved') calls.push([name, event.operation, facade.getSnapshot().records.length]);
  } });
  await facade.create('new-job', draft);
  assert.deepEqual(calls, [['data', 'create', 13], ['notice', 'create', 13]]);
});

test('Facade 입력 검사 실패는 Repository 호출과 성공 이벤트를 만들지 않는다', async () => {
  const facade = workspace(); await facade.refresh();
  let calls = 0; facade.repository.create = async () => { calls += 1; };
  const success = []; facade.events.register({ update(event) { if (event.type === 'saved') success.push(event); } });
  await assert.rejects(facade.create('new-job', { ...draft, company: ' ' }), { code: 'daeumkan/invalid' });
  assert.equal(calls, 0); assert.equal(success.length, 0);
  assert.equal(facade.getSnapshot().records.length, 12);
  assert.equal(facade.getSnapshot().busy, false);
});

test('Facade에서도 같은 ID의 URL 등록 재시도는 허용하고 다른 ID의 중복 링크는 거절한다', async () => {
  const facade = workspace(); await facade.refresh();
  const value = { ...draft, sourceUrl: 'https://example.com/job?id=123' };
  await facade.create('new-job', value); await facade.create('new-job', value);
  assert.equal(facade.getSnapshot().records.length, 13);
  await assert.rejects(facade.create('other-job', value), { code: 'daeumkan/invalid' });
  assert.equal(facade.getSnapshot().records.length, 13);
});

test('Facade는 서버 저장 실패를 성공으로 알리지 않고 기존 기록을 보존한다', async () => {
  const facade = workspace(); await facade.refresh();
  const before = facade.getSnapshot().records;
  facade.repository.create = async () => { throw Object.assign(new Error('offline'), { code: 'unavailable' }); };
  const success = []; facade.events.register({ update(event) { if (event.type === 'saved') success.push(event); } });
  await assert.rejects(facade.create('new-job', draft), { code: 'unavailable' });
  assert.equal(facade.getSnapshot().records, before); assert.equal(success.length, 0);
  assert.ok(facade.getSnapshot().error); assert.equal(facade.getSnapshot().busy, false);
});

test('조회 실패도 마지막 기록을 유지하고 오류·로딩 상태를 구분한다', async () => {
  const facade = workspace(); await facade.refresh();
  const before = facade.getSnapshot().records;
  facade.repository.load = async () => { throw Object.assign(new Error('denied'), { code: 'permission-denied' }); };
  await facade.refresh();
  assert.equal(facade.getSnapshot().records, before);
  assert.equal(facade.getSnapshot().loading, false); assert.ok(facade.getSnapshot().error);
});

test('저장 진행 중 중복 요청을 거절하고 화면 제거 뒤 늦은 성공을 전달하지 않는다', async () => {
  const facade = workspace(); await facade.refresh();
  const gate = deferred();
  const create = facade.repository.create.bind(facade.repository);
  facade.repository.create = async (...args) => { await gate.promise; return create(...args); };
  const saved = []; facade.events.register({ update(event) { if (event.type === 'saved') saved.push(event); } });
  const pending = facade.create('new-job', draft);
  await assert.rejects(facade.create('other-job', draft), { code: 'daeumkan/busy' });
  facade.deactivate(); gate.resolve();
  await assert.rejects(pending, { code: 'daeumkan/session' });
  assert.equal(facade.getSnapshot().records.length, 12); assert.equal(saved.length, 0);
  await assert.rejects(facade.create('late-job', draft), { code: 'daeumkan/session' });
});

test('알림 구독자가 실패해도 저장 결과를 실패로 돌리지 않는다', async () => {
  const failures = [];
  const facade = new JobFacade(new MemoryJobRepository(), { onObserverError: (error) => failures.push(error) });
  await facade.refresh();
  facade.events.register({ update() { throw new Error('화면 알림 오류'); } });
  const record = await facade.create('new-job', draft);
  assert.equal(record.id, 'new-job'); assert.equal(facade.getSnapshot().error, '');
  assert.equal((await facade.repository.load()).length, 1); assert.ok(failures.length);
});

test('같은 상태는 revision과 성공 통지를 중복 생성하지 않는다', async () => {
  const facade = workspace(); await facade.refresh();
  const success = []; facade.events.register({ update(event) { if (event.type === 'saved') success.push(event); } });
  await facade.update('demo-1', { type: 'status', status: '관심', id: 'h1' });
  assert.equal(facade.record('demo-1').revision, 0); assert.equal(success.length, 0);
});

test('Command는 실행·되돌리기·재실행에서 같은 작업의 이전 값을 보존한다', async () => {
  const facade = workspace(); await facade.refresh();
  const command = facade.taskCommand('task-1');
  await facade.commands.execute(command);
  assert.equal(facade.record('demo-1').tasks[0].completed, true);
  await assert.rejects(facade.commands.execute(command), { code: 'daeumkan/command' });
  await facade.commands.undo(command);
  assert.equal(facade.record('demo-1').tasks[0].completed, false);
  await facade.commands.execute(command);
  assert.equal(facade.record('demo-1').tasks[0].completed, true);
  assert.equal(facade.record('demo-1').revision, 3);
});

test('실행 후 다른 수정이 있으면 Command 되돌리기가 최신 기록을 덮어쓰지 않는다', async () => {
  const facade = workspace(); await facade.refresh();
  const command = facade.taskCommand('task-1'); await facade.commands.execute(command);
  await facade.update('demo-1', { type: 'edit', value: { ...facade.record('demo-1'), notes: '이후 변경' } });
  await assert.rejects(facade.commands.undo(command), { code: 'daeumkan/conflict' });
  assert.equal(facade.record('demo-1').notes, '이후 변경');
  assert.equal(facade.record('demo-1').tasks[0].completed, true);
});

test('Command 저장 실패 뒤 같은 명령으로 재시도할 수 있다', async () => {
  const facade = workspace(); await facade.refresh();
  const command = facade.taskCommand('task-1');
  const update = facade.repository.update.bind(facade.repository);
  facade.repository.update = async () => { throw Object.assign(new Error('offline'), { code: 'unavailable' }); };
  await assert.rejects(facade.commands.execute(command), { code: 'unavailable' });
  facade.repository.update = update;
  await facade.commands.execute(command);
  assert.equal(facade.record('demo-1').tasks[0].completed, true);
});
