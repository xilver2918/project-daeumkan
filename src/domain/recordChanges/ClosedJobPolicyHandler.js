import { ApplicationProgress } from '../applicationState.js';
import { appError } from '../errors.js';
import { RecordChangeHandler } from './RecordChangeHandler.js';

// 종료 상태에서 막는 변경: 할 일·일정의 추가·수정·완료 처리와 자동 생성 설정.
// 상태 변경(재개), 공고 정보 수정, 할 일·일정 삭제는 허용한다.
export const PLAN_CHANGE_TYPES = Object.freeze(['task', 'taskAdd', 'taskEdit', 'taskAutomation', 'eventAdd', 'eventEdit']);

export const CLOSED_JOB_MESSAGE = '종료된 공고의 할 일과 일정은 추가·수정할 수 없어요. 지원 상태를 바꾼 뒤 다시 시도해주세요.';

// 2단계: 지원 상태(State)가 계획 변경을 받지 않으면 거절한다.
export class ClosedJobPolicyHandler extends RecordChangeHandler {
  handle(request) {
    const { record, action } = request;
    if (PLAN_CHANGE_TYPES.includes(action.type) && !new ApplicationProgress(record.status).acceptsPlanChanges()) {
      throw appError('daeumkan/closed', CLOSED_JOB_MESSAGE);
    }
    return this.passOn(request);
  }
}
