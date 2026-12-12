import { appError } from '../domain/errors.js';
import { checkRecord, creationMatches, newRecord, reviseRecord } from '../domain/records.js';
import { normalizeUrl } from '../domain/jobs.js';

export class FirestoreJobRepositoryAdapter {
  constructor({ auth, db, storeSDK }, uid) {
    this.auth = auth;
    this.db = db;
    this.sdk = storeSDK;
    this.uid = uid;
    this.readIssues = [];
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
    try {
      const raw = snapshot.data();
      const date = (value) => value?.toDate?.().toISOString() ?? value;
      return { ...checkRecord({ ...raw, createdAt: date(raw.createdAt), updatedAt: date(raw.updatedAt) }, this.uid), id: snapshot.id };
    } catch {
      throw appError('daeumkan/data', '저장된 기록의 형식을 확인해주세요. 원본은 변경하지 않았어요.');
    }
  }

  async load() {
    this.assertSession();
    const snapshot = await this.sdk.getDocsFromServer(this.sdk.collection(this.db, 'users', this.uid, 'jobs'));
    this.assertSession();
    const records = [], issues = [];
    for (const document of snapshot.docs) {
      try { records.push(this.read(document)); }
      catch (error) {
        if (error.code !== 'daeumkan/data') throw error;
        issues.push({ id: document.id, message: error.message });
      }
    }
    this.readIssues = issues;
    return records;
  }

  // A per-user revision makes the server list check and the write one serialized operation.
  // If another tab changes a URL while the list is being checked, retry with a fresh list.
  async uniqueWrite(sourceUrl, excludedId, operation) {
    this.assertSession();
    sourceUrl = normalizeUrl(sourceUrl);
    const lock = this.sdk.doc(this.db, 'users', this.uid, 'locks', 'jobUrls');
    for (let attempt = 0; attempt < 5; attempt++) {
      const before = await this.sdk.getDocFromServer(lock);
      this.assertSession();
      const revision = before.exists() ? before.data().revision : 0;
      if (!Number.isInteger(revision) || revision < 0) throw appError('daeumkan/data', '중복 확인 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.');
      if (sourceUrl) {
        const snapshot = await this.sdk.getDocsFromServer(this.sdk.collection(this.db, 'users', this.uid, 'jobs'));
        this.assertSession();
        for (const document of snapshot.docs) {
          if (document.id === excludedId) continue;
          let existing;
          try { existing = normalizeUrl(document.data()?.sourceUrl); } catch { continue; }
          if (existing === sourceUrl) throw appError('daeumkan/duplicate', '이미 저장한 공고 링크예요. 새로 불러와 기존 공고를 확인해주세요.');
        }
      }
      try {
        return await this.sdk.runTransaction(this.db, async (transaction) => {
          this.assertSession();
          const current = await transaction.get(lock);
          this.assertSession();
          if ((current.exists() ? current.data().revision : 0) !== revision) throw appError('daeumkan/recheck-url', '중복 확인을 다시 진행합니다.');
          let changed = false;
          const result = await operation({
            get: (...args) => transaction.get(...args),
            set: (...args) => { changed = true; return transaction.set(...args); },
            delete: (...args) => { changed = true; return transaction.delete(...args); },
          });
          if (changed) transaction.set(lock, { revision: revision + 1, updatedAt: this.sdk.serverTimestamp() });
          return result;
        });
      } catch (error) {
        // Rules can reject a stale counter before the SDK retries a competing transaction.
        // Retry only when a fresh server read proves that another writer advanced it.
        if (error.code === 'permission-denied') {
          this.assertSession();
          const latest = await this.sdk.getDocFromServer(lock);
          this.assertSession();
          if ((latest.exists() ? latest.data().revision : 0) !== revision) continue;
        }
        if (error.code !== 'daeumkan/recheck-url') throw error;
      }
    }
    throw appError('daeumkan/busy', '다른 창에서 공고를 변경하고 있어요. 잠시 후 다시 저장해주세요.');
  }

  async create(id, value) {
    const document = this.document(id);
    const record = newRecord(value, this.uid, new Date().toISOString(), id);
    checkRecord(record, this.uid);
    const operation = async (transaction) => {
      this.assertSession();
      const current = await transaction.get(document);
      this.assertSession();
      if (current.exists()) {
        const existing = this.read(current);
        if (creationMatches(existing, value)) return existing;
        throw appError('daeumkan/conflict', '이미 저장된 공고입니다. 새로 불러와 확인해주세요.');
      }
      transaction.set(document, { ...record, createdAt: this.sdk.serverTimestamp(), updatedAt: this.sdk.serverTimestamp() });
      return { ...record, id };
    };
    const result = value.sourceUrl ? await this.uniqueWrite(value.sourceUrl, id, operation)
      : await this.sdk.runTransaction(this.db, operation);
    this.assertSession();
    return result;
  }

  async update(id, revision, action) {
    const document = this.document(id);
    const now = new Date().toISOString();
    const operation = async (transaction) => {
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
    };
    const result = action.type === 'edit' ? await this.uniqueWrite(action.value.sourceUrl, id, operation)
      : await this.sdk.runTransaction(this.db, operation);
    this.assertSession();
    return result;
  }

  async remove(id, revision) {
    const document = this.document(id);
    await this.uniqueWrite('', id, async (transaction) => {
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
