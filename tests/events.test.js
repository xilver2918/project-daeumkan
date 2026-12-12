import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEvent, eventConflicts } from '../src/domain/events.js';
import { checkRecord, newRecord, reviseRecord, flattenRecords } from '../src/domain/records.js';
import { dashboardSummary } from '../src/domain/jobs.js';
import { JobFacade } from '../src/application/JobFacade.js';
import { MemoryJobRepository } from '../src/services/MemoryJobRepository.js';

const draft={company:'일정 검증',title:'운영 인턴',sourceUrl:'',region:'전주',employmentType:'인턴',deadlineKind:'unknown',deadline:'',notes:''};
const now='2026-12-11T00:00:00.000Z';
const value={title:'면접',date:'2026-12-12',time:'14:00',notes:'준비물 확인'};
const initial=()=>({...newRecord(draft,'a',now,'job-1'),id:'job-1'});
test('일정 입력은 날짜를 필수로 검사하고 시간 미정·구형 메모 생략을 허용한다',()=>{
  assert.equal(Object.keys(validateEvent({...value,time:'',notes:undefined}).errors).length,0);
  for(const bad of [{title:' '},{title:'가'.repeat(121)},{date:'2026-02-30'},{date:''},{time:'24:00'},{notes:'가'.repeat(2001)}]) assert.ok(Object.keys(validateEvent({...value,...bad}).errors).length);
});
test('일정 CRUD는 공고·할 일·이력을 보존하고 같은 ID 재시도·같은 값 수정을 중복 반영하지 않는다',()=>{
  const original=initial();
  const added=reviseRecord(original,0,{type:'eventAdd',id:'event-1',value},now);
  assert.equal(reviseRecord(added,1,{type:'eventAdd',id:'event-1',value},now),added);
  assert.equal(reviseRecord(added,1,{type:'eventEdit',id:'event-1',value},now),added);
  const edited=reviseRecord(added,1,{type:'eventEdit',id:'event-1',value:{...value,time:'15:00'}},now);
  const removed=reviseRecord(edited,2,{type:'eventRemove',id:'event-1'},now);
  assert.equal(removed.revision,3);assert.deepEqual(removed.events,[]);assert.deepEqual(removed.tasks,original.tasks);assert.deepEqual(removed.history,original.history);
  assert.equal(added.events[0].time,'14:00');assert.equal(checkRecord(edited,'a'),edited);
});
test('오래된 일정 변경·삭제와 100개 초과는 기존 기록을 덮어쓰지 않는다',()=>{
  const original=reviseRecord(initial(),0,{type:'eventAdd',id:'event-1',value},now);
  for(const type of ['eventEdit','eventRemove']) assert.throws(()=>reviseRecord(original,0,{type,id:'event-1',value},now),{code:'daeumkan/conflict'});
  assert.throws(()=>reviseRecord(original,1,{type:'eventRemove',id:'missing'},now),{code:'daeumkan/missing'});
  const full={...original,events:Array.from({length:100},(_,i)=>({id:'event-'+i,...value}))};
  assert.throws(()=>reviseRecord(full,1,{type:'eventAdd',id:'extra',value},now),{code:'daeumkan/limit'});
  assert.equal(original.events[0].time,'14:00');
});
test('같은 날짜·시각만 안내하고 편집 중 자신·종료 공고·시간 미정은 충돌에서 제외한다',()=>{
  const jobs=[{id:'a',status:'면접'},{id:'b',status:'관심'},{id:'c',status:'불합격'}];
  const events=[{...value,id:'same-id',jobId:'a'},{...value,id:'same-id',jobId:'b'},{...value,id:'closed',jobId:'c'},{...value,id:'unknown',jobId:'b',time:''}];
  assert.equal(eventConflicts(value,events,jobs,{id:'same-id',jobId:'a'}).length,1);
  assert.equal(eventConflicts({...value,time:''},events,jobs).length,0);
  assert.equal(eventConflicts({...value,time:'14:30'},events,jobs).length,0);
});
test('저장한 일정은 날짜별 조회 자료와 대시보드 집계에 반영되고 종료 후에도 기록은 유지된다',()=>{
  const added=reviseRecord(initial(),0,{type:'eventAdd',id:'event-1',value},now);
  const data=flattenRecords([added]);assert.equal(data.events[0].jobId,'job-1');
  assert.equal(dashboardSummary(data.jobs,data.events,'2026-12-11').events,1);
  const closed=reviseRecord(added,1,{type:'status',status:'지원 취소',id:'h1'},now);
  assert.equal(dashboardSummary(flattenRecords([closed]).jobs,flattenRecords([closed]).events,'2026-12-11').events,0);
  assert.deepEqual(closed.events,added.events);
});
test('일정 저장 실패는 기존 기록을 보존하고 재시도 후 다시 읽을 수 있다',async()=>{
  const facade=new JobFacade(new MemoryJobRepository());await facade.refresh();await facade.create('job-1',draft);
  const before=facade.record('job-1'),update=facade.repository.update.bind(facade.repository);
  facade.repository.update=async()=>{throw Object.assign(new Error('offline'),{code:'unavailable'});};
  const action={type:'eventAdd',id:'event-1',value};
  await assert.rejects(facade.update('job-1',action,0),{code:'unavailable'});assert.equal(facade.record('job-1'),before);
  facade.repository.update=update;await facade.update('job-1',action,0);await facade.refresh();
  assert.equal(facade.record('job-1').events[0].time,'14:00');
});
test('조회에서 잘못된 일정과 중복 일정 ID는 덮어쓰지 않고 거절한다',()=>{
  for(const events of [[{id:'event-1',...value,date:'2026-02-30'}],[{id:'event-1',...value},{id:'event-1',...value}]]) assert.throws(()=>checkRecord({...initial(),events},'a'),{code:'daeumkan/data'});
});
