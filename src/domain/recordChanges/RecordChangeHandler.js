import { appError } from '../errors.js';

// 공고 변경 요청을 다루는 처리자의 공통 연결 구조.
// 각 처리자는 요청을 직접 끝내거나(반환·거절) passOn()으로 다음 처리자에게 넘긴다.
export class RecordChangeHandler {
  next = null;

  setNext(handler) { this.next = handler; return handler; }

  handle(request) { return this.passOn(request); }

  passOn(request) {
    if (!this.next) throw appError('daeumkan/invalid', '지원하지 않는 변경입니다.');
    return this.next.handle(request);
  }
}

// 요청 종류(action.type)가 맞으면 실제 변경을 적용하고, 아니면 다음 처리자에게 넘긴다.
export class ActionChangeHandler extends RecordChangeHandler {
  constructor(types) { super(); this.types = types; }

  handle(request) {
    if (this.types.includes(request.action.type)) return this.apply(request);
    return this.passOn(request);
  }

  apply() { throw new Error('변경 처리자가 apply()를 구현해야 합니다.'); }
}
