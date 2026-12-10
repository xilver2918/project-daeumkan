import { getFirebaseServices } from '../src/services/firebase.js';
import { newRecord } from '../src/domain/records.js';

const output = document.querySelector('#result');
const controls = [...document.querySelectorAll('button')];
let services, baseline, running = false;
const log = (message) => { output.textContent += `${message}\n`; };
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const target = () => services.storeSDK.doc(services.db, 'users', baseline.uid, 'jobs', baseline.id);
const collection = () => services.storeSDK.collection(services.db, 'users', baseline.uid, 'jobs');

async function checkDenied(label, operation) {
  let failure;
  try { await operation(); } catch (error) { failure = error; }
  assert(failure?.code === 'permission-denied', `${label}: 거절되지 않았거나 예상과 다른 오류 (${failure?.code ?? '요청 성공'})`);
  log(`PASS ${label}: permission-denied`);
}

async function deniedRequests() {
  const { storeSDK: sdk, db } = services;
  const requesterUid = services.auth.currentUser?.uid ?? null;
  const denied = async (label, operation) => {
    assert((services.auth.currentUser?.uid ?? null) === requesterUid && requesterUid !== baseline.uid,
      '검사 중 계정이 바뀌었습니다. 요청을 중단합니다.');
    await checkDenied(label, operation);
  };
  await denied('다른 소유자 공고 직접 읽기', () => sdk.getDocFromServer(target()));
  await denied('다른 소유자 공고 목록 조회', () => sdk.getDocsFromServer(collection()));
  const value = {
    ...newRecord(baseline.data, baseline.uid, new Date().toISOString()),
    createdAt: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp(),
  };
  const newRef = sdk.doc(db, 'users', baseline.uid, 'jobs', `qa-denied-${crypto.randomUUID()}`);
  await denied('다른 소유자 경로에 공고 생성', () => sdk.setDoc(newRef, value));
  await denied('다른 소유자 공고 수정', () => sdk.updateDoc(target(), {
    notes: '접근 권한 검증 요청', revision: baseline.data.revision + 1, updatedAt: sdk.serverTimestamp(),
  }));
}

async function run(operation) {
  if (running) return;
  running = true;
  controls.forEach((button) => { button.disabled = true; });
  try { await operation(); } catch (error) { log(`FAIL ${error.code ?? ''} ${error.message}`); }
  finally { running = false; controls.forEach((button) => { button.disabled = false; }); }
}

document.querySelector('#capture').addEventListener('click', () => run(async () => {
  const uid = services.auth.currentUser?.uid;
  const id = document.querySelector('#job-id').value.trim();
  assert(uid, '먼저 다음칸 앱에서 본인 계정으로 로그인하세요.');
  assert(/^[a-zA-Z0-9-]{1,128}$/.test(id), '유효한 검증용 공고 ID를 입력하세요.');
  const { storeSDK: sdk, db } = services;
  const record = await sdk.getDocFromServer(sdk.doc(db, 'users', uid, 'jobs', id));
  assert(record.exists(), '기준 공고가 없습니다.');
  const data = record.data();
  assert(data.ownerId === uid, '기준 공고 소유자가 다릅니다.');
  baseline = { uid, id, data, fingerprint: JSON.stringify(data) };
  const list = await sdk.getDocsFromServer(collection());
  assert(list.docs.some((item) => item.id === id), '목록 조회에 기준 공고가 없습니다.');
  log(`PASS 본인 단건·목록 조회: revision=${data.revision}`);
}));

document.querySelector('#other').addEventListener('click', () => run(async () => {
  assert(baseline, '먼저 본인 계정에서 기준 기록을 읽으세요.');
  const uid = services.auth.currentUser?.uid;
  assert(uid && uid !== baseline.uid, '다음칸 앱에서 다른 테스트 계정으로 전환하세요.');
  log('다른 계정 검사 시작');
  await deniedRequests();
}));

document.querySelector('#anonymous').addEventListener('click', () => run(async () => {
  assert(baseline, '먼저 본인 계정에서 기준 기록을 읽으세요.');
  assert(!services.auth.currentUser, '다음칸 앱에서 로그아웃하세요.');
  log('비로그인 검사 시작');
  await deniedRequests();
}));

document.querySelector('#preserved').addEventListener('click', () => run(async () => {
  assert(baseline && services.auth.currentUser?.uid === baseline.uid, '기준 공고의 본인 계정으로 다시 로그인하세요.');
  const record = await services.storeSDK.getDocFromServer(target());
  assert(record.exists() && JSON.stringify(record.data()) === baseline.fingerprint, '기준 기록이 변경됐습니다.');
  log('PASS 거절 검사 후 본인 원본 보존');
}));

getFirebaseServices().then((value) => {
  services = value;
  services.authSDK.onAuthStateChanged(services.auth, (user) => {
    document.querySelector('#session').textContent = user ? `로그인됨: ${user.email}` : '비로그인 상태';
    controls.forEach((button) => { button.disabled = running; });
  });
}).catch((error) => log(`FAIL 초기 연결: ${error.message}`));
