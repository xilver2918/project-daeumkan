import { STATUSES, validateJob } from './jobs.js';
import { appError } from './errors.js';
import { ApplicationProgress } from './applicationState.js';
import { mergeGeneratedTasks, taskFields, TASK_LIMIT, validStoredTask, validTaskId } from './tasks.js';
import { eventFields, EVENT_LIMIT, validEventId, validStoredEvent } from './events.js';
import { todayKey } from './dates.js';

export const emptyData = () => ({ jobs: [], tasks: [], events: [] });
const FIELDS = ['company', 'title', 'sourceUrl', 'region', 'employmentType', 'deadlineKind', 'deadline', 'notes'];
export const jobFields = (value) => Object.fromEntries(FIELDS.map((key) => [key, value[key]]));
export const creationMatches = (record, value) => Object.entries(jobFields(value)).every(([key, field]) => record[key] === field)
  && (record.taskAutomation ?? false) === (value.taskAutomation ?? false);

export function createId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  return [...globalThis.crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function newRecord(value, ownerId, now, id = '') {
  if (value.taskAutomation !== undefined && typeof value.taskAutomation !== 'boolean') throw appError('daeumkan/invalid', '할 일 자동 생성 옵션을 확인해주세요.');
  const taskAutomation = value.taskAutomation === true;
  const tasks = taskAutomation ? mergeGeneratedTasks([], new ApplicationProgress('관심').taskTemplates(), id) : [];
  return { ...jobFields(value), ownerId, status: '관심', taskAutomation, history: [], tasks, events: [], revision: 0, createdAt: now, updatedAt: now };
}

export function reviseRecord(record, expectedRevision, action, now) {
  if (record.revision !== expectedRevision) throw appError('daeumkan/conflict', '다른 창에서 기록이 바뀌었어요. 새로 불러온 뒤 다시 시도해주세요.');
  let next;
  if (action.type === 'edit') next = { ...record, ...jobFields(action.value) };
  else if (action.type === 'status') {
    const progress = new ApplicationProgress(record.status);
    if (!progress.changeTo(action.status)) return record;
    if (record.history.length >= 200) throw appError('daeumkan/limit', '상태 이력을 200개까지 저장할 수 있어요.');
    const tasks = record.taskAutomation ? mergeGeneratedTasks(record.tasks, progress.taskTemplates(), record.id) : record.tasks;
    next = { ...record, status: progress.status, tasks, history: [...record.history, { id: action.id, from: record.status, to: progress.status, at: now }] };
  } else if (action.type === 'taskAutomation') {
    if (typeof action.enabled !== 'boolean') throw appError('daeumkan/invalid', '할 일 자동 생성 옵션을 확인해주세요.');
    if ((record.taskAutomation ?? false) === action.enabled) return record;
    const tasks = action.enabled ? mergeGeneratedTasks(record.tasks, new ApplicationProgress(record.status).taskTemplates(), record.id) : record.tasks;
    next = { ...record, taskAutomation: action.enabled, tasks };
  } else if (action.type === 'task') {
    const task = record.tasks.find((item) => item.id === action.id && !item.deleted);
    if (!task || task.completed !== action.expected) throw appError('daeumkan/conflict', '할 일의 상태가 바뀌었어요. 새로 불러온 뒤 다시 시도해주세요.');
    next = { ...record, tasks: record.tasks.map((item) => item.id === action.id ? { ...item, completed: !action.expected } : item) };
  } else if (action.type === 'taskAdd') {
    if (!validTaskId(action.id)) throw appError('daeumkan/id', '올바르지 않은 할 일 번호입니다.');
    const value = taskFields(action.value);
    const existing = record.tasks.find((task) => task.id === action.id);
    if (existing) {
      if (!existing.deleted && !existing.templateKey && Object.entries(value).every(([key, field]) => existing[key] === field)) return record;
      throw appError('daeumkan/conflict', '이미 사용한 할 일 번호입니다. 새로 불러와주세요.');
    }
    if (record.tasks.length >= TASK_LIMIT) throw appError('daeumkan/limit', '공고별 할 일은 삭제한 자동 항목의 기록을 포함해 200개까지 저장할 수 있어요.');
    next = { ...record, tasks: [...record.tasks, { id: action.id, ...value, completed: false, templateKey: '', userEdited: false, deleted: false }] };
  } else if (action.type === 'taskEdit' || action.type === 'taskRemove') {
    const task = record.tasks.find((item) => item.id === action.id && !item.deleted);
    if (!task) throw appError('daeumkan/missing', '할 일을 찾지 못했어요. 새로 불러와주세요.');
    if (action.type === 'taskEdit') {
      const value = taskFields(action.value);
      if (Object.entries(value).every(([key, field]) => task[key] === field)) return record;
      next = { ...record, tasks: record.tasks.map((item) => item.id === action.id ? { ...item, ...value, userEdited: true } : item) };
    } else next = { ...record, tasks: task.templateKey
      ? record.tasks.map((item) => item.id === action.id ? { ...item, deleted: true, userEdited: true } : item)
      : record.tasks.filter((item) => item.id !== action.id) };
  } else if (action.type === 'eventAdd') {
    if (!validEventId(action.id)) throw appError('daeumkan/id', '올바르지 않은 일정 번호입니다.');
    const value = eventFields(action.value, { today: todayKey(new Date(now)) });
    const existing = record.events.find((event) => event.id === action.id);
    if (existing) {
      if (Object.entries(value).every(([key, field]) => (existing[key] ?? '') === field)) return record;
      throw appError('daeumkan/conflict', '이미 사용한 일정 번호입니다. 새로 불러와주세요.');
    }
    if (record.events.length >= EVENT_LIMIT) throw appError('daeumkan/limit', '공고별 전형 일정은 100개까지 저장할 수 있어요.');
    next = { ...record, events: [...record.events, { id: action.id, ...value }] };
  } else if (action.type === 'eventEdit' || action.type === 'eventRemove') {
    const event = record.events.find((item) => item.id === action.id);
    if (!event) throw appError('daeumkan/missing', '일정을 찾지 못했어요. 새로 불러와주세요.');
    if (action.type === 'eventEdit') {
      const value = eventFields(action.value, { today: todayKey(new Date(now)), originalDate: event.date });
      if (Object.entries(value).every(([key, field]) => (event[key] ?? '') === field)) return record;
      next = { ...record, events: record.events.map((item) => item.id === action.id ? { ...item, ...value } : item) };
    } else next = { ...record, events: record.events.filter((item) => item.id !== action.id) };
  } else throw appError('daeumkan/invalid', '지원하지 않는 변경입니다.');
  return { ...next, revision: record.revision + 1, updatedAt: now };
}

export function checkRecord(record, ownerId) {
  const invalid = () => { throw appError('daeumkan/data', '저장된 기록 형식을 확인할 수 없어요. 데이터를 덮어쓰지 않고 불러오기를 중단했어요.'); };
  if (!record || record.ownerId !== ownerId || !Number.isInteger(record.revision) || record.revision < 0 || !STATUSES.includes(record.status)) invalid();
  if (!FIELDS.every((field) => typeof record[field] === 'string') || Object.keys(validateJob(record, []).errors).length) invalid();
  if (record.sourceUrl.length > 2048 || record.region.length > 80 || !['인턴', '신입', '계약직', '현장실습', '기타'].includes(record.employmentType)) invalid();
  if (![record.createdAt, record.updatedAt].every((date) => typeof date === 'string' && Number.isFinite(Date.parse(date)))) invalid();
  if (!Array.isArray(record.history) || record.history.length > 200 || record.history.some((item) => !item || typeof item.id !== 'string' || !STATUSES.includes(item.from) || !STATUSES.includes(item.to) || !Number.isFinite(Date.parse(item.at)))) invalid();
  if (record.taskAutomation !== undefined && typeof record.taskAutomation !== 'boolean') invalid();
  if (!Array.isArray(record.tasks) || record.tasks.length > TASK_LIMIT || record.tasks.some((item) => !validStoredTask(item)) || new Set(record.tasks.map((task) => task.id)).size !== record.tasks.length) invalid();
  if (!Array.isArray(record.events) || record.events.length > EVENT_LIMIT || record.events.some((item) => !validStoredEvent(item)) || new Set(record.events.map((event) => event.id)).size !== record.events.length) invalid();
  return record;
}

export function flattenRecords(records) {
  return {
    jobs: records.map(({ tasks, events, ...job }) => job),
    tasks: records.flatMap((job) => job.tasks.filter((task) => !task.deleted).map((task) => ({ ...task, jobId: job.id }))),
    events: records.flatMap((job) => job.events.map((event) => ({ ...event, jobId: job.id }))),
  };
}
