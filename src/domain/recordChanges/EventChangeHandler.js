import { appError } from '../errors.js';
import { eventFields, EVENT_LIMIT, validEventId } from '../events.js';
import { todayKey } from '../dates.js';
import { RecordChangeHandler } from './RecordChangeHandler.js';

export class EventChangeHandler extends RecordChangeHandler {
  constructor() { super(['eventAdd', 'eventEdit', 'eventRemove']); }

  apply({ record, action, now }) {
    if (action.type === 'eventAdd') {
      if (!validEventId(action.id)) throw appError('daeumkan/id', '올바르지 않은 일정 번호입니다.');
      const value = eventFields(action.value, { today: todayKey(new Date(now)) });
      const existing = record.events.find((event) => event.id === action.id);
      if (existing) {
        if (Object.entries(value).every(([key, field]) => (existing[key] ?? '') === field)) return record;
        throw appError('daeumkan/conflict', '이미 사용한 일정 번호입니다. 새로 불러와주세요.');
      }
      if (record.events.length >= EVENT_LIMIT) throw appError('daeumkan/limit', '공고별 전형 일정은 100개까지 저장할 수 있어요.');
      return { ...record, events: [...record.events, { id: action.id, ...value }] };
    }
    const event = record.events.find((item) => item.id === action.id);
    if (!event) throw appError('daeumkan/missing', '일정을 찾지 못했어요. 새로 불러와주세요.');
    if (action.type === 'eventEdit') {
      const value = eventFields(action.value, { today: todayKey(new Date(now)), originalDate: event.date });
      if (Object.entries(value).every(([key, field]) => (event[key] ?? '') === field)) return record;
      return { ...record, events: record.events.map((item) => item.id === action.id ? { ...item, ...value } : item) };
    }
    return { ...record, events: record.events.filter((item) => item.id !== action.id) };
  }
}
