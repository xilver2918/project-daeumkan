import { RecordChangeHandler } from './RecordChangeHandler.js';

// 3단계: 뒤 처리자가 만든 결과를 받아, 실제로 바뀐 경우에만 revision과 수정 시각을 올린다.
// 바뀐 내용이 없으면 원래 기록을 그대로 돌려줘 저장소가 쓰기를 생략하게 한다.
export class RevisionStampHandler extends RecordChangeHandler {
  handle(request) {
    const next = this.passOn(request);
    if (next === request.record) return request.record;
    return { ...next, revision: request.record.revision + 1, updatedAt: request.now };
  }
}
