import { createDemoData } from '../data/demo.js';
import { appError } from '../domain/errors.js';
import { checkRecord, creationMatches, newRecord, reviseRecord } from '../domain/records.js';
import { normalizeUrl } from '../domain/jobs.js';
import { countStoredEvents, eventUsage, nextEventCount } from '../domain/eventQuota.js';

export function demoRecords(today) {
  const data = createDemoData(today);
  return data.jobs.map((job) => ({ ...job, ownerId: 'demo', revision: 0, updatedAt: job.createdAt,
    tasks: data.tasks.filter((task) => task.jobId === job.id),
    events: data.events.filter((event) => event.jobId === job.id) }));
}

export class MemoryJobRepository {
  #records;

  constructor(records = [], clock = () => new Date().toISOString()) {
    this.#records = new Map(structuredClone(records).map((record) => [record.id, record]));
    this.clock = clock;
  }

  async load() { return structuredClone([...this.#records.values()]); }
  get eventUsage() { return eventUsage(countStoredEvents([...this.#records.values()])); }

  assertUniqueUrl(sourceUrl, id) {
    const target = normalizeUrl(sourceUrl);
    if (!target) return;
    for (const record of this.#records.values()) {
      if (record.id !== id && record.sourceUrl && normalizeUrl(record.sourceUrl) === target) {
        throw appError('daeumkan/duplicate', '이미 저장한 공고 링크예요. 기존 공고를 확인해주세요.');
      }
    }
  }

  async create(id, value) {
    this.assertUniqueUrl(value.sourceUrl, id);
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,128}$/.test(id)) throw appError('daeumkan/id', '올바르지 않은 공고 번호입니다.');
    const existing = this.#records.get(id);
    if (existing) {
      if (creationMatches(existing, value)) return structuredClone(existing);
      throw appError('daeumkan/conflict', '이미 저장된 공고입니다. 새로 불러와 확인해주세요.');
    }
    const record = { ...newRecord(value, 'demo', this.clock(), id), id };
    checkRecord(record, 'demo');
    this.#records.set(id, record);
    return structuredClone(record);
  }

  async update(id, revision, action) {
    if (action.type === 'edit') this.assertUniqueUrl(action.value.sourceUrl, id);
    const current = this.#records.get(id);
    if (!current) throw appError('daeumkan/missing', '공고를 찾지 못했어요. 새로 불러와주세요.');
    const next = reviseRecord(current, revision, action, this.clock());
    nextEventCount(this.eventUsage.count, next.events.length - current.events.length);
    checkRecord(next, 'demo');
    this.#records.set(id, next);
    return structuredClone(next);
  }

  async remove(id, revision) {
    const current = this.#records.get(id);
    if (!current) return;
    if (current.revision !== revision) throw appError('daeumkan/conflict', '다른 창에서 공고가 변경되었어요. 새로 불러온 뒤 삭제해주세요.');
    this.#records.delete(id);
  }
}
