import { ApplicationProgress } from '../applicationState.js';
import { appError } from '../errors.js';
import { mergeGeneratedTasks, taskFields, TASK_LIMIT, validTaskId } from '../tasks.js';
import { ActionChangeHandler } from './RecordChangeHandler.js';

export class TaskChangeHandler extends ActionChangeHandler {
  constructor() { super(['taskAutomation', 'task', 'taskAdd', 'taskEdit', 'taskRemove']); }

  apply({ record, action }) {
    let next;
    if (action.type === 'taskAutomation') {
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
    } else {
      const task = record.tasks.find((item) => item.id === action.id && !item.deleted);
      if (!task) throw appError('daeumkan/missing', '할 일을 찾지 못했어요. 새로 불러와주세요.');
      if (action.type === 'taskEdit') {
        const value = taskFields(action.value);
        if (Object.entries(value).every(([key, field]) => task[key] === field)) return record;
        next = { ...record, tasks: record.tasks.map((item) => item.id === action.id ? { ...item, ...value, userEdited: true } : item) };
      } else next = { ...record, tasks: task.templateKey
        ? record.tasks.map((item) => item.id === action.id ? { ...item, deleted: true, userEdited: true } : item)
        : record.tasks.filter((item) => item.id !== action.id) };
    }
    return next;
  }
}
