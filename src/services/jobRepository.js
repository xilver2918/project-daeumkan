import { appError } from '../domain/errors.js';
import { checkRecord, jobFields, newRecord, reviseRecord } from '../domain/records.js';

export function createJobRepository({ auth, db, storeSDK: sdk }, uid) {
  const assertSession = () => {
    if (!uid || auth.currentUser?.uid !== uid) throw appError('daeumkan/session', '로그인이 바뀌었어요. 다시 로그인해주세요.');
  };
  const ref = (id) => {
    assertSession();
    if (!/^[a-zA-Z0-9-]{1,128}$/.test(id)) throw appError('daeumkan/id', '올바르지 않은 공고 번호입니다.');
    return sdk.doc(db, 'users', uid, 'jobs', id);
  };
  const read = (snapshot) => {
    const raw = snapshot.data();
    const date = (value) => value?.toDate?.().toISOString() ?? value;
    return { ...checkRecord({ ...raw, createdAt: date(raw.createdAt), updatedAt: date(raw.updatedAt) }, uid), id: snapshot.id };
  };
  return {
    async load() {
      assertSession();
      const snapshot = await sdk.getDocsFromServer(sdk.collection(db, 'users', uid, 'jobs'));
      assertSession();
      return snapshot.docs.map(read);
    },
    async create(id, value) {
      const document = ref(id);
      const record = newRecord(value, uid, new Date().toISOString());
      checkRecord(record, uid);
      const result = await sdk.runTransaction(db, async (transaction) => {
        assertSession();
        const current = await transaction.get(document);
        assertSession();
        // A retry of the same form keeps its original document ID.
        if (current.exists()) {
          const existing = read(current);
          if (Object.entries(jobFields(value)).every(([key, value]) => existing[key] === value)) return existing;
          throw appError('daeumkan/conflict', '이미 저장된 공고입니다. 새로 불러와 확인해주세요.');
        }
        transaction.set(document, { ...record, createdAt: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp() });
        return { ...record, id };
      });
      assertSession();
      return result;
    },
    async update(id, revision, action) {
      const document = ref(id);
      const now = new Date().toISOString();
      const result = await sdk.runTransaction(db, async (transaction) => {
        assertSession();
        const snapshot = await transaction.get(document);
        assertSession();
        if (!snapshot.exists()) throw appError('daeumkan/missing', '삭제된 공고입니다. 새로 불러와 확인해주세요.');
        const current = read(snapshot);
        const next = reviseRecord(current, revision, action, now);
        checkRecord(next, uid);
        if (next !== current) {
          const { id: ignoredId, ...stored } = next;
          transaction.set(document, { ...stored, createdAt: snapshot.data().createdAt, updatedAt: sdk.serverTimestamp() });
        }
        return next;
      });
      assertSession();
      return result;
    },
    async remove(id, revision) {
      const document = ref(id);
      await sdk.runTransaction(db, async (transaction) => {
        assertSession();
        const snapshot = await transaction.get(document);
        assertSession();
        if (!snapshot.exists()) return;
        if (read(snapshot).revision !== revision) throw appError('daeumkan/conflict', '다른 창에서 공고가 변경되었어요. 새로 불러온 뒤 삭제해주세요.');
        transaction.delete(document);
      });
      assertSession();
    },
  };
}
