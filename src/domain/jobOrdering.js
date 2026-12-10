import { daysUntil } from './dates.js';
import { ApplicationProgress } from './applicationState.js';

export class RecentFirstStrategy {
  sort(jobs) { return [...jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
}

export class DeadlineFirstStrategy {
  rank(job, today) {
    const remaining = job.deadlineKind === 'date' ? daysUntil(job.deadline, today) : null;
    return remaining === null || remaining < 0 || !new ApplicationProgress(job.status).isActive() ? Infinity : remaining;
  }

  sort(jobs, today) {
    return [...jobs].sort((a, b) => this.rank(a, today) - this.rank(b, today) || b.createdAt.localeCompare(a.createdAt));
  }
}

export const jobOrderingStrategies = Object.freeze({ recent: new RecentFirstStrategy(), deadline: new DeadlineFirstStrategy() });

export class JobOrdering {
  constructor(strategy = jobOrderingStrategies.recent) { this.setStrategy(strategy); }
  setStrategy(strategy) {
    if (typeof strategy?.sort !== 'function') throw new TypeError('정렬 전략에는 sort 메서드가 필요합니다.');
    this.strategy = strategy;
    return this;
  }
  sort(jobs, today) { return this.strategy.sort(jobs, today); }
}
