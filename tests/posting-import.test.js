import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPosting, IMPORT_LIMIT } from '../src/domain/postingImport.js';
import { validateJob } from '../src/domain/jobs.js';

const patch = (text) => Object.assign({}, ...extractPosting(text).candidates.map((item) => item.patch));
test('명확한 본문 항목만 원문 근거와 함께 추출하고 원문 링크의 식별 쿼리를 보존한다', () => {
  const text='회사명: 예시 기업\n공고명: 운영 인턴\n근무 지역: 전주\n채용 형태: 체험형 인턴\n접수 기간: 2026.12.01 ~ 2026.12.15 18:00\n원문 링크: https://example.com/jobs?id=7#top';
  const result=extractPosting(text);
  assert.equal(result.candidates.length,6);assert.ok(result.candidates.every(item=>item.evidence.includes(':')));
  assert.deepEqual(patch(text),{company:'예시 기업',title:'운영 인턴',region:'전주',employmentType:'인턴',deadlineKind:'date',deadline:'2026-12-15',sourceUrl:'https://example.com/jobs?id=7'});
  assert.ok(result.warnings.some(warning=>warning.includes('시각')));
});
test('후보가 서로 다르면 채우지 않고 동일한 반복 값은 하나로 합친다', () => {
  assert.equal(patch('회사명: A\n기업명: B').company,undefined);
  assert.equal(extractPosting('회사명: A\n기업명: A').candidates.length,1);
  assert.equal(patch('마감일: 미정\n접수 마감일: 2026-12-15').deadline,undefined);
});
test('연도가 없는 마감·불가능한 날짜·범위의 불명확한 끝 날짜를 추측하지 않는다', () => {
  for(const value of ['12.15','2026-02-30','2026.12.01 ~ 12.15','2026.12.01 2026.12.15','2026.12.01부터']) {
    assert.equal(patch('접수기간: '+value).deadline,undefined,value);
  }
  assert.equal(patch('접수기간: 2026년 12월 1일부터 2026년 12월 15일까지').deadline,'2026-12-15');
});
test('상시·채용 시 마감과 혼합된 채용 형태를 구별한다', () => {
  assert.deepEqual(patch('마감일: 상시'),{deadlineKind:'rolling',deadline:''});
  assert.deepEqual(patch('마감일: 채용 시 마감'),{deadlineKind:'filled',deadline:''});
  assert.equal(patch('마감일: 상시 2026-12-15').deadlineKind,undefined);
  assert.equal(patch('채용형태: 인턴/신입').employmentType,undefined);
  assert.equal(patch('고용형태: 정규직').employmentType,undefined);
});
test('입력 제한·잘못된 링크·필드 길이를 검사하고 없는 정보를 만들어내지 않는다', () => {
  for(const text of ['', '가'.repeat(IMPORT_LIMIT+1),'안녕하세요. 좋은 회사를 찾습니다.']) assert.equal(extractPosting(text).candidates.length,0);
  assert.equal(patch('원문링크: javascript:alert(1)').sourceUrl,undefined);
  assert.equal(patch('회사명: '+'가'.repeat(81)).company,undefined);
  assert.deepEqual(patch('회사명： 예시 기업'),{company:'예시 기업'});
  assert.deepEqual(patch('__proto__: injected\nconstructor: injected'),{});
});
test('추출값을 반영해도 사용자 메모·자동 생성 옵션을 보존하고 최종 중복 검사를 거친다', () => {
  const current={company:'',title:'직접 작성한 공고',region:'',sourceUrl:'https://example.com/job',employmentType:'인턴',deadlineKind:'unknown',deadline:'',notes:'직접 메모',taskAutomation:true};
  const value={...current,...patch('회사명: 예시 기업\n접수마감일: 2026-12-15')};
  assert.equal(value.title,current.title);assert.equal(value.notes,current.notes);assert.equal(value.taskAutomation,true);
  assert.equal(validateJob(value,[]).value.deadline,'2026-12-15');
  assert.ok(validateJob(value,[{id:'other',sourceUrl:current.sourceUrl}]).errors.sourceUrl);
});
