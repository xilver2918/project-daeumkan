# 14차 구현·검증: 변경 요청의 책임 연쇄

기준일: 2026-12-13 · 적용 전 `cb14f84` · 구현 `d3332e4`

## 문제와 선택

공고 정보·지원 상태·할 일·일정 기능이 늘면서 `reviseRecord()`가 10종 요청을 긴 조건문으로 처리하게 됐다. 정보 수정, 상태와 자동 할 일 연계, 할 일 CRUD, 일정 CRUD의 세부 규칙을 한 함수에서 알아야 했다.

책임 연쇄 패턴으로 요청을 담당 처리자에게 전달한다. 담당이 아니면 다음 처리자로 넘기고, 담당이면 처리한 결과를 반환하며 연쇄를 멈춘다. 처리 중 검증 오류가 나면 다른 처리자가 대신 저장하지 않고 그대로 전달한다. 끝까지 담당이 없으면 기존의 지원하지 않는 변경 오류를 반환한다.

입력 검사를 단계로 나누는 초기 후보와는 적용 대상이 다르다. 단순 입력 검사는 기존 함수를 유지하고, 실제로 커진 변경 처리의 책임을 네 묶음으로 나눈다. 별도 기능을 추가하거나 기존 Command를 다시 세지 않는다.

## 참여 요소와 실제 호출

| 요소 | 역할·책임 |
|---|---|
| `RecordChangeHandler` | Handler. 담당 요청 유형과 다음 처리자를 가지며 handle에서 처리 또는 전달 |
| `InfoChangeHandler` | edit, 공고 정보 필드만 수정 |
| `StatusChangeHandler` | status, 상태 전환·이력·단계별 자동 할 일 |
| `TaskChangeHandler` | taskAutomation/task/taskAdd/taskEdit/taskRemove, 할 일 규칙 |
| `EventChangeHandler` | eventAdd/eventEdit/eventRemove, 일정 규칙·작성 날짜 범위 |
| `createRecordChangeChain` | 정보 → 상태 → 할 일 → 일정으로 연결하고 첫 처리자 반환 |
| `reviseRecord` | Client. 공통 revision 검사 후 첫 처리자 호출, 변경 시 순번·수정 시각 갱신 |

호출 경로는 React → JobFacade → Memory/Firestore Repository → reviseRecord → 연쇄 → 결과 반환이다. 계정 전체 개수·DB 트랜잭션은 Repository, 지원 단계별 정책은 State, 실행·되돌리기는 Command에 남긴다.

```mermaid
classDiagram
    class RecordChangeHandler {
        types
        next
        setNext(handler)
        handle(request)
        apply(request)
    }
    RecordChangeHandler --> RecordChangeHandler : next
    RecordChangeHandler <|-- InfoChangeHandler
    RecordChangeHandler <|-- StatusChangeHandler
    RecordChangeHandler <|-- TaskChangeHandler
    RecordChangeHandler <|-- EventChangeHandler
```

핵심 코드는 [공통 처리자](../src/domain/recordChanges/RecordChangeHandler.js), [연결 구성](../src/domain/recordChanges/createRecordChangeChain.js), [공통 진입점](../src/domain/records.js)에 있다. 공고 필드 목록과 추출 함수는 순환 의존 없이 두 곳에서 쓰도록 [recordFields](../src/domain/recordFields.js)로 옮겼으며 기존 jobFields 내보내기도 유지했다.

## 전후와 한계

| 항목 | 적용 전 | 적용 후 |
|---|---|---|
| 요청 선택 | reviseRecord의 긴 if/else | Handler가 자기 유형을 처리하거나 다음으로 전달 |
| 기능별 변경 | 같은 함수에서 다른 기능의 분기와 함께 수정 | 해당 처리자의 규칙 수정 |
| 공통 제어 | revision 검사·무변경·순번 갱신이 함수에 섞임 | 공통 진입점은 검사·호출·무변경·순번 갱신 유지 |
| 저장·화면 | Facade와 두 Repository가 reviseRecord 호출 | 동일한 공개 계약 유지 |

짧은 함수라면 기존 조건문이나 유형별 함수 표가 더 단순하다. 이번에는 작업별 규칙이 함께 커져 네 책임을 나눴다. 파일과 간접 호출이 늘며, 새 작업군은 처리자와 연결 구성을 함께 추가해야 한다. 앞 처리자들이 지나가므로 무조건 O(1) 선택이라고 설명하지 않는다. 네 처리자의 담당 유형은 현재 서로 겹치지 않는다.

## 확인한 결과

- 기존 107개 검사 유지, 연쇄의 전달·처리 중단·오류 전파·여러 공고 간 분리·공통 revision 경계 검사 4개 추가. **npm test 111개 통과**, 실패·건너뜀 0개.
- **npm run build 성공**, 62개 모듈. git diff --check 통과.
- 화면·저장 형식·Rules는 변경하지 않았다. UI 전체와 Rules 20개를 이번에 다시 실행하지 않았다. Rules 결과와 실제 개수 전환 근거는 [13차 기록](implementation-13.md)을 따른다.
- 작업용 로컬 브랜치에서 구현한 뒤 사용자의 main 단일 운영 요청에 따라 main을 fast-forward하고 해당 브랜치를 삭제했다. 이 작업으로 PR을 만들거나 main 이력을 재작성하지 않았다.

이번 책임 연쇄로 적용 패턴은 기존 8종에서 **9종**이 됐다. 서비스 기능 8개 묶음과 디자인 패턴 수는 구분한다. 보고서 초안은 별도로 갱신하고 커밋하지 않는다.
