# 다음칸 패턴 구조 설계

기준일: 2026-12-10 · 변경 전 기준: `dcd5524`

2026-12-11 확인: 아래 8종을 실제 기능에 연결했다. 구현 커밋·호출 위치·44개 테스트와 화면 검증 범위는 [패턴별 적용 근거](pattern-evidence.md)에 정리했다.

2026-12-13 추가: 할 일·일정 확장 후 커진 변경 처리에 책임 연쇄를 적용해 현재 9종이다. 아래 표는 최초 8종 설계이며 추가 구조·실제 호출·검사는 [14차 기록](implementation-14.md)을 따른다.

## 범위와 선택

검증된 인증·공고 저장 경로와 Firestore 문서 형식은 유지한다. 현재 동작하는 기능에서 역할을 분리하고, 이후 공고 가져오기·할 일 자동 생성·일정을 추가할 진입점을 마련한다. 이 설계 문서만으로 패턴 적용 완료를 계산하지 않는다.

최종 적용 대상으로 아래 8종을 선택한다. 수업에서 다룬 Singleton·Factory Method·Observer를 포함하고, 기존 후보 Builder·검사 체인 대신 실제 두 저장 모드에 연결할 생성·변환 구조를 선택한다. Abstract Factory는 함께 생성할 별도의 제품군이 없어 이번 구조에 넣지 않는다.

| 패턴 | 참여 요소·위치 | 현재 기능에서 맡을 역할 | 확인할 동작 |
|---|---|---|---|
| Singleton | `services/FirebaseRuntime.js` · `FirebaseRuntime.getInstance()` | Firebase 공통 연결 자원을 같은 실행 컨텍스트에서 공유 | 같은 객체·동시 초기화 1회·실패 후 재연결 |
| Factory Method | `application/WorkspaceFactory.js` · 기본 생성 절차와 Preview/Firebase 하위 생성자 | 공통 워크스페이스 생성 절차가 하위 클래스의 `createRepository()`를 호출 | 실제 두 모드에서 서로 다른 저장 제품 생성 |
| Adapter | `services/jobRepository.js` · `FirestoreJobRepositoryAdapter` | Firestore SDK 문서·타임스탬프·트랜잭션을 앱의 Repository 계약으로 변환 | 메모리 저장소와 같은 load/create/update/remove 계약 |
| Facade | `application/JobFacade.js` | 검사·저장·조회 상태·오류·성공 이벤트를 화면 대신 조율 | 저장 실패 때 기록 보존, 성공 때만 화면 반영 |
| Observer | `application/WorkspaceSubject.js` · 데이터 구독자와 알림 구독자 | 공통 update 계약으로 화면 데이터와 저장 알림을 독립 갱신 | 복수 등록·해제·예외 격리·저장 성공 후 통지 |
| Command | `application/TaskCommand.js` · `ToggleTaskCommand`, `CommandInvoker` | 할 일 변경을 객체로 보관하고 동일 작업을 되돌림 | 실행·되돌리기·재실행, 이후 수정과 충돌하면 거절 |
| Strategy | `domain/jobOrdering.js` · 최근순/마감순 전략과 정렬 Context | 현재 공고 목록의 정렬 방식을 실행 중 교체 | 메뉴 선택별 결과, 날짜 미정·종료 상태·원본 보존 |
| State | `domain/applicationState.js` · 관심/진행/종료 상태와 Context | 지원 상태별 마감 안내·활성 할 일·진행 집계 정책 위임 | 상태 변경 후 정책 교체, 같은 상태 중복 이력 방지 |

## 의존 관계

```mermaid
flowchart TD
    UI["React 화면"] --> Hook["공고·인증 훅"]
    Hook --> Facade["JobFacade"]
    Factory["WorkspaceFactory"] --> Facade
    Facade --> Repository["Repository 계약"]
    Repository --> Cloud["Firestore Adapter"]
    Repository --> Memory["메모리 저장소"]
    Facade --> Subject["WorkspaceSubject"]
    Subject --> Data["데이터 구독자"]
    Subject --> Notice["알림 구독자"]
```

화면은 저장 방식별 SDK를 직접 호출하지 않는다. React 훅은 Facade의 상태를 구독하고 화면에 필요한 값을 전달한다. SDK와 메모리 저장소의 선택은 워크스페이스 생성 시 한 번 수행한다.

## 생성과 수명

- FirebaseRuntime은 한 브라우저 실행 컨텍스트의 SDK 연결만 공유한다. 사용자 공고·선택 UID·화면 상태를 전역으로 보관하지 않는다. 다른 탭이나 HMR까지 단일 객체라고 보장하지 않는다.
- WorkspaceFactory는 미리보기 또는 로그인 사용자에 맞는 저장소와 Facade를 만든다. 사용자 UID가 바뀌면 워크스페이스도 교체한다.
- JobFacade와 Subject는 한 워크스페이스 수명을 따른다. 화면 구독은 생성 시 등록하고 제거 시 해제한다. 화면이 제거된 뒤 도착한 응답으로 성공 알림이나 화면 이동을 만들지 않는다.
- TaskCommand는 한 번의 할 일 조작을 표현한다. Firebase·워크스페이스 전체를 새로 만들지 않는다. 실행 결과의 revision으로 되돌리기 충돌을 검사한다.

## Repository 공통 계약

| 메서드 | 반환·규칙 |
|---|---|
| `load()` | 현재 사용자 범위의 공고 기록 배열 |
| `create(id, value)` | 고정 등록 ID로 저장한 공고. 같은 요청의 재시도는 중복 생성하지 않음 |
| `update(id, revision, action)` | revision 확인 후 갱신한 공고. 같은 상태면 중복 이력·쓰기 생략 |
| `remove(id, revision)` | revision 확인 후 삭제. 이미 없으면 종료 |

Firestore Adapter는 SDK Snapshot의 Timestamp를 앱의 날짜 문자열로 변환한다. 서버 저장 시각은 계속 serverTimestamp를 사용하고, SDK의 permission-denied 등의 오류를 숨기지 않는다. Firebase 저장 실패를 메모리 저장 성공으로 대체하지 않는다.

## 저장과 Observer의 경계

1. Facade가 입력과 작업 중복을 검사한다.
2. Repository에 하나의 저장 작업을 요청한다.
3. 성공하면 Facade가 읽기 모델을 갱신한다.
4. 데이터 구독자에게 상태를 통지한다.
5. 저장 성공 이벤트를 알림 구독자에게 통지한다.

구독자는 필수 데이터를 각각 저장하지 않는다. 구독자의 화면 처리 오류를 서버 저장 실패로 안내하지 않는다. 실패한 저장에서는 기존 기록을 유지하며 성공 이벤트를 발행하지 않는다.

## State와 Strategy의 차이

지원 상태는 저장된 업무 상태다. 관심 상태만 접수 마감 안내를 하고, 진행 상태는 진행 집계에 포함하며, 종료 상태는 활성 할 일·일정에서 제외한다. 상태를 정정할 수 있으며 필수 중간 단계를 강제하지 않는다.

정렬 전략은 사용자가 목록에서 고르는 계산 방식이다. 최근순·마감순 선택은 지원 상태를 바꾸지 않는다. State의 상태 객체와 Strategy의 정렬 객체를 별도의 역할로 둔다.

## 작업 단위와 증거

| 단위 | 변경 | 검증 |
|---|---|---|
| 1 | 이 설계 문서 | 기존 코드·수업 기준과 역할 대조 |
| 2 | Singleton·Firestore Adapter | 초기화 공유·실패 복구·기존 저장 계층 테스트 |
| 3 | Factory Method·Facade·Observer·Command, React 연결 | 저장 모드·성공/실패·구독 수명·되돌리기 충돌·화면 검증 |
| 4 | State·Strategy, 기존 도메인 함수 연결 | 기존 도메인 테스트와 상태·전략 교체 테스트 |
| 5 | 현재 구조·근거 정리 | 실제 호출 위치·전후 커밋·테스트·남은 한계 기록 |

단위 1~4는 각각 `a1946be`, `8d672f3`, `730c209`, `79c2661`에 기록했다. 단위 5에서 적용 근거와 진행표를 현재 구조에 맞췄다. 보고서 초안은 계속 별도로 두고 커밋하지 않는다.
