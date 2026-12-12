import test from 'node:test';
import assert from 'node:assert/strict';
import { createJobRepository, FirestoreJobRepositoryAdapter } from '../src/services/jobRepository.js';
import { newRecord } from '../src/domain/records.js';

const draft = { company: '검증 기업', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };
const now = '2026-12-10T09:00:00.000Z';

// SDK 대역으로 저장 계층의 제어 흐름만 검사한다. 실제 Rules는 실행하지 않는다.
function fixture(initial = {}) {
  const documents = new Map(Object.entries(initial)), locks = new Map(), versions = new Map();
  const auth = { currentUser: { uid: 'account-a' } };
  const state = { writes: 0, lockWrites: 0, failure: null, afterRead: null };
  const storage = (id) => id.startsWith('lock/') ? locks : documents;
  const snapshot = (id) => { const value = structuredClone(storage(id).get(id)); return { id, exists: () => value !== undefined, data: () => structuredClone(value) }; };
  const sdk = {
    doc: (_db, ...path) => { assert.deepEqual(path.slice(0, 2), ['users', 'account-a']); assert.ok(['jobs', 'locks'].includes(path[2])); return path[2] === 'locks' ? 'lock/' + path[3] : path[3]; },
    collection: (_db, ...path) => { assert.deepEqual(path, ['users', 'account-a', 'jobs']); return path; },
    serverTimestamp: () => now,
    getDocFromServer: async (id) => { if (state.failure) throw state.failure; const value = snapshot(id); state.afterRead?.(); return value; },
    getDocsFromServer: async () => {
      if (state.failure) throw state.failure;
      const result = { docs: [...documents.keys()].map(snapshot) }; state.afterRead?.(); return result;
    },
    runTransaction: async (_db, operation) => {
      for (let retry = 0; retry < 8; retry++) {
        const pending = [], reads = new Map();
        const write = (id, value, remove = false) => pending.push(() => {
          if (remove) storage(id).delete(id); else storage(id).set(id, structuredClone(value));
          versions.set(id, (versions.get(id) ?? 0) + 1);
          if (id.startsWith('lock/')) state.lockWrites++; else state.writes++;
        });
        const result = await operation({
          get: async (id) => { reads.set(id, versions.get(id) ?? 0); const result = snapshot(id); state.afterRead?.(); return result; },
          set: (id, value) => write(id, value), delete: (id) => write(id, null, true),
        });
        if (state.failure) throw state.failure;
        if ([...reads].some(([id, version]) => (versions.get(id) ?? 0) !== version)) continue;
        pending.forEach((apply) => apply()); return result;
      }
      throw Error('SDK transaction retry exhausted');
    },
  };
  return { repository: createJobRepository({ auth, db: {}, storeSDK: sdk }, 'account-a'), documents, locks, auth, state };
}

const stored = () => newRecord(draft, 'account-a', now);

test('Adapter는 일정 CRUD를 재조회하고 오래된 수정은 거절하며 공고·할 일을 보존한다', async () => {
  const { repository, documents } = fixture();
  const created = await repository.create('job-1', { ...draft, taskAutomation: true });
  const value = { title: '1차 면접', date: '2026-12-13', time: '14:00', notes: '접속 확인' };
  await repository.update('job-1', created.revision, { type: 'eventAdd', id: 'event-1', value });
  let [loaded] = await repository.load();
  assert.deepEqual(loaded.events, [{ id: 'event-1', ...value }]);
  const edited = await repository.update('job-1', loaded.revision, { type: 'eventEdit', id: 'event-1', value: { ...value, time: '15:00' } });
  await assert.rejects(repository.update('job-1', loaded.revision, { type: 'eventRemove', id: 'event-1' }), { code: 'daeumkan/conflict' });
  [loaded] = await repository.load();
  assert.equal(loaded.events[0].time, '15:00');
  assert.deepEqual(loaded.tasks, created.tasks);
  assert.deepEqual(loaded.history, created.history);
  assert.equal(loaded.title, created.title);
  await repository.update('job-1', edited.revision, { type: 'eventRemove', id: 'event-1' });
  [loaded] = await repository.load();
  assert.deepEqual(loaded.events, []);
  assert.deepEqual(loaded.tasks, created.tasks);
  assert.equal(documents.size, 1);
  assert.equal(loaded.revision, 3);
});

test('Adapter는 SDK Snapshot과 Timestamp를 앱의 공고 기록으로 변환한다', () => {
  const repository = new FirestoreJobRepositoryAdapter({ auth: {}, db: {}, storeSDK: {} }, 'account-a');
  const timestamp = { toDate: () => new Date(now) };
  const result = repository.read({ id: 'job-1', data: () => ({ ...stored(), createdAt: timestamp, updatedAt: timestamp }) });
  assert.equal(result.id, 'job-1'); assert.equal(result.ownerId, 'account-a');
  assert.equal(result.createdAt, now); assert.equal(result.updatedAt, now);
});

test('공고 생성 후 같은 등록 요청을 재시도해도 문서와 쓰기가 늘지 않는다', async () => {
  const { repository, documents, state } = fixture();
  await repository.create('job-1', draft);
  const again = await repository.create('job-1', draft);
  assert.equal(again.id, 'job-1');
  assert.equal(documents.size, 1);
  assert.equal(state.writes, 1);
  await assert.rejects(repository.create('job-1', { ...draft, title: '다른 공고' }), { code: 'daeumkan/conflict' });
  assert.equal(documents.get('job-1').title, draft.title);
});

test('상태 변경은 이력과 revision을 함께 저장하고 같은 상태는 다시 쓰지 않는다', async () => {
  const { repository, documents, state } = fixture({ 'job-1': stored() });
  await repository.update('job-1', 0, { type: 'status', status: '지원 완료', id: 'history-1' });
  const record = documents.get('job-1');
  assert.equal(record.status, '지원 완료');
  assert.equal(record.revision, 1);
  assert.deepEqual(record.history.map(({ from, to }) => ({ from, to })), [{ from: '관심', to: '지원 완료' }]);
  await repository.update('job-1', 1, { type: 'status', status: '지원 완료', id: 'history-2' });
  assert.equal(state.writes, 1);
});

test('오래된 revision으로 수정하거나 삭제하면 저장된 기록을 보존한다', async () => {
  const record = { ...stored(), revision: 2 };
  const { repository, documents, state } = fixture({ 'job-1': record });
  await assert.rejects(repository.update('job-1', 1, { type: 'edit', value: { ...draft, title: '변경' } }), { code: 'daeumkan/conflict' });
  await assert.rejects(repository.remove('job-1', 1), { code: 'daeumkan/conflict' });
  assert.deepEqual(documents.get('job-1'), record);
  assert.equal(state.writes, 0);
});

test('저장 실패를 호출자에게 전달하고 같은 공고 ID로 재시도할 수 있다', async () => {
  const { repository, documents, state } = fixture();
  state.failure = Object.assign(new Error('offline'), { code: 'unavailable' });
  await assert.rejects(repository.create('job-1', draft), { code: 'unavailable' });
  assert.equal(documents.size, 0);
  state.failure = null;
  await repository.create('job-1', draft);
  assert.equal(documents.size, 1);
});

test('조회한 다른 소유자 데이터나 잘못된 기록을 화면에 반환하지 않는다', async () => {
  for (const invalid of [{ ...stored(), ownerId: 'account-b' }, { ...stored(), revision: -1 }]) {
    const { repository } = fixture({ 'job-1': invalid });
    assert.deepEqual(await repository.load(), []);
    assert.equal(repository.readIssues[0].id, 'job-1');
  }
});

test('로그아웃 후에는 조회와 새 쓰기 요청을 시작하지 않는다', async () => {
  const { repository, auth, state } = fixture();
  auth.currentUser = null;
  await assert.rejects(repository.load(), { code: 'daeumkan/session' });
  await assert.rejects(repository.create('job-1', draft), { code: 'daeumkan/session' });
  assert.equal(state.writes, 0);
});

test('조회 응답을 기다리는 동안 계정이 바뀌면 이전 계정의 결과를 반환하지 않는다', async () => {
  const { repository, auth, state } = fixture({ 'job-1': stored() });
  state.afterRead = () => { auth.currentUser = { uid: 'account-b' }; };
  await assert.rejects(repository.load(), { code: 'daeumkan/session' });
});

for (const operation of ['create', 'update', 'remove']) {
  test(`${operation}: 트랜잭션 조회 중 계정이 바뀌면 쓰기 전에 중단한다`, async () => {
    const { repository, auth, documents, state } = fixture(operation === 'create' ? {} : { 'job-1': stored() });
    const before = [...documents.entries()];
    state.afterRead = () => { auth.currentUser = { uid: 'account-b' }; };
    const request = operation === 'create' ? repository.create('job-1', draft)
      : operation === 'update' ? repository.update('job-1', 0, { type: 'edit', value: { ...draft, title: '변경' } })
        : repository.remove('job-1', 0);
    await assert.rejects(request, { code: 'daeumkan/session' });
    assert.equal(state.writes, 0);
    assert.deepEqual([...documents.entries()], before);
  });
}


test('Adapter는 자동 할 일과 공고를 한 번에 저장하고 상태 변경·수정·삭제 기록을 재조회한다', async () => {
  const { repository, documents, state }=fixture();
  const value={...draft,taskAutomation:true};
  const created=await repository.create('job-1',value);
  await repository.create('job-1',value);
  assert.equal(documents.size,1);assert.equal(state.writes,1);assert.equal(created.tasks.length,2);
  const id=created.tasks[0].id;
  const edited=await repository.update('job-1',0,{type:'taskEdit',id,value:{title:'실제 사용자 수정',dueDate:'2026-12-15',dueTime:'14:00'}});
  await repository.update('job-1',edited.revision,{type:'status',status:'면접',id:'h1'});
  let [loaded]=await repository.load();
  assert.equal(loaded.status,'면접');assert.equal(loaded.tasks.length,4);assert.equal(loaded.history.length,1);
  assert.equal(loaded.tasks[0].title,'실제 사용자 수정');assert.equal(loaded.tasks[0].dueTime,'14:00');
  await repository.update('job-1',loaded.revision,{type:'taskRemove',id});
  [loaded]=await repository.load();assert.equal(loaded.tasks[0].deleted,true);
  await assert.rejects(repository.update('job-1',0,{type:'taskRemove',id}),{code:'daeumkan/conflict'});
  assert.equal(documents.get('job-1').tasks[0].deleted,true);
});

test('정상 문서는 유지하고 잘못된 문서만 분리하며 수정 후 다시 불러오면 경고를 해제한다', async () => {
  const { repository, documents } = fixture({ good: stored(), bad: { ...stored(), company: 42 }, invalidDate: { ...stored(), events: [{ id: 'event-1', title: '면접', date: '2026-02-30', time: '' }] } });
  assert.deepEqual((await repository.load()).map(x => x.id), ['good']);
  assert.deepEqual(repository.readIssues.map(x => x.id), ['bad', 'invalidDate']);
  assert.equal(documents.get('bad').company, 42);
  documents.set('bad', stored()); documents.set('invalidDate', stored());
  assert.equal((await repository.load()).length, 3); assert.deepEqual(repository.readIssues, []);
});

test('서로 다른 화면의 동시 URL 등록은 저장 시점에 한 건만 허용한다', async () => {
  const { repository, documents, state } = fixture();
  const value = { ...draft, sourceUrl: 'https://example.com/jobs/1' };
  const results = await Promise.allSettled([repository.create('tab-a', value), repository.create('tab-b', value)]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal(results.find(x => x.status === 'rejected').reason.code, 'daeumkan/duplicate');
  assert.equal(documents.size, 1); assert.equal(state.writes, 1); assert.equal(state.lockWrites, 1);
  const winner = results.find(x => x.status === 'fulfilled').value;
  await repository.create(winner.id, value); assert.equal(state.writes, 1); assert.equal(state.lockWrites, 1);
});

test('기존 URL 중복과 수정 중복을 막고 삭제 뒤 같은 URL 등록은 허용한다', async () => {
  const url = 'https://example.com/jobs/legacy';
  const { repository, documents } = fixture({ legacy: { ...stored(), sourceUrl: url } });
  await assert.rejects(repository.create('duplicate', { ...draft, sourceUrl: url + '#detail' }), { code: 'daeumkan/duplicate' });
  await repository.create('other', { ...draft, sourceUrl: 'https://example.com/jobs/other' });
  await assert.rejects(repository.update('other', 0, { type: 'edit', value: { ...draft, sourceUrl: url } }), { code: 'daeumkan/duplicate' });
  assert.equal(documents.get('other').revision, 0);
  await repository.remove('legacy', 0);
  await repository.create('replacement', { ...draft, sourceUrl: url });
  assert.equal(documents.size, 2);
});
