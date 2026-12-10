import { appError } from '../domain/errors.js';
import { checkRecord, jobFields, newRecord, reviseRecord } from '../domain/records.js';

export class FirestoreJobRepositoryAdapter {
  constructor({ auth, db, storeSDK }, uid) {
    this.auth = auth;
    this.db = db;
    this.sdk = storeSDK;
    this.uid = uid;
  }

  assertSession() {
    if (!this.uid || this.auth.currentUser?.uid !== this.uid) {
      throw appError('daeumkan/session', '로그인이 바뀌었어요. 다시 로그인해주세요.');
    }
  }

  document(id) {
    this.assertSession();
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,128}$/.test(id)) {
      throw appError('daeumkan/id', '올바르지 않은 공고 번호입니다.');
    }
    return this.sdk.doc(this.db, 'users', this.uid, 'jobs', id);
  }

  read(snapshot) {
    const raw = snapshot.data();
    const date = (value) => value?.toDate?.().toISOString() ?? value;
    return { ...checkRecord({ ...raw, createdAt: date(raw.createdAt), updatedAt: date(raw.updatedAt) }, this.uid), id: snapshot.id };
  }

  async load() {
    this.assertSession();
    const snapshot = await this.sdk.getDocsFromServer(this.sdk.collection(this.db, 'users', this.uid, 'jobs'));
    this.assertSession();
    return snapshot.docs.map((document) => this.read(document));
  }

  async create(id, value) {
    const document = this.document(id);
    const record = newRecord(value, this.uid, new Date().toISOString());
    checkRecord(record, this.uid);
    const result = await this.sdk.runTransaction(this.db, async (transaction) => {
      this.assertSession();
      const current = await transaction.get(document);
      this.assertSession();
      if (current.exists()) {
        const existing = this.read(current);
        if (Object.entries(jobFields(value)).every(([key, field]) => existing[key] === field)) return existing;
        throw appError('daeumkan/conflict', '이미 저장된 공고입니다. 새로 불러와 확인해주세요.');
      }
      transaction.set(document, { ...record, createdAt: this.sdk.serverTimestamp(), updatedAt: this.sdk.serverTimestamp() });
      return { ...record, id };
    });
    this.assertSession();
    return result;
  }

  async update(id, revision, action) {
    const document = this.document(id);
    const now = new Date().toISOString();
    const result = await this.sdk.runTransaction(this.db, async (transaction) => {
      this.assertSession();
      const snapshot = await transaction.get(document);
      this.assertSession();
      if (!snapshot.exists()) throw appError('daeumkan/missing', '삭제된 공고입니다. 새로 불러와 확인해주세요.');
      const current = this.read(snapshot);
      const next = reviseRecord(current, revision, action, now);
      checkRecord(next, this.uid);
      if (next !== current) {
        const { id: ignoredId, ...stored } = next;
        transaction.set(document, { ...stored, createdAt: snapshot.data().createdAt, updatedAt: this.sdk.serverTimestamp() });
      }
      return next;
    });
    this.assertSession();
    return result;
  }

  async remove(id, revision) {
    const document = this.document(id);
    await this.sdk.runTransaction(this.db, async (transaction) => {
      this.assertSession();
      const snapshot = await transaction.get(document);
      this.assertSession();
      if (!snapshot.exists()) return;
      if (this.read(snapshot).revision !== revision) {
        throw appError('daeumkan/conflict', '다른 창에서 공고가 변경되었어요. 새로 불러온 뒤 삭제해주세요.');
      }
      transaction.delete(document);
    });
    this.assertSession();
  }
}

export const createJobRepository = (services, uid) => new FirestoreJobRepositoryAdapter(services, uid);
