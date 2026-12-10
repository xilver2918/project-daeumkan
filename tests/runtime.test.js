import test from 'node:test';
import assert from 'node:assert/strict';
import { FirebaseRuntime } from '../src/services/FirebaseRuntime.js';

test('연결 관리자는 같은 인스턴스를 제공하고 직접 생성을 막는다', () => {
  assert.equal(FirebaseRuntime.getInstance(), FirebaseRuntime.getInstance());
  assert.throws(() => new FirebaseRuntime(), /getInstance/);
});

test('초기화 실패 후 재연결하며 동시 요청은 한 연결 결과를 공유한다', async () => {
  const runtime = FirebaseRuntime.getInstance();
  await assert.rejects(runtime.connect(() => { throw new Error('SDK 로딩 실패'); }), /SDK 로딩 실패/);
  let initializations = 0;
  const services = { auth: {}, db: {} };
  const first = runtime.connect(async () => { initializations += 1; return services; });
  const second = runtime.connect(() => { throw new Error('중복 초기화'); });
  assert.equal(first, second);
  assert.deepEqual(await Promise.all([first, second]), [services, services]);
  assert.equal(initializations, 1);
  assert.equal(await runtime.connect(() => null), services);
});
