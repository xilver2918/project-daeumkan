import test from 'node:test';
import assert from 'node:assert/strict';
import { ActionChangeHandler, RecordChangeHandler } from '../src/domain/recordChanges/RecordChangeHandler.js';
import { CLOSED_JOB_MESSAGE } from '../src/domain/recordChanges/ClosedJobPolicyHandler.js';
import { newRecord, reviseRecord } from '../src/domain/records.js';

const now = '2026-12-13T00:00:00.000Z';
const draft = { company: '검증 기업', title: '운영 인턴', sourceUrl: '', region: '전주', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };
const initial = (id) => ({ ...newRecord(draft, 'a', now, id), id });

test('책임 연쇄는 연결 순서대로 전달하고 처음 담당한 처리자에서 멈춘다', () => {
  const seen = [];
  class Handler extends ActionChangeHandler {
    constructor(name, types) { super(types); this.name = name; }
    handle(request) { seen.push(this.name); return super.handle(request); }
    apply(request) { return { ...request, handledBy: this.name }; }
  }
  const first = new Handler('정보', ['edit']);
  first.setNext(new Handler('상태', ['status'])).setNext(new Handler('할 일', ['taskAdd'])).setNext(new Handler('후속', ['taskAdd']));
  const request = { action: { type: 'taskAdd' } };
  assert.equal(first.handle(request).handledBy, '할 일');
  assert.deepEqual(seen, ['정보', '상태', '할 일']);
  assert.deepEqual(request, { action: { type: 'taskAdd' } });
});

test('담당자가 없는 요청은 거절하고 담당자의 오류를 뒤 처리자로 넘겨 숨기지 않는다', () => {
  let fallbackCalls = 0;
  class FailingHandler extends ActionChangeHandler {
    constructor() { super(['fail']); }
    apply() { throw new Error('처리 실패'); }
  }
  class Fallback extends ActionChangeHandler {
    constructor() { super(['fail']); }
    apply() { fallbackCalls++; }
  }
  const first = new FailingHandler();
  first.setNext(new Fallback());
  assert.throws(() => first.handle({ action: { type: 'unknown' } }), { code: 'daeumkan/invalid' });
  assert.throws(() => first.handle({ action: { type: 'fail' } }), /처리 실패/);
  assert.equal(fallbackCalls, 0);
});

test('실제 변경 연쇄는 여러 공고의 정보·상태·할 일·일정 요청을 섞어도 기록을 공유하지 않는다', () => {
  const a = initial('job-a'), b = initial('job-b');
  const edited = reviseRecord(a, 0, { type: 'edit', value: { ...draft, notes: '수정한 메모' } }, now);
  const progressed = reviseRecord(b, 0, { type: 'status', status: '지원 완료', id: 'history-b' }, now);
  const withTask = reviseRecord(edited, 1, { type: 'taskAdd', id: 'task-a', value: { title: '준비', dueDate: '', dueTime: '' } }, now);
  const withEvent = reviseRecord(progressed, 1, { type: 'eventAdd', id: 'event-b', value: { title: '면접', date: '2026-12-14', time: '', notes: '' } }, now);
  assert.equal(withTask.notes, '수정한 메모');
  assert.equal(withTask.tasks[0].id, 'task-a');
  assert.deepEqual(withTask.events, []);
  assert.deepEqual(withTask.history, []);
  assert.equal(withEvent.status, '지원 완료');
  assert.equal(withEvent.history[0].id, 'history-b');
  assert.equal(withEvent.events[0].id, 'event-b');
  assert.deepEqual(withEvent.tasks, []);
  assert.equal(withTask.revision, 2);
  assert.equal(withEvent.revision, 2);
  assert.deepEqual(a, initial('job-a'));
  assert.deepEqual(b, initial('job-b'));
});

test('공통 revision 검사는 처리보다 먼저 실행하고 무변경 재시도는 시각·순번을 유지한다', () => {
  const record = initial('job-1');
  const invalidDate = { type: 'eventAdd', id: 'event-1', value: { title: '면접', date: '2099-01-01', time: '' } };
  assert.throws(() => reviseRecord(record, 1, invalidDate, now), { code: 'daeumkan/conflict' });
  assert.equal(reviseRecord(record, 0, { type: 'status', status: '관심', id: 'unused' }, '2026-12-14T00:00:00.000Z'), record);
  assert.equal(reviseRecord(record, 0, { type: 'taskAutomation', enabled: false }, now), record);
  assert.throws(() => reviseRecord(record, 0, { type: 'unknown' }, now), { code: 'daeumkan/invalid' });
  assert.equal(record.revision, 0);
  assert.equal(record.updatedAt, now);
});

const taskValue = { title: '준비', dueDate: '', dueTime: '' };
const eventValue = { title: '면접', date: '2026-12-14', time: '', notes: '' };
function closedJob() {
  let record = initial('job-closed');
  record = reviseRecord(record, 0, { type: 'taskAdd', id: 'task-1', value: taskValue }, now);
  record = reviseRecord(record, 1, { type: 'eventAdd', id: 'event-1', value: eventValue }, now);
  return reviseRecord(record, 2, { type: 'status', status: '불합격', id: 'history-1' }, now);
}

test('검사 처리자는 통과하면 다음 처리자로 넘기고, 거절하면 뒤 처리자를 실행하지 않는다', () => {
  const seen = [];
  class Guard extends RecordChangeHandler {
    constructor(name, allow) { super(); this.name = name; this.allow = allow; }
    handle(request) {
      seen.push(this.name);
      if (!this.allow) throw new Error(`${this.name}에서 거절`);
      return this.passOn(request);
    }
  }
  class Apply extends ActionChangeHandler {
    constructor() { super(['edit']); }
    apply() { seen.push('적용'); return 'done'; }
  }
  const pass = new Guard('검사1', true);
  pass.setNext(new Guard('검사2', true)).setNext(new Apply());
  assert.equal(pass.handle({ action: { type: 'edit' } }), 'done');
  assert.deepEqual(seen, ['검사1', '검사2', '적용']);

  seen.length = 0;
  const block = new Guard('검사1', true);
  block.setNext(new Guard('검사2', false)).setNext(new Apply());
  assert.throws(() => block.handle({ action: { type: 'edit' } }), /검사2에서 거절/);
  assert.deepEqual(seen, ['검사1', '검사2']);
});

test('버전 충돌 검사가 가장 먼저 실행되어 종료 공고 규칙보다 앞서 거절한다', () => {
  const closed = closedJob();
  assert.throws(() => reviseRecord(closed, 0, { type: 'taskAdd', id: 'task-2', value: taskValue }, now), { code: 'daeumkan/conflict' });
});

test('종료된 공고는 할 일·일정의 추가·수정·완료와 자동 생성 설정을 거절하고 기록을 바꾸지 않는다', () => {
  const closed = closedJob();
  const snapshot = structuredClone(closed);
  const blocked = [
    { type: 'taskAdd', id: 'task-2', value: taskValue },
    { type: 'taskEdit', id: 'task-1', value: { ...taskValue, title: '수정' } },
    { type: 'task', id: 'task-1', expected: false },
    { type: 'taskAutomation', enabled: true },
    { type: 'eventAdd', id: 'event-2', value: eventValue },
    { type: 'eventEdit', id: 'event-1', value: { ...eventValue, time: '10:00' } },
  ];
  for (const action of blocked) {
    assert.throws(() => reviseRecord(closed, closed.revision, action, now), { code: 'daeumkan/closed', message: CLOSED_JOB_MESSAGE }, action.type);
  }
  assert.deepEqual(closed, snapshot);
});

test('종료된 공고도 상태 재개·정보 수정·할 일과 일정 삭제는 허용한다', () => {
  const closed = closedJob();
  const reopened = reviseRecord(closed, closed.revision, { type: 'status', status: '면접', id: 'history-2' }, now);
  assert.equal(reopened.status, '면접');
  assert.equal(reviseRecord(reopened, reopened.revision, { type: 'taskAdd', id: 'task-2', value: taskValue }, now).tasks.length, 2);
  assert.equal(reviseRecord(closed, closed.revision, { type: 'edit', value: { ...draft, notes: '불합격 사유 메모' } }, now).notes, '불합격 사유 메모');
  assert.deepEqual(reviseRecord(closed, closed.revision, { type: 'taskRemove', id: 'task-1' }, now).tasks, []);
  assert.deepEqual(reviseRecord(closed, closed.revision, { type: 'eventRemove', id: 'event-1' }, now).events, []);
});

test('버전 갱신 처리자는 실제 변경이 있을 때만 revision과 수정 시각을 올린다', () => {
  const record = initial('job-stamp');
  const later = '2026-12-14T00:00:00.000Z';
  assert.equal(reviseRecord(record, 0, { type: 'status', status: '관심', id: 'same' }, later), record);
  const changed = reviseRecord(record, 0, { type: 'edit', value: { ...draft, notes: '변경' } }, later);
  assert.equal(changed.revision, 1);
  assert.equal(changed.updatedAt, later);
});
