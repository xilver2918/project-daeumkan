import { createDemoData } from '../data/demo.js';
import { appError } from '../domain/errors.js';
import { checkRecord, jobFields, newRecord, reviseRecord } from '../domain/records.js';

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

  async create(id, value) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,128}$/.test(id)) throw appError('daeumkan/id', '올바르지 않은 공고 번호입니다.');
    const existing = this.#records.get(id);
    if (existing) {
      if (Object.entries(jobFields(value)).every(([key, field]) => existing[key] === field)) return structuredClone(existing);
      throw appError('daeumkan/conflict', '이미 저장된 공고입니다. 새로 불러와 확인해주세요.');
    }
    const record = { ...newRecord(value, 'demo', this.clock()), id };
    checkRecord(record, 'demo');
    this.#records.set(id, record);
    return structuredClone(record);
  }

  async update(id, revision, action) {
    const current = this.#records.get(id);
    if (!current) throw appError('daeumkan/missing', '공고를 찾지 못했어요. 새로 불러와주세요.');
    const next = reviseRecord(current, revision, action, this.clock());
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
