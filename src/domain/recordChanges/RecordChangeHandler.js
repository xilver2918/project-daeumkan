import { appError } from '../errors.js';

export class RecordChangeHandler {
  constructor(types) { this.types = types; this.next = null; }

  setNext(handler) { this.next = handler; return handler; }

  handle(request) {
    if (this.types.includes(request.action.type)) return this.apply(request);
    if (this.next) return this.next.handle(request);
    throw appError('daeumkan/invalid', '지원하지 않는 변경입니다.');
  }

  apply() { throw new Error('변경 처리자가 apply()를 구현해야 합니다.'); }
}
