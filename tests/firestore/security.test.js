import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { FirestoreJobRepositoryAdapter } from '../../src/services/jobRepository.js';
import { newRecord } from '../../src/domain/records.js';
import { eventDateBounds } from '../../src/domain/events.js';
import { addDays, todayKey } from '../../src/domain/dates.js';

const require = createRequire(process.env.DAEUMKAN_RULES_TOOLS ? resolve(process.env.DAEUMKAN_RULES_TOOLS, 'package.json') : import.meta.url);
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const sdk = require('firebase/firestore');

const owner = 'owner-a', other = 'owner-b', projectId = 'demo-daeumkan-tests';
const draft = { company: '에뮬레이터 검증', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '', taskAutomation: true };
const now = '2026-12-11T00:00:00.000Z';
let environment;
before(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('실제 서버 대신 npm run test:rules 로 에뮬레이터를 실행해주세요.');
  environment = await initializeTestEnvironment({ projectId, firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } });
});
beforeEach(async () => environment.clearFirestore());
after(async () => environment?.cleanup());
const db = (uid = owner) => (uid ? environment.authenticatedContext(uid) : environment.unauthenticatedContext()).firestore();
const reference = (database, id = 'job-1') => sdk.doc(database, 'users', owner, 'jobs', id);
const createValue = (id = 'job-1') => ({ ...newRecord(draft, owner, now, id), createdAt: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp() });
const repository = (database) => new FirestoreJobRepositoryAdapter({ auth: { currentUser: { uid: owner } }, db: database, storeSDK: sdk }, owner);

test('실제 규칙에서 Adapter 공고·자동 항목 원자 저장, 할 일 CRUD·상태 변경·재조회·삭제가 허용된다', async () => {
  const adapter = repository(db());
  let record = await assertSucceeds(adapter.create('job-1', draft));
  await assertSucceeds(adapter.create('job-1', draft));
  record = await adapter.update('job-1', record.revision, { type: 'taskEdit', id: record.tasks[0].id, value: { title: '수정한 준비', dueDate: '2026-12-15', dueTime: '14:00' } });
  record = await adapter.update('job-1', record.revision, { type: 'taskRemove', id: record.tasks[1].id });
  record = await adapter.update('job-1', record.revision, { type: 'status', status: '면접', id: 'h1' });
  record = await adapter.update('job-1', record.revision, { type: 'taskAdd', id: 'manual-1', value: { title: '직접 준비', dueDate: '', dueTime: '' } });
  record = await adapter.update('job-1', record.revision, { type: 'task', id: 'manual-1', expected: false });
  record = await adapter.update('job-1', record.revision, { type: 'taskRemove', id: 'manual-1' });
  record = await adapter.update('job-1', record.revision, { type: 'status', status: '관심', id: 'h2' });
  const [loaded] = await adapter.load();
  assert.equal(loaded.tasks.length, 4); assert.equal(loaded.tasks[0].dueTime, '14:00');
  assert.equal(loaded.tasks[1].deleted, true); assert.equal(loaded.history.length, 2);
  await assertSucceeds(adapter.remove('job-1', record.revision)); assert.deepEqual(await adapter.load(), []);
});

test('자동 생성 선택 해제·기존 형식 공고 등록과 이후 자동 생성 켜기가 허용된다', async () => {
  const database = db();
  const legacy = { ...newRecord({ ...draft, taskAutomation: false }, owner, now), createdAt: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp() };
  delete legacy.taskAutomation;
  await assertSucceeds(sdk.setDoc(reference(database), legacy));
  const adapter = repository(database);
  const record = await adapter.update('job-1', 0, { type: 'taskAutomation', enabled: true });
  assert.equal(record.tasks.length, 2);
});

for (const uid of [null, other]) {
  test(`${uid ?? '비로그인'}의 소유자 단건·목록 읽기와 생성·수정·삭제를 모두 거절한다`, async () => {
    await sdk.setDoc(reference(db()), createValue());
    const database = db(uid), target = reference(database);
    await assertFails(sdk.getDoc(target));
    await assertFails(sdk.getDocs(sdk.collection(database, 'users', owner, 'jobs')));
    await assertFails(sdk.setDoc(reference(database, 'unauthorized'), createValue('unauthorized')));
    await assertFails(sdk.updateDoc(target, { notes: '타인 변경', revision: 1, updatedAt: sdk.serverTimestamp() }));
    await assertFails(sdk.deleteDoc(target));
    assert.equal((await sdk.getDoc(reference(db()))).data().revision, 0);
  });
}

test('생성 시 소유자 위조·추가 필드·필수 필드 누락·비정상 자동 옵션을 거절한다', async () => {
  const target = reference(db());
  const missing = createValue(); delete missing.company;
  for (const value of [missing, { ...createValue(), ownerId: other }, { ...createValue(), extra: true }, { ...createValue(), taskAutomation: 'yes' }]) {
    await assertFails(sdk.setDoc(target, value));
  }
});

test('생성 시 잘못된 내부 할 일·과도한 제목·기한 없는 시각·과다 초기 항목을 거절한다', async () => {
  const base = createValue();
  const bad = [
    [{ ...base.tasks[0], title: '가'.repeat(121) }, base.tasks[1]],
    [{ ...base.tasks[0], completed: 'false' }, base.tasks[1]],
    [{ ...base.tasks[0], dueTime: '12:00' }, base.tasks[1]],
    [{ ...base.tasks[0], dueDate: 'wrong' }, base.tasks[1]],
    [{ ...base.tasks[0], extra: '알 수 없는 필드' }, base.tasks[1]],
    [{ ...base.tasks[0], id: 'other-job-task' }, base.tasks[1]],
    [...base.tasks, base.tasks[0]],
  ];
  for (const tasks of bad) await assertFails(sdk.setDoc(reference(db()), { ...base, tasks }));
});

test('수정 시 소유자·생성 시각·revision·필수 필드·스키마 보호가 유지된다', async () => {
  const target = reference(db()); await sdk.setDoc(target, createValue());
  const current = (await sdk.getDoc(target)).data();
  const missing = { ...current }; delete missing.title;
  const variants = [{ ...current, ownerId: other }, { ...current, createdAt: sdk.Timestamp.fromMillis(0) },
    { ...current, company: '가'.repeat(81) }, { ...current, revision: 3 }, { ...current, extra: true }, missing];
  for (const value of variants) await assertFails(sdk.setDoc(target, { ...value, revision: value.revision === 3 ? 3 : 1, updatedAt: sdk.serverTimestamp() }));
  assert.equal((await sdk.getDoc(target)).data().revision, 0);
});

test('수정 시 새 항목뿐 아니라 기존 할 일 내부의 잘못된 값도 거절한다', async () => {
  const target = reference(db()); await sdk.setDoc(target, createValue());
  const current = (await sdk.getDoc(target)).data();
  for (const patch of [{ title: '가'.repeat(121) }, { dueTime: '24:00', dueDate: '2026-12-15' }, { completed: 1 }, { deleted: 'yes' }, { templateKey: 'unknown' }]) {
    await assertFails(sdk.updateDoc(target, { tasks: [{ ...current.tasks[0], ...patch }, current.tasks[1]], revision: 1, updatedAt: sdk.serverTimestamp() }));
  }
});

test('한 작업의 할 일 변경 2개 한도와 전체 200개 한도를 검사한다', async () => {
  const target = reference(db()); await sdk.setDoc(target, createValue());
  const current = (await sdk.getDoc(target)).data();
  const manual = (i) => ({ id: 'manual-' + i, title: '준비', dueDate: '', dueTime: '', completed: false });
  await assertFails(sdk.updateDoc(target, { tasks: [...current.tasks, manual(1), manual(2), manual(3)], revision: 1, updatedAt: sdk.serverTimestamp() }));
  await environment.withSecurityRulesDisabled(async (context) => sdk.updateDoc(reference(context.firestore()), { tasks: Array.from({ length: 200 }, (_, i) => manual(i)) }));
  const adapter = repository(db());
  await assertSucceeds(adapter.update('job-1', 0, { type: 'taskEdit', id: 'manual-0', value: { title: '200개 중 한 항목 수정', dueDate: '', dueTime: '' } }));
  const full = (await sdk.getDoc(target)).data();
  await assertFails(sdk.updateDoc(target, { tasks: [...full.tasks, manual(201)], revision: 2, updatedAt: sdk.serverTimestamp() }));
});

test('조회하지 않는 다른 경로와 사용자 루트 문서 접근을 거절한다', async () => {
  const database = db();
  await assertFails(sdk.getDoc(sdk.doc(database, 'users', other)));
  await assertFails(sdk.setDoc(sdk.doc(database, 'unscoped', 'job-1'), { ownerId: owner }));
});

test('서로 다른 클라이언트가 같은 링크를 동시에 저장하면 한 공고만 생성된다', async () => {
  const value = { ...draft, sourceUrl: 'https://example.com/jobs/concurrent' };
  const first = repository(db()), second = repository(db());
  const results = await Promise.allSettled([first.create('tab-a', value), second.create('tab-b', value)]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(results.find((result) => result.status === 'rejected').reason.code, 'daeumkan/duplicate');
  const jobs = await first.load(); assert.equal(jobs.length, 1);
  const retry = await first.create(jobs[0].id, value); assert.equal(retry.id, jobs[0].id);
  assert.equal((await first.load()).length, 1);
});

test('링크 변경 중복은 원본을 보존하고 변경·삭제 후 URL을 다시 사용할 수 있다', async () => {
  const adapter = repository(db());
  const first = { ...draft, sourceUrl: 'https://example.com/jobs/first' };
  const second = { ...draft, sourceUrl: 'https://example.com/jobs/second' };
  await adapter.create('first', first); await adapter.create('second', second);
  await assert.rejects(adapter.update('second', 0, { type: 'edit', value: first }), { code: 'daeumkan/duplicate' });
  const edited = await adapter.update('first', 0, { type: 'edit', value: { ...first, sourceUrl: 'https://example.com/jobs/changed' } });
  await adapter.create('reuse', first);
  await adapter.remove('first', edited.revision);
  await adapter.create('after-delete', { ...first, sourceUrl: 'https://example.com/jobs/changed' });
  assert.equal((await adapter.load()).length, 3);
});

test('URL 등록·변경·삭제에서 중복 확인 revision을 함께 쓰지 않으면 거절한다', async () => {
  const database = db(), adapter = repository(database);
  await assertFails(sdk.setDoc(reference(database), { ...createValue(), sourceUrl: 'https://example.com/jobs/raw' }));
  await adapter.create('job-1', { ...draft, sourceUrl: 'https://example.com/jobs/original' });
  const target = reference(database);
  await assertFails(sdk.updateDoc(target, { sourceUrl: 'https://example.com/jobs/bypass', revision: 1, updatedAt: sdk.serverTimestamp() }));
  await assertFails(sdk.deleteDoc(target));
  assert.equal((await adapter.load())[0].revision, 0);
});

test('중복 확인 문서는 본인만 읽고 revision·시각·필드 형식을 지키며 초기화할 수 없다', async () => {
  const database = db();
  const lock = sdk.doc(database, 'users', owner, 'locks', 'jobUrls');
  await assertSucceeds(sdk.setDoc(lock, { revision: 1, updatedAt: sdk.serverTimestamp() }));
  for (const value of [{ revision: 1 }, { revision: 3 }, { revision: '2' }, { revision: 2, extra: true }]) {
    await assertFails(sdk.setDoc(lock, { ...value, updatedAt: sdk.serverTimestamp() }));
  }
  await assertSucceeds(sdk.setDoc(lock, { revision: 2, updatedAt: sdk.serverTimestamp() }));
  await assertFails(sdk.deleteDoc(lock));
  for (const uid of [null, other]) {
    const target = sdk.doc(db(uid), 'users', owner, 'locks', 'jobUrls');
    await assertFails(sdk.getDoc(target));
    await assertFails(sdk.setDoc(target, { revision: 3, updatedAt: sdk.serverTimestamp() }));
    await assertFails(sdk.deleteDoc(target));
  }
  await assertFails(sdk.setDoc(sdk.doc(database, 'users', owner, 'locks', 'unknown'), { revision: 1, updatedAt: sdk.serverTimestamp() }));
});

test('서버는 한국 날짜 앞뒤 1년의 경계는 허용하고 바깥 날짜의 직접 쓰기를 거절한다', async () => {
  const database = db(), adapter = repository(database), bounds = eventDateBounds(todayKey());
  await adapter.create('job-1', draft);
  let record = await adapter.update('job-1', 0, { type: 'eventAdd', id: 'min', value: { title: '하한 일정', date: bounds.min, time: '', notes: '' } });
  record = await adapter.update('job-1', record.revision, { type: 'eventAdd', id: 'max', value: { title: '상한 일정', date: bounds.max, time: '', notes: '' } });
  const stored = (await sdk.getDoc(reference(database))).data();
  for (const date of [addDays(bounds.min, -1), addDays(bounds.max, 1), '2026-02-30']) {
    await assertFails(sdk.updateDoc(reference(database), { events: [...stored.events, { id: 'outside', title: '범위 밖', date, time: '', notes: '' }], revision: record.revision + 1, updatedAt: sdk.serverTimestamp() }));
  }
  assert.equal((await adapter.load())[0].events.length, 2);
});

test('기간 밖의 기존 일정은 읽기·메모 수정·삭제를 유지하고 날짜 이동만 검사한다', async () => {
  const database = db(), adapter = repository(database);
  await adapter.create('job-1', draft);
  await environment.withSecurityRulesDisabled(async (context) => sdk.updateDoc(reference(context.firestore()), { events: [{ id: 'old', title: '보관 일정', date: '2020-01-01', time: '', notes: '' }] }));
  assert.equal((await adapter.load())[0].events.length, 1);
  const record = await adapter.update('job-1', 0, { type: 'eventEdit', id: 'old', value: { title: '보관 일정', date: '2020-01-01', time: '', notes: '메모 보완' } });
  await adapter.update('job-1', record.revision, { type: 'eventRemove', id: 'old' });
  assert.equal((await adapter.load())[0].events.length, 0);
});
