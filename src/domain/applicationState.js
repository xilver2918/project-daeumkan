import { daysUntil } from './dates.js';
import { appError } from './errors.js';

export const STATUSES = Object.freeze(['관심', '지원 완료', '서류 합격', '면접', '최종 합격', '불합격', '지원 취소']);
export const CLOSED_STATUSES = new Set(['최종 합격', '불합격', '지원 취소']);

class ApplicationState {
  constructor(status) { this.status = status; }
  transitionTo(status) { return stateFor(status); }
  isActive() { return true; }
  countsInProgress() { return false; }
  deadlineSoon() { return false; }
  visibleTasks(tasks) { return tasks.filter((task) => !task.completed); }
}

export class InterestedState extends ApplicationState {
  deadlineSoon(job, today) {
    const remaining = daysUntil(job.deadline, today);
    return job.deadlineKind === 'date' && remaining !== null && remaining >= 0 && remaining <= 3;
  }
}

export class InProgressState extends ApplicationState {
  countsInProgress() { return true; }
}

export class ClosedState extends ApplicationState {
  isActive() { return false; }
  countsInProgress() { return false; }
  visibleTasks() { return []; }
}

function stateFor(status) {
  if (!STATUSES.includes(status)) throw appError('daeumkan/invalid', '올바른 지원 상태를 선택해주세요.');
  if (status === '관심') return new InterestedState(status);
  if (CLOSED_STATUSES.has(status)) return new ClosedState(status);
  return new InProgressState(status);
}

export class ApplicationProgress {
  #state;
  constructor(status) { this.#state = stateFor(status); }
  get status() { return this.#state.status; }
  isActive() { return this.#state.isActive(); }
  countsInProgress() { return this.#state.countsInProgress(); }
  deadlineSoon(job, today) { return this.#state.deadlineSoon(job, today); }
  visibleTasks(tasks) { return this.#state.visibleTasks(tasks); }

  changeTo(status) {
    if (status === this.status) return false;
    this.#state = this.#state.transitionTo(status);
    return true;
  }
}
