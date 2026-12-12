import { ApplicationProgress } from '../applicationState.js';
import { appError } from '../errors.js';
import { mergeGeneratedTasks } from '../tasks.js';
import { ActionChangeHandler } from './RecordChangeHandler.js';

export class StatusChangeHandler extends ActionChangeHandler {
  constructor() { super(['status']); }

  apply({ record, action, now }) {
    const progress = new ApplicationProgress(record.status);
    if (!progress.changeTo(action.status)) return record;
    if (record.history.length >= 200) throw appError('daeumkan/limit', '상태 이력을 200개까지 저장할 수 있어요.');
    const tasks = record.taskAutomation ? mergeGeneratedTasks(record.tasks, progress.taskTemplates(), record.id) : record.tasks;
    return { ...record, status: progress.status, tasks, history: [...record.history, { id: action.id, from: record.status, to: progress.status, at: now }] };
  }
}
