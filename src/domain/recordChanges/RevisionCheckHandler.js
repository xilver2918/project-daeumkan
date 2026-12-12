import { appError } from '../errors.js';
import { RecordChangeHandler } from './RecordChangeHandler.js';

// 1단계: 화면이 알고 있는 revision과 저장된 revision이 다르면 다른 창의 변경을 덮어쓰지 않도록 거절한다.
export class RevisionCheckHandler extends RecordChangeHandler {
  handle(request) {
    if (request.record.revision !== request.expectedRevision) {
      throw appError('daeumkan/conflict', '다른 창에서 기록이 바뀌었어요. 새로 불러온 뒤 다시 시도해주세요.');
    }
    return this.passOn(request);
  }
}
