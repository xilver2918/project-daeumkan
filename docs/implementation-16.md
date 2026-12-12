# 16차 구현·검증: 단계별 검사 책임 연쇄와 종료 공고 규칙

기준일: 2026-12-13 · 적용 전 `8532bea` · Issue #15

## 문제

14차의 책임 연쇄는 요청 종류(`action.type`)에 맞는 처리자 하나를 고르는 구조였다. 처리자마다 하는 일은 분리됐지만, 동작만 보면 `switch (action.type)`을 클래스로 나눈 것과 차이가 작았다. revision 충돌 검사와 "바뀐 경우에만 revision 올리기"는 연쇄 밖의 `reviseRecord()`에 직접 남아 있었다.

종료된 공고에 대한 서비스 규칙도 없었다. 최종 합격·불합격·지원 취소 공고도 할 일과 일정을 계속 추가·수정할 수 있었다. 과제 안내문은 서비스 규칙의 예로 "완료한 항목의 수정 제한"을 든다.

## 바꾼 구조

변경 요청이 검사 단계를 차례로 지나가게 했다. 각 단계는 거절하거나, 통과시켜 다음 단계로 넘기거나, 다음 단계의 결과를 받아 후처리한다.

```
reviseRecord(record, expectedRevision, action, now)
  → ① RevisionCheckHandler      revision이 다르면 daeumkan/conflict로 거절
  → ② ClosedJobPolicyHandler    종료 공고의 계획 변경이면 daeumkan/closed로 거절
  → ③ RevisionStampHandler      뒤 단계의 결과가 원본과 다를 때만 revision+1, updatedAt 갱신
  → ④ Info → Status → Task → Event   요청 종류에 맞는 처리자가 변경 적용
```

| 요소 | 역할 |
|---|---|
| `RecordChangeHandler` | 공통 Handler. `setNext`, `handle`, `passOn`. 다음 처리자가 없으면 지원하지 않는 변경으로 거절 |
| `ActionChangeHandler` | 요청 종류가 맞으면 `apply`, 아니면 `passOn` (기존 Info·Status·Task·Event 처리자의 부모) |
| `RevisionCheckHandler` | 다른 창에서 바뀐 기록을 덮어쓰지 않도록 가장 먼저 검사 |
| `ClosedJobPolicyHandler` | 지원 상태 State의 `acceptsPlanChanges()`가 false이면 계획 변경 거절 |
| `RevisionStampHandler` | 변경이 없으면 원본을 그대로 반환해 저장소가 쓰기를 생략하게 함 |
| `createRecordChangeChain` | ①→②→③→④ 순서로 연결 |
| `reviseRecord` | Client. 요청 하나를 만들어 첫 처리자에게 넘김 |

`reviseRecord()`의 조건문은 모두 연쇄로 옮겼다. 새 검사가 필요하면 `RecordChangeHandler`를 상속한 클래스를 만들어 연결 위치에 끼우면 되고, `reviseRecord()`나 기존 처리자는 고치지 않는다.

```mermaid
classDiagram
    class RecordChangeHandler {
        next
        setNext(handler)
        handle(request)
        passOn(request)
    }
    class ActionChangeHandler {
        types
        apply(request)
    }
    RecordChangeHandler --> RecordChangeHandler : next
    RecordChangeHandler <|-- RevisionCheckHandler
    RecordChangeHandler <|-- ClosedJobPolicyHandler
    RecordChangeHandler <|-- RevisionStampHandler
    RecordChangeHandler <|-- ActionChangeHandler
    ActionChangeHandler <|-- InfoChangeHandler
    ActionChangeHandler <|-- StatusChangeHandler
    ActionChangeHandler <|-- TaskChangeHandler
    ActionChangeHandler <|-- EventChangeHandler
    ClosedJobPolicyHandler ..> ApplicationProgress : acceptsPlanChanges()
```

## 종료 공고 규칙

지원 상태가 최종 합격·불합격·지원 취소(`ClosedState`)인 공고에 적용한다.

| 동작 | 종료 공고 |
|---|---|
| 할 일 추가·수정·완료 체크, 기본 할 일 자동 추가 설정 | 거절 |
| 전형 일정 추가·수정 | 거절 |
| 지원 상태 변경 (실수로 종료 처리한 공고 재개) | 허용 |
| 공고 정보·메모 수정 | 허용 |
| 할 일·일정 삭제, 공고 삭제 | 허용 |

거절할 때 안내: "종료된 공고의 할 일과 일정은 추가·수정할 수 없어요. 지원 상태를 바꾼 뒤 다시 시도해주세요."

허용 여부는 State 패턴이 결정한다. `ApplicationState.acceptsPlanChanges()`는 true를, `ClosedState`는 false를 반환한다. 연쇄의 ② 단계는 이 결과만 묻고 상태 이름 목록을 따로 갖지 않는다.

화면에서는 회원 모드의 종료 공고 상세에서 할 일·일정의 추가·수정·체크·자동 추가 설정을 비활성화하고 같은 안내를 표시한다. 삭제 버튼은 남긴다. 화면을 거치지 않은 요청도 ② 단계에서 거절되며, 이 오류는 `JobFacade`의 공통 오류 대신 각 관리 영역에 표시한다.

이 규칙은 앱 계층(도메인 연쇄)에서 적용한다. Firestore Security Rules는 바꾸지 않았으므로, 앱을 거치지 않고 서버에 직접 보내는 요청까지 막지는 않는다. 소유자 외 접근은 기존 Rules가 계속 거절한다.

## 검증

| 실행 | 결과 |
|---|---|
| `npm test` | **116개 통과** (기존 111개 + 신규 5개), 실패 0 |
| `npm run build` | 성공 |
| 미리보기 화면 확인 | 공고 목록과 상세 대화상자 정상 표시, 콘솔 오류 0 |

`tests/record-change-chain.test.js`에 추가한 검사:

- 검사 처리자가 통과하면 다음으로 넘기고, 거절하면 뒤 처리자를 실행하지 않는다.
- revision 충돌 검사가 종료 공고 규칙보다 먼저 실행된다.
- 종료 공고에서 6종 계획 변경이 모두 `daeumkan/closed`로 거절되고 기록이 바뀌지 않는다.
- 종료 공고에서도 상태 재개, 정보 수정, 할 일·일정 삭제는 허용되고, 재개 후에는 할 일 추가가 다시 가능하다.
- 변경이 없으면 원본을 그대로 반환하고, 변경이 있으면 revision과 수정 시각을 올린다.

확인하지 못한 범위: 회원 로그인 상태의 종료 공고 화면(비활성화와 안내 문구)은 테스트 계정으로 직접 확인해야 한다. 미리보기는 조회 전용이라 이 안내 대신 회원 안내가 나온다.

## 장점과 비용

- 장점: 검사를 추가·제거·순서 변경할 때 연결만 바꾸면 된다. `reviseRecord()`는 요청 전달만 맡는다. 종료 규칙은 State와 협력해 상태 이름을 중복으로 갖지 않는다.
- 비용: 클래스와 호출 단계가 늘었다. ③ 단계는 다음 처리자의 결과를 받아 후처리하므로, 단계 순서를 바꾸면 결과가 달라질 수 있다. 연결 순서는 `createRecordChangeChain()` 한곳에서 관리한다.

## 후속 수정: Rules CI 실패 (Issue #20)

PR #19를 병합한 뒤 GitHub Actions의 Firestore Security Rules 작업이 실패했다. 일정 300개 한도 테스트가 불합격 공고의 일정을 수정해 "한도에서도 수정은 허용된다"를 확인하고 있었고, 새 종료 공고 규칙이 이 수정을 `daeumkan/closed`로 거절했다. 단위 테스트는 통과했지만 Java 에뮬레이터가 필요한 Rules 테스트를 PR 전에 로컬에서 실행하지 않았고, CI 결과를 확인하기 전에 병합한 것이 원인이다.

테스트를 새 규칙에 맞게 고쳤다. 종료 공고의 일정 수정은 거절되는지 확인하고, 한도 상태의 수정 허용은 진행 중 공고로, 종료 공고의 일정 삭제와 개수 복구는 기존대로 확인한다. 수정 후 로컬 에뮬레이터(`npm run test:rules`)에서 20개가 모두 통과했다. 이후에는 PR의 두 CI 작업이 모두 통과한 것을 확인한 뒤 병합한다.
