import { appError } from '../domain/errors.js';
import { checkRecord, creationMatches, newRecord, reviseRecord } from '../domain/records.js';
import { normalizeUrl } from '../domain/jobs.js';
import { countStoredEvents, eventUsage, nextEventCount, validEventQuota } from '../domain/eventQuota.js';

export class FirestoreJobRepositoryAdapter {
  constructor({ auth, db, storeSDK }, uid, { clock = () => new Date().toISOString() } = {}) {
    this.auth = auth;
    this.db = db;
    this.sdk = storeSDK;
    this.uid = uid;
    this.readIssues = [];
    this.eventUsage = null;
    this.clock = clock;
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

  quotaDocument() {
    this.assertSession();
    return this.sdk.doc(this.db, 'users', this.uid, 'limits', 'schedules');
  }

  async prepareQuota() {
    const reference = this.quotaDocument();
    const snapshot = await this.sdk.getDocFromServer(reference);
    this.assertSession();
    if (snapshot.exists()) {
      if (!validEventQuota(snapshot.data()) || this.eventUsage?.ready === false) throw appError('daeumkan/quota-data', '일정 개수 정보의 확인이 필요해요. 새로 불러와주세요.');
      this.eventUsage = eventUsage(snapshot.data().count);
      return;
    }
    const jobs = await this.sdk.getDocsFromServer(this.sdk.collection(this.db, 'users', this.uid, 'jobs'));
    this.assertSession();
    if (jobs.docs.some((doc) => !Array.isArray(doc.data()?.events)) || countStoredEvents(jobs.docs.map((doc) => doc.data())) !== 0) {
      throw appError('daeumkan/quota-migration', '기존 일정의 개수 정보를 먼저 확인해야 해요. 관리자 확인 후 다시 이용해주세요.');
    }
    const count = await this.sdk.runTransaction(this.db, async (transaction) => {
      this.assertSession();
      const current = await transaction.get(reference);
      this.assertSession();
      if (!current.exists()) transaction.set(reference, { count: 0, revision: 0, lastJobId: '', updatedAt: this.sdk.serverTimestamp() });
      else if (!validEventQuota(current.data())) throw appError('daeumkan/quota-data', '일정 개수 정보를 확인할 수 없어요.');
      return current.exists() ? current.data().count : 0;
    });
    this.assertSession();
    this.eventUsage = eventUsage(count);
  }

  async readQuota(transaction) {
    const snapshot = await transaction.get(this.quotaDocument());
    this.assertSession();
    if (!snapshot.exists() || !validEventQuota(snapshot.data())) throw appError('daeumkan/quota-data', '일정 개수 정보를 확인할 수 없어요. 새로 불러와주세요.');
    return snapshot.data();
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
    const [snapshot, quota] = await Promise.all([
      this.sdk.getDocsFromServer(this.sdk.collection(this.db, 'users', this.uid, 'jobs')),
      this.sdk.getDocFromServer(this.quotaDocument()),
    ]);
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
    const actualCount = countStoredEvents(snapshot.docs.map((doc) => doc.data() ?? {}));
    const storedQuota = quota.exists() ? quota.data() : null;
    this.eventUsage = eventUsage(actualCount, storedQuota ? validEventQuota(storedQuota) && storedQuota.count === actualCount : actualCount === 0);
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
    const record = newRecord(value, this.uid, this.clock(), id);
    checkRecord(record, this.uid);
    await this.prepareQuota();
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
    const now = this.clock();
    const changesCount = action.type === 'eventAdd' || action.type === 'eventRemove';
    if (changesCount) await this.prepareQuota();
    let latestUsage;
    const operation = async (transaction) => {
      this.assertSession();
      const snapshot = await transaction.get(document);
      this.assertSession();
      if (!snapshot.exists()) throw appError('daeumkan/missing', '삭제된 공고입니다. 새로 불러와 확인해주세요.');
      const current = this.read(snapshot);
      const quota = changesCount ? await this.readQuota(transaction) : null;
      const next = reviseRecord(current, revision, action, now);
      checkRecord(next, this.uid);
      const delta = next.events.length - current.events.length;
      if (quota) {
        try { latestUsage = eventUsage(nextEventCount(quota.count, delta)); }
        catch (error) { this.eventUsage = eventUsage(quota.count); throw error; }
      }
      if (next !== current) {
        const { id: ignoredId, ...stored } = next;
        transaction.set(document, { ...stored, createdAt: snapshot.data().createdAt, updatedAt: this.sdk.serverTimestamp() });
        if (delta) transaction.set(this.quotaDocument(), { count: latestUsage.count, revision: quota.revision + 1, lastJobId: id, updatedAt: this.sdk.serverTimestamp() });
      }
      return next;
    };
    const result = action.type === 'edit' || changesCount ? await this.uniqueWrite(action.type === 'edit' ? action.value.sourceUrl : '', id, operation)
      : await this.sdk.runTransaction(this.db, operation);
    this.assertSession();
    if (latestUsage) this.eventUsage = latestUsage;
    return result;
  }

  async remove(id, revision) {
    const document = this.document(id);
    await this.prepareQuota();
    let latestUsage;
    await this.uniqueWrite('', id, async (transaction) => {
      this.assertSession();
      const snapshot = await transaction.get(document);
      this.assertSession();
      if (!snapshot.exists()) return;
      const current = this.read(snapshot);
      if (current.revision !== revision) {
        throw appError('daeumkan/conflict', '다른 창에서 공고가 변경되었어요. 새로 불러온 뒤 삭제해주세요.');
      }
      const quota = current.events.length ? await this.readQuota(transaction) : null;
      if (quota) latestUsage = eventUsage(nextEventCount(quota.count, -current.events.length));
      transaction.delete(document);
      if (quota) transaction.set(this.quotaDocument(), { count: latestUsage.count, revision: quota.revision + 1, lastJobId: id, updatedAt: this.sdk.serverTimestamp() });
    });
    this.assertSession();
    if (latestUsage) this.eventUsage = latestUsage;
  }
}

export const createJobRepository = (services, uid, options) => new FirestoreJobRepositoryAdapter(services, uid, options);
