import { daysUntil, validDate, weekDates } from './dates.js';

export const STATUSES = ['관심', '지원 완료', '서류 합격', '면접', '최종 합격', '불합격', '지원 취소'];
export const CLOSED_STATUSES = new Set(['최종 합격', '불합격', '지원 취소']);
export const DEADLINE_KINDS = {
  date: '날짜 지정', rolling: '상시 채용', filled: '채용 시 마감', unknown: '마감일 미확인',
};

export function normalizeUrl(value) {
  if (!value?.trim()) return '';
  const url = new URL(value.trim());
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('http 또는 https 링크를 입력해주세요.');
  url.hash = '';
  return url.toString();
}

export function validateJob(values, jobs, editingId = null) {
  const errors = {};
  const company = values.company?.trim() ?? '';
  const title = values.title?.trim() ?? '';
  if (!company || company.length > 80) errors.company = '회사명을 1~80자로 입력해주세요.';
  if (!title || title.length > 120) errors.title = '공고명·직무를 1~120자로 입력해주세요.';
  if (!Object.hasOwn(DEADLINE_KINDS, values.deadlineKind)) errors.deadlineKind = '마감 유형을 선택해주세요.';
  if (values.deadlineKind === 'date' && !validDate(values.deadline)) errors.deadline = '올바른 마감일을 입력해주세요.';
  if ((values.notes?.length ?? 0) > 2000) errors.notes = '메모는 2,000자 이내로 입력해주세요.';
  if ((values.region?.trim().length ?? 0) > 80) errors.region = '근무 지역은 80자 이내로 입력해주세요.';
  if (!['인턴', '신입', '계약직', '현장실습', '기타'].includes(values.employmentType)) errors.employmentType = '채용 유형을 선택해주세요.';
  let sourceUrl = '';
  try {
    sourceUrl = normalizeUrl(values.sourceUrl);
    if (sourceUrl.length > 2048) errors.sourceUrl = '링크는 2,048자 이내로 입력해주세요.';
    if (sourceUrl && jobs.some((job) => job.id !== editingId && job.sourceUrl && normalizeUrl(job.sourceUrl) === sourceUrl)) {
      errors.sourceUrl = '이미 저장한 공고 링크입니다. 내 공고에서 기존 기록을 확인해주세요.';
    }
  } catch {
    errors.sourceUrl = 'http 또는 https로 시작하는 올바른 링크를 입력해주세요.';
  }
  return { errors, value: { company, title, sourceUrl, region: values.region?.trim() ?? '', employmentType: values.employmentType, deadlineKind: values.deadlineKind, notes: values.notes?.trim() ?? '', deadline: values.deadlineKind === 'date' ? values.deadline : '' } };
}

export function deadlineLabel(job, today) {
  if (job.deadlineKind !== 'date') return DEADLINE_KINDS[job.deadlineKind] ?? DEADLINE_KINDS.unknown;
  const days = daysUntil(job.deadline, today);
  if (days === null) return '마감일 확인 필요';
  if (days < 0) return '접수 종료';
  return `${job.deadline.slice(5).replace('-', '.')} · ${days === 0 ? 'D-day' : `D-${days}`}`;
}

export function isDeadlineSoon(job, today) {
  const remaining = daysUntil(job.deadline, today);
  return job.status === '관심' && job.deadlineKind === 'date' && remaining !== null && remaining >= 0 && remaining <= 3;
}

export function dashboardSummary(jobs, events, today) {
  const week = new Set(weekDates(today));
  const activeIds = new Set(jobs.filter((job) => !CLOSED_STATUSES.has(job.status)).map((job) => job.id));
  return {
    active: jobs.filter((job) => job.status !== '관심' && !CLOSED_STATUSES.has(job.status)).length,
    urgent: jobs.filter((job) => isDeadlineSoon(job, today)).length,
    events: events.filter((event) => activeIds.has(event.jobId) && week.has(event.date)).length,
  };
}

export function filterJobs(jobs, { query = '', status = '전체', region = '전체', sort = 'recent' }, today) {
  const needle = query.trim().toLocaleLowerCase();
  const result = jobs.filter((job) =>
    (!needle || `${job.company} ${job.title} ${job.notes}`.toLocaleLowerCase().includes(needle)) &&
    (status === '전체' || job.status === status) &&
    (region === '전체' || job.region === region));
  if (sort === 'deadline') {
    return result.sort((a, b) => {
      const rank = (job) => {
        const remaining = job.deadlineKind === 'date' ? daysUntil(job.deadline, today) : null;
        return remaining === null || remaining < 0 || CLOSED_STATUSES.has(job.status) ? Infinity : remaining;
      };
      return rank(a) - rank(b) || b.createdAt.localeCompare(a.createdAt);
    });
  }
  return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function visibleTasks(tasks, jobs) {
  const active = new Set(jobs.filter((job) => !CLOSED_STATUSES.has(job.status)).map((job) => job.id));
  return tasks.filter((task) => !task.completed && active.has(task.jobId));
}
