import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecord, flattenRecords, newRecord, reviseRecord } from '../src/domain/records.js';
import { mergeGeneratedTasks, TASK_TEMPLATES, validateTask } from '../src/domain/tasks.js';
import { ApplicationProgress } from '../src/domain/applicationState.js';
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


test('수동 할 일 추가·수정·삭제는 공고·이력·다른 할 일을 보존하고 버전을 올린다', () => {
  const initial = newRecord({ ...draft, taskAutomation: true }, 'a', now, 'job-1');
  const value = { title: '직접 준비', dueDate: '2026-12-15', dueTime: '15:00' };
  const added = reviseRecord(initial, 0, { type: 'taskAdd', id: 'manual-1', value }, now);
  assert.equal(added.tasks.length, 3); assert.equal(added.revision, 1);
  const edited = reviseRecord(added, 1, { type: 'taskEdit', id: 'manual-1', value: { ...value, title: '수정한 준비' } }, now);
  const removed = reviseRecord(edited, 2, { type: 'taskRemove', id: 'manual-1' }, now);
  assert.equal(removed.revision, 3); assert.deepEqual(removed.tasks, initial.tasks);
  assert.equal(removed.title, initial.title); assert.deepEqual(removed.history, []);
  assert.equal(added.tasks[2].title, '직접 준비');
});

test('자동 항목 삭제는 화면에서 숨기되 중복 방지 기록을 보존하고 수정은 완료값을 유지한다', () => {
  const initial = { ...newRecord({ ...draft, taskAutomation: true }, 'a', now, 'job-1'), id: 'job-1' };
  const id = initial.tasks[0].id;
  const completed = reviseRecord(initial, 0, { type: 'task', id, expected: false }, now);
  const edited = reviseRecord(completed, 1, { type: 'taskEdit', id, value: { title: '사용자가 수정', dueDate: '', dueTime: '' } }, now);
  assert.equal(edited.tasks[0].completed, true); assert.equal(edited.tasks[0].userEdited, true);
  const removed = reviseRecord(edited, 2, { type: 'taskRemove', id }, now);
  assert.equal(removed.tasks.length, 2); assert.equal(flattenRecords([removed]).tasks.length, 1);
  assert.equal(mergeGeneratedTasks(removed.tasks, TASK_TEMPLATES.interested, 'job-1'), removed.tasks);
  assert.throws(() => reviseRecord(removed, 3, { type: 'task', id, expected: true }, now), { code: 'daeumkan/conflict' });
});

test('수정 없음·같은 ID 수동 재시도는 중복 저장하지 않고 오래된 버전과 용량 초과를 거절한다', () => {
  const initial = newRecord(draft, 'a', now, 'job-1');
  const value = { title: '준비', dueDate: '', dueTime: '' };
  const added = reviseRecord(initial, 0, { type: 'taskAdd', id: 'manual-1', value }, now);
  assert.equal(reviseRecord(added, 1, { type: 'taskAdd', id: 'manual-1', value }, now), added);
  assert.equal(reviseRecord(added, 1, { type: 'taskEdit', id: 'manual-1', value }, now), added);
  assert.throws(() => reviseRecord(added, 0, { type: 'taskRemove', id: 'manual-1' }, now), { code: 'daeumkan/conflict' });
  const full = { ...added, tasks: Array.from({ length: 200 }, (_, i) => ({ ...added.tasks[0], id: 'task-' + i })) };
  assert.throws(() => reviseRecord(full, 1, { type: 'taskAdd', id: 'extra', value }, now), { code: 'daeumkan/limit' });
});

test('할 일 저장 실패는 기존 기록과 성공 안내를 보존하며 같은 입력으로 재시도할 수 있다', async () => {
  const facade = new JobFacade(new MemoryJobRepository()); await facade.refresh(); await facade.create('job-1', draft);
  const before = facade.record('job-1'); const update = facade.repository.update.bind(facade.repository);
  const successes=[]; facade.events.register({ update(event) { if(event.type==='saved') successes.push(event); } });
  facade.repository.update = async () => { throw Object.assign(new Error('offline'), { code: 'unavailable' }); };
  const action = { type: 'taskAdd', id: 'manual-1', value: { title: '재시도할 입력', dueDate: '', dueTime: '' } };
  await assert.rejects(facade.update('job-1', action, 0), { code: 'unavailable' });
  assert.equal(facade.record('job-1'), before); assert.equal(successes.length, 0);
  facade.repository.update = update; await facade.update('job-1', action, 0);
  assert.equal(facade.record('job-1').tasks[0].title, '재시도할 입력'); assert.equal(successes.length, 1);
});


test('단계를 오가도 사용자 수정·삭제·직접 추가를 보존하며 새 단계의 항목만 한 번 생성한다', () => {
  let record = { ...newRecord({ ...draft, taskAutomation: true }, 'a', now, 'job-1'), id: 'job-1' };
  const editedId=record.tasks[0].id, removedId=record.tasks[1].id;
  const apply=(action)=>{ record=reviseRecord(record,record.revision,action,now); return record; };
  apply({ type:'taskEdit', id:editedId, value:{ title:'직접 수정한 서류 점검', dueDate:'2026-12-15', dueTime:'12:00' } });
  apply({ type:'taskRemove', id:removedId });
  apply({ type:'taskAdd', id:'manual-1', value:{ title:'직접 추가', dueDate:'', dueTime:'' } });
  apply({ type:'status', status:'지원 완료', id:'h1' });
  assert.equal(record.tasks.length,5);
  assert.equal(new ApplicationProgress(record.status).visibleTasks(record.tasks).length,4);
  const unchanged=record; apply({ type:'status', status:'지원 완료', id:'h2' }); assert.equal(record,unchanged);
  apply({ type:'status', status:'면접', id:'h3' });
  assert.equal(record.tasks.length,7); assert.equal(new ApplicationProgress(record.status).visibleTasks(record.tasks).length,4);
  apply({ type:'status', status:'불합격', id:'h4' });
  assert.equal(new ApplicationProgress(record.status).visibleTasks(record.tasks).length,0);
  apply({ type:'status', status:'관심', id:'h5' });
  assert.equal(record.tasks.length,7); assert.equal(flattenRecords([record]).tasks.length,6);
  assert.equal(record.tasks.find(task=>task.id===removedId).deleted,true);
  assert.equal(record.tasks.find(task=>task.id===editedId).dueTime,'12:00');
  assert.equal(new ApplicationProgress(record.status).visibleTasks(record.tasks).length,2);
  assert.equal(record.history.length,4); assert.equal(record.tasks.some(task=>task.completed),false);
});

test('이전 단계 기본 항목은 상세에 보관하고 직접 추가·수정한 항목만 현재 단계 안내에 유지한다', () => {
  const tasks=newRecord({ ...draft, taskAutomation:true },'a',now,'job-1').tasks;
  const progress=new ApplicationProgress('지원 완료');
  assert.equal(progress.visibleTasks(tasks).length,0);
  assert.equal(progress.visibleTasks([{...tasks[0],userEdited:true}]).length,1);
  assert.equal(progress.visibleTasks([{...tasks[0],templateKey:'',userEdited:false}]).length,1);
  assert.equal(progress.visibleTasks([{...tasks[0],userEdited:true,deleted:true}]).length,0);
});

test('기존 공고는 자동 생성을 끈 상태로 유지하고 켜기·끄기는 기존 할 일을 삭제하지 않는다', () => {
  let record={...newRecord(draft,'a',now,'job-1'),id:'job-1'};delete record.taskAutomation;
  record=reviseRecord(record,0,{type:'status',status:'면접',id:'h1'},now);
  assert.equal(record.tasks.length,0);
  record=reviseRecord(record,1,{type:'taskAutomation',enabled:true},now);
  assert.equal(record.tasks.length,2);assert.ok(record.tasks.every(task=>task.templateKey.startsWith('interview-')));
  record=reviseRecord(record,2,{type:'taskAutomation',enabled:false},now);
  record=reviseRecord(record,3,{type:'status',status:'관심',id:'h2'},now);
  assert.equal(record.tasks.length,2);
  record=reviseRecord(record,4,{type:'taskAutomation',enabled:true},now);
  assert.equal(record.tasks.length,4);
  const same=reviseRecord(record,5,{type:'taskAutomation',enabled:true},now);assert.equal(same,record);
  assert.throws(()=>reviseRecord(record,5,{type:'taskAutomation',enabled:'yes'},now),{code:'daeumkan/invalid'});
});

test('자동 항목을 넣을 공간이 없으면 상태·이력·할 일 어느 것도 일부 반영하지 않는다', () => {
  const initial={...newRecord(draft,'a',now,'job-1'),id:'job-1',taskAutomation:true,
    tasks:Array.from({length:199},(_,i)=>({id:'manual-'+i,title:'직접 추가',dueDate:'',dueTime:'',completed:false}))};
  const before=structuredClone(initial);
  assert.throws(()=>reviseRecord(initial,0,{type:'status',status:'면접',id:'h1'},now),{code:'daeumkan/limit'});
  assert.deepEqual(initial,before);
});
