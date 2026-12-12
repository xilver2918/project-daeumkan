import { RevisionCheckHandler } from './RevisionCheckHandler.js';
import { ClosedJobPolicyHandler } from './ClosedJobPolicyHandler.js';
import { RevisionStampHandler } from './RevisionStampHandler.js';
import { InfoChangeHandler } from './InfoChangeHandler.js';
import { StatusChangeHandler } from './StatusChangeHandler.js';
import { TaskChangeHandler } from './TaskChangeHandler.js';
import { EventChangeHandler } from './EventChangeHandler.js';

// 버전 충돌 검사 → 종료 공고 규칙 → 버전 갱신 → 종류별 변경 적용(정보·상태·할 일·일정)
export function createRecordChangeChain() {
  const first = new RevisionCheckHandler();
  first.setNext(new ClosedJobPolicyHandler())
    .setNext(new RevisionStampHandler())
    .setNext(new InfoChangeHandler())
    .setNext(new StatusChangeHandler())
    .setNext(new TaskChangeHandler())
    .setNext(new EventChangeHandler());
  return first;
}
