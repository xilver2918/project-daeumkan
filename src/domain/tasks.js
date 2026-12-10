import { validDate } from './dates.js';
import { appError } from './errors.js';

export const TASK_LIMIT = 200;
export const TASK_TEMPLATES = Object.freeze({
  interested: Object.freeze([
    { key: 'application-review', title: '지원 자격·제출 서류 확인' },
    { key: 'application-prepare', title: '지원서 작성·제출 준비' },
  ]),
  submitted: Object.freeze([
    { key: 'receipt-check', title: '접수 여부 확인' },
    { key: 'next-stage-check', title: '후속 전형 일정 확인' },
  ]),
  followup: Object.freeze([
    { key: 'followup-details', title: '후속 전형 안내 확인' },
    { key: 'followup-prepare', title: '후속 전형 준비' },
  ]),
  interview: Object.freeze([
    { key: 'interview-details', title: '면접 장소·방식 확인' },
    { key: 'interview-prepare', title: '면접 준비' },
  ]),
});
const templateKeys = new Set(Object.values(TASK_TEMPLATES).flat().map((item) => item.key));
export const validTaskId = (id) => typeof id === 'string' && /^[a-zA-Z0-9-]{1,200}$/.test(id);

export function validateTask(values = {}) {
  const errors = {};
  const title = typeof values.title === 'string' ? values.title.trim() : '';
  const dueDate = values.dueDate ?? '';
  const dueTime = values.dueTime ?? '';
  if (!title || title.length > 120) errors.title = '할 일을 1~120자로 입력해주세요.';
  if (dueDate !== '' && !validDate(dueDate)) errors.dueDate = '올바른 기한 날짜를 입력해주세요.';
  if (typeof dueDate !== 'string') errors.dueDate = '올바른 기한 날짜를 입력해주세요.';
  if (typeof dueTime !== 'string' || (dueTime !== '' && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(dueTime))) errors.dueTime = '올바른 시간을 입력해주세요.';
  if (dueTime && !dueDate) errors.dueDate = '시간을 지정하려면 날짜도 입력해주세요.';
  return { errors, value: { title, dueDate, dueTime } };
}

export function taskFields(value) {
  const result = validateTask(value);
  if (Object.keys(result.errors).length) throw appError('daeumkan/invalid', Object.values(result.errors)[0]);
  return result.value;
}

export function validStoredTask(task) {
  return !!task && validTaskId(task.id) && Object.keys(validateTask(task).errors).length === 0
    && typeof task.title === 'string' && task.title === task.title.trim()
    && typeof task.dueDate === 'string' && typeof task.dueTime === 'string' && typeof task.completed === 'boolean'
    && (task.templateKey === undefined || task.templateKey === '' || templateKeys.has(task.templateKey))
    && (task.userEdited === undefined || typeof task.userEdited === 'boolean')
    && (task.deleted === undefined || typeof task.deleted === 'boolean');
}

export function mergeGeneratedTasks(tasks, templates, jobId) {
  const known = new Set(tasks.map((task) => task.templateKey).filter(Boolean));
  const additions = templates.filter((template) => !known.has(template.key)).map((template) => ({
    id: `auto-${jobId}-${template.key}`, title: template.title, dueDate: '', dueTime: '', completed: false,
    templateKey: template.key, userEdited: false, deleted: false,
  }));
  if (additions.some((task) => !validTaskId(task.id))) throw appError('daeumkan/id', '자동 할 일을 만들 공고 번호가 필요해요.');
  if (tasks.length + additions.length > TASK_LIMIT) throw appError('daeumkan/limit', '공고별 할 일은 삭제한 자동 항목의 기록을 포함해 200개까지 저장할 수 있어요.');
  return additions.length ? [...tasks, ...additions] : tasks;
}
