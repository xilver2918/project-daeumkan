import test from 'node:test';
import assert from 'node:assert/strict';
import { DISCARD_MESSAGE, draftChanged, hasUnsavedChanges, protectUnload, registerDraft, requestDiscard } from '../src/domain/unsavedChanges.js';

test('입력 변경·원복을 구분하고 미저장 내용이 있을 때만 이탈을 확인한다', () => {
  const initial = { title: '', date: '' };
  let value = { ...initial }, prompts = 0;
  const unregister = registerDraft(() => draftChanged(initial, value));
  const confirm = (message) => { prompts++; assert.equal(message, DISCARD_MESSAGE); return false; };
  try {
    assert.equal(requestDiscard(confirm), true); assert.equal(prompts, 0);
    value.title = '작성 중';
    assert.equal(requestDiscard(confirm), false); assert.equal(prompts, 1);
    assert.equal(requestDiscard(() => true), true);
    value = { ...initial };
    assert.equal(requestDiscard(confirm), true); assert.equal(prompts, 1);
  } finally { unregister(); }
});

test('여러 편집기 중 미저장 내용이 하나라도 있으면 보호하고 해제 후에는 경고하지 않는다', () => {
  const first = registerDraft(() => false), second = registerDraft(() => true);
  try {
    assert.equal(hasUnsavedChanges(), true);
    let prevented = false;
    const event = { preventDefault() { prevented = true; } };
    protectUnload(event); assert.equal(prevented, true); assert.equal(event.returnValue, '');
    second(); assert.equal(hasUnsavedChanges(), false);
    const clean = { preventDefault() { assert.fail('변경 없는 화면의 새로고침은 차단하지 않는다'); } };
    protectUnload(clean); assert.equal('returnValue' in clean, false);
  } finally { first(); second(); }
});
