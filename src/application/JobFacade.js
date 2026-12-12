import { appError, errorMessage } from '../domain/errors.js';
import { validateJob } from '../domain/jobs.js';
import { CommandInvoker, ToggleTaskCommand } from './TaskCommand.js';
import { WorkspaceSubject } from './WorkspaceSubject.js';

export class JobFacade {
  #snapshot = { records: [], loading: true, busy: false, error: '', readIssues: [], eventUsage: null };
  #locked = false;
  #active = true;
  #preview;

  constructor(repository, { preview = false, onObserverError } = {}) {
    if (!['load', 'create', 'update', 'remove'].every((method) => typeof repository?.[method] === 'function')) {
      throw new TypeError('Repository의 load/create/update/remove 계약이 필요합니다.');
    }
    this.repository = repository;
    this.#preview = preview;
    this.events = new WorkspaceSubject(onObserverError);
    this.commands = new CommandInvoker();
  }

  getSnapshot() { return this.#snapshot; }
  get preview() { return this.#preview; }
  activate() { this.#active = true; }
  deactivate() { this.#active = false; }

  #setState(patch) {
    this.#snapshot = { ...this.#snapshot, ...patch };
    this.events.notify({ type: 'snapshot', snapshot: this.#snapshot });
  }

  record(id) {
    const record = this.#snapshot.records.find((item) => item.id === id);
    if (!record) throw appError('daeumkan/missing', '공고를 찾지 못했어요. 새로 불러와주세요.');
    return record;
  }

  #input(value, id = null) {
    const result = validateJob(value, this.#snapshot.records, id);
    if (Object.keys(result.errors).length) throw appError('daeumkan/invalid', Object.values(result.errors)[0]);
    return result.value;
  }

  async refresh() {
    if (this.#locked || !this.#active) return;
    this.#locked = true;
    this.#setState({ loading: true, error: '' });
    try {
      const records = await this.repository.load();
      if (this.#active) this.#setState({ records, readIssues: this.repository.readIssues ?? [], eventUsage: this.repository.eventUsage ?? null });
    } catch (error) {
      if (this.#active) this.#setState({ error: errorMessage(error) });
    } finally {
      this.#locked = false;
      if (this.#active) this.#setState({ loading: false });
    }
  }

  async #write(operation, apply, kind) {
    if (this.#preview) throw appError('daeumkan/auth-required', '로그인 후 이용할 수 있는 기능이에요.');
    if (!this.#active) throw appError('daeumkan/session', '화면이 변경되었어요. 다시 로그인해주세요.');
    if (this.#locked) throw appError('daeumkan/busy', '진행 중인 요청이 끝난 뒤 다시 시도해주세요.');
    this.#locked = true;
    this.#setState({ busy: true, error: '' });
    try {
      const result = await operation();
      if (!this.#active) throw appError('daeumkan/session', '화면이 변경되어 결과를 표시하지 않았어요.');
      const records = apply(this.#snapshot.records, result);
      if (records !== this.#snapshot.records) {
        this.#setState({ records, eventUsage: this.repository.eventUsage ?? null });
        this.events.notify({ type: 'saved', operation: kind, record: result });
      }
      return result;
    } catch (error) {
      if (this.#active) this.#setState({ error: ['daeumkan/limit', 'daeumkan/invalid', 'daeumkan/closed', 'daeumkan/duplicate', 'daeumkan/quota-data', 'daeumkan/quota-migration'].includes(error.code) ? '' : errorMessage(error), eventUsage: this.repository.eventUsage ?? this.#snapshot.eventUsage });
      throw error;
    } finally {
      this.#locked = false;
      if (this.#active) this.#setState({ busy: false });
    }
  }

  create(id, value) {
    return this.#write(() => {
      if (value.taskAutomation !== undefined && typeof value.taskAutomation !== 'boolean') throw appError('daeumkan/invalid', '할 일 자동 생성 옵션을 확인해주세요.');
      return this.repository.create(id, { ...this.#input(value, id), taskAutomation: value.taskAutomation ?? false });
    },
      (items, record) => [record, ...items.filter((item) => item.id !== record.id)], 'create');
  }

  async update(id, action, revision = this.record(id).revision) {
    return this.#write(() => this.repository.update(id, revision,
      action.type === 'edit' ? { ...action, value: this.#input(action.value, id) } : action),
    (items, record) => this.record(id).revision === record.revision ? items : items.map((item) => item.id === id ? record : item), action.type);
  }

  remove(id) {
    return this.#write(() => this.repository.remove(id, this.record(id).revision),
      (items) => items.filter((item) => item.id !== id), 'remove');
  }

  taskCommand(id, expected) {
    const record = this.#snapshot.records.find((item) => item.tasks.some((task) => task.id === id && !task.deleted));
    const task = record?.tasks.find((item) => item.id === id && !item.deleted);
    if (!task) throw appError('daeumkan/missing', '할 일을 찾지 못했어요. 새로 불러와주세요.');
    return new ToggleTaskCommand(this, { jobId: record.id, taskId: id, revision: record.revision, completed: expected ?? task.completed });
  }
}
