import test from 'node:test';
import assert from 'node:assert/strict';
import { requestPasswordReset, RESET_SENT_MESSAGE, validateResetEmail } from '../src/domain/passwordReset.js';
import { errorMessage } from '../src/domain/errors.js';

const fakeAuth = (behavior = async () => {}) => {
  const calls = [];
  const auth = {};
  const authSDK = { sendPasswordResetEmail: async (target, email) => { calls.push({ target, email, language: target.languageCode }); return behavior(email); } };
  return { services: { auth, authSDK }, calls, auth };
};

test('재설정 이메일은 앞뒤 공백을 지우고 빈 값·잘못된 형식·과도한 길이를 거절한다', () => {
  assert.deepEqual(validateResetEmail('  user@example.com '), { value: 'user@example.com', error: '' });
  assert.equal(validateResetEmail('').error, '가입한 이메일을 입력해주세요.');
  assert.equal(validateResetEmail('   ').error, '가입한 이메일을 입력해주세요.');
  for (const wrong of ['user', 'user@', '@example.com', 'user@example', 'a b@example.com', `${'a'.repeat(250)}@example.com`]) {
    assert.equal(validateResetEmail(wrong).error, '올바른 이메일 주소를 입력해주세요.', wrong);
  }
});

test('올바른 이메일이면 한국어 설정으로 재설정 메일을 한 번 요청하고 안내 문구를 돌려준다', async () => {
  const { services, calls, auth } = fakeAuth();
  assert.equal(await requestPasswordReset(services, ' user@example.com '), RESET_SENT_MESSAGE);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].email, 'user@example.com');
  assert.equal(calls[0].target, auth);
  assert.equal(calls[0].language, 'ko');
});

test('잘못된 입력은 Firebase에 요청하지 않고 거절한다', async () => {
  const { services, calls } = fakeAuth();
  await assert.rejects(requestPasswordReset(services, 'not-an-email'), { code: 'daeumkan/invalid', message: '올바른 이메일 주소를 입력해주세요.' });
  assert.equal(calls.length, 0);
});

test('가입되지 않은 이메일도 성공과 같은 안내를 보여 가입 여부를 드러내지 않는다', async () => {
  for (const code of ['auth/user-not-found', 'auth/invalid-credential']) {
    const { services } = fakeAuth(async () => { throw Object.assign(new Error('없음'), { code }); });
    assert.equal(await requestPasswordReset(services, 'nobody@example.com'), RESET_SENT_MESSAGE);
  }
});

test('요청 과다·연결 실패는 성공으로 표시하지 않고 원인 안내로 전달한다', async () => {
  for (const [code, message] of [['auth/too-many-requests', '요청이 많아요. 잠시 후 다시 시도해주세요.'], ['auth/network-request-failed', '연결이 끊겼어요. 인터넷 연결을 확인하고 다시 시도해주세요.']]) {
    const { services } = fakeAuth(async () => { throw Object.assign(new Error(code), { code }); });
    await assert.rejects(requestPasswordReset(services, 'user@example.com'), (failure) => errorMessage(failure) === message);
  }
});
