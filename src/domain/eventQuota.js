import { appError } from './errors.js';

export const ACCOUNT_EVENT_LIMIT = 300;
export const countStoredEvents = (records) => records.reduce((sum, record) => sum + (Array.isArray(record.events) ? record.events.length : 0), 0);
export const eventUsage = (count, ready = true) => ({ count, limit: ACCOUNT_EVENT_LIMIT, ready });

export function validEventQuota(value) {
  return !!value && Number.isInteger(value.count) && value.count >= 0
    && Number.isInteger(value.revision) && value.revision >= 0
    && typeof value.lastJobId === 'string' && (value.lastJobId === '' || /^[a-zA-Z0-9-]{1,128}$/.test(value.lastJobId));
}

export function nextEventCount(count, delta) {
  if (!Number.isInteger(count) || count < 0 || !Number.isInteger(delta) || count + delta < 0) {
    throw appError('daeumkan/quota-data', '저장된 일정 개수를 확인할 수 없어요. 새로 불러와주세요.');
  }
  if (delta > 0 && count + delta > ACCOUNT_EVENT_LIMIT) {
    throw appError('daeumkan/limit', '계정당 전형 일정은 300개까지 저장할 수 있어요. 기존 일정을 삭제한 뒤 추가해주세요.');
  }
  return count + delta;
}
