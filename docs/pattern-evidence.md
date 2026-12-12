# 패턴 9종의 실제 연결과 검증

현재는 책임 연쇄를 포함한 **9종**이며, 2026-12-13 현재 소스와 실제 호출 경로 대조는 [15차 기록](implementation-15.md)에 있다. 아래 본문은 최초 8종 도입 당시의 전후 기록을 보존하고, 9번째 책임 연쇄는 [14차 기록](implementation-14.md)에 별도로 설명한다.

구현 기준: `79c2661` · 변경 전 기준: `dcd5524` · 자동화 재검증: 2026-12-11

이 문서는 패턴 구조를 도입한 시점의 기록이다. 이후 할 일·본문 입력 보조·일정 CRUD를 추가했고 단위/저장 대역 테스트는 72개로 늘었다. 할 일과 Rules 검증은 [5차 기록](implementation-05.md), 최신 본문·일정 결과는 [6차 기록](implementation-06.md)에 있다. 아래의 44개 결과와 한계는 당시 범위를 나타낸다.

수업자료 검토 후 현재 기능에서 확인할 수 있는 8종을 선택했다. 기존 후보의 Builder·Chain of Responsibility는 충분한 역할이 없어 제외하고, 실제 두 저장 모드의 생성과 Firebase 공통 자원 관리에 Factory Method·Singleton을 적용했다. 자세한 책임·수명·저장 계약은 [구조 설계](pattern-architecture.md)에 있다. Firestore 문서 형식·저장 경로·Security Rules는 이번 리팩터링에서 바꾸지 않았다.

미리보기의 현재 정책은 조회 전용이며 변경 요청은 공통 Facade에서 거절한다. 아래 미리보기 등록·완료·되돌리기는 구조 도입 당시의 검증이다. 회원 경로의 패턴은 유지하며 변경 차단과 회원 모드 회귀 근거는 [10차 기록](implementation-10.md)을 따른다. 현재는 변경 책임 연쇄를 추가해 총 9종이다. 최신 단위/저장 대역 테스트는 111개이며 Rules 검사는 20개다. 달력 이름·날짜 범위·계정 한도는 기존 Adapter·Facade·Observer 경로로 적용했고 새 패턴으로 세지 않는다. 검증은 [13차 기록](implementation-13.md)을 따른다. 일정 화면 재구성은 [12차 기록](implementation-12.md)을 따른다. 편집 충돌과 저장·조회 복구의 후속 검증은 [11차 기록](implementation-11.md)에 있다.

## 1. Singleton: Firebase 연결 관리

- 문제: 연결을 요청하는 여러 호출자가 같은 SDK 초기화 결과를 사용해야 하며, 초기화 실패는 이후 재시도할 수 있어야 한다.
- 참여 요소: [FirebaseRuntime](../src/services/FirebaseRuntime.js)의 `getInstance`, `connect`; [Firebase 연결](../src/services/firebase.js)의 `getFirebaseServices`.
- 실제 호출: 인증 훅 → `getFirebaseServices()` → `FirebaseRuntime.getInstance().connect(initialize)` → SDK 로드·앱·인증·DB 초기화. 내부 Symbol로 직접 생성을 제한하고 하나의 비동기 연결 결과를 공유한다.
- 전후: `dcd5524`의 모듈 Promise 캐시를 `8d672f3`에서 생성과 재사용을 통제하는 객체로 분리했다. 기존 Promise 캐시와 별도로 두 패턴을 계산하지 않는다.
- 검증: [runtime.test.js](../tests/runtime.test.js)의 같은 객체·직접 생성 거절, 동시 호출 초기화 1회, 실패 후 재시도.
- 비용·한계: 전역 객체 의존성이 생긴다. 사용자별 기록·UID는 이 객체에 두지 않는다. 다른 탭·다른 모듈 실행·HMR까지 단일 객체라고 보장하지 않는다.

```mermaid
sequenceDiagram
    participant F as getFirebaseServices
    participant R as FirebaseRuntime
    participant S as Firebase SDK
    F->>R: getInstance().connect(initialize)
    R->>S: 첫 연결 초기화
    F->>R: 동시에 추가 connect 요청
    R-->>F: 진행 중인 같은 Promise 반환
    alt 초기화 성공
        S-->>R: auth·db·SDK
        R-->>F: 공유 결과
        F->>R: 이후 connect 요청
        R-->>F: 기존 연결 결과
    else 초기화 실패
        S-->>R: 오류
        R->>R: connection 비우기
        R-->>F: 오류 전달
        F->>R: 다음 요청으로 재시도
        R->>S: 새 초기화
    end
```

## 2. Factory Method: 워크스페이스 생성

- 문제: 미리보기와 로그인 모드는 서로 다른 저장소를 사용하지만 화면은 같은 조율·구독 구조를 사용해야 한다.
- 참여 요소: [WorkspaceFactory](../src/application/WorkspaceFactory.js), `PreviewWorkspaceFactory`, `FirebaseWorkspaceFactory`, `JobFacade`, 저장소 두 종류.
- 실제 호출: [App](../src/App.jsx)의 `useMemo` → 구체 생성자의 `createWorkspace()` → 기본 클래스가 `this.createRepository()` 호출 → 하위 클래스가 메모리 또는 Firestore 제품 반환 → 공통 `JobFacade` 생성.
- 전후: `8d672f3`에서는 화면·훅이 모드를 구분했다. `730c209`에서 기본 생성 절차와 재정의되는 생성 메서드를 연결했다. 모드별 if문만 있는 단순 팩토리가 아니며, 관련 제품군을 만들지 않으므로 Abstract Factory로 계산하지 않는다.
- 검증: [workspace.test.js](../tests/workspace.test.js)의 두 하위 생성자 실제 제품·초기 데이터, 새 미리보기 간 데이터 분리.
- 비용·한계: 제품이 두 종류뿐인데 생성자 계층이 추가된다. 현재는 저장소 생성만 다르며 추가 제품군 생성은 없다.

## 3. Adapter: Firestore와 저장 계약 연결

- 문제: SDK의 Snapshot·Timestamp·트랜잭션을 화면과 공통 저장 계층에 직접 노출하면 미리보기와 같은 방식으로 사용할 수 없다.
- 참여 요소: [FirestoreJobRepositoryAdapter](../src/services/jobRepository.js), Firestore SDK, [MemoryJobRepository](../src/services/MemoryJobRepository.js), Repository 소비자인 `JobFacade`.
- 실제 호출: Facade의 `load/create/update/remove` → Adapter가 사용자 경로와 SDK 요청으로 변환 → `read(snapshot)`에서 날짜를 ISO 문자열로 변환·기록 검사 → 앱 기록 반환. 서버 저장 시각에는 `serverTimestamp`를 사용한다.
- 전후: `dcd5524`의 저장 함수·반환 객체를 `8d672f3`에서 명시적 Adapter 클래스로 분리했고, `730c209`에서 메모리 저장소와 동일 계약으로 사용했다. 단순 이름 변경에 더해 실제 SDK 형식 변환과 두 제품의 대체 경로를 확인한다.
- 검증: [repository.test.js](../tests/repository.test.js) 11개. Timestamp 변환, 고정 ID 재시도, revision 충돌, 상태 이력, 실패 전달, 잘못된 기록 거절, 계정 변경 전후 중단을 검사한다.
- 비용·한계: SDK 의존성은 Adapter 내부에 남는다. 대역 테스트가 실제 Security Rules를 실행하지는 않는다. 실제 서버 권한 검증은 별도 기록이다.

```mermaid
classDiagram
    direction TB
    class WorkspaceFactory {
        createWorkspace()
        createRepository()
    }
    class PreviewWorkspaceFactory {
        createRepository()
    }
    class FirebaseWorkspaceFactory {
        createRepository()
    }
    class JobFacade {
        refresh()
        create()
        update()
        remove()
    }
    class MemoryJobRepository
    class FirestoreJobRepositoryAdapter {
        read(snapshot)
        load()
        create()
        update()
        remove()
    }
    WorkspaceFactory <|-- PreviewWorkspaceFactory
    WorkspaceFactory <|-- FirebaseWorkspaceFactory
    WorkspaceFactory ..> JobFacade : creates
    PreviewWorkspaceFactory ..> MemoryJobRepository : creates
    FirebaseWorkspaceFactory ..> FirestoreJobRepositoryAdapter : creates
    JobFacade --> MemoryJobRepository : same contract
    JobFacade --> FirestoreJobRepositoryAdapter : same contract
```

`JobFacade`의 조회 진입점은 실제로 `refresh()`이다. 두 저장소의 공통 계약은 JavaScript 메서드 계약이며, 소스에 별도 Repository 인터페이스 클래스를 만들지는 않았다.

## 4. Facade: 검사·저장·조회 상태 조율

- 문제: 훅이 입력 검사, 저장 모드 분기, 기록 갱신, 로딩·오류 상태, 알림 발생 순서를 모두 처리했다.
- 참여 요소: [JobFacade](../src/application/JobFacade.js), `validateJob`, Repository, `WorkspaceSubject`; [useJobs](../src/hooks/useJobs.js)는 구독과 화면 전달을 맡는다.
- 실제 호출: 폼·상태 변경 → `useJobs` → Facade → 입력 검사·중복 요청 차단 → Repository → 저장 결과 반영 → 데이터 이벤트 → 성공 이벤트. 실패하면 기존 기록을 보존하고 성공 이벤트를 보내지 않는다.
- 전후: `8d672f3`의 훅 중심 처리에서 `730c209`의 하나의 조율 진입점으로 이동했다. 화면은 SDK나 저장 순서를 알 필요가 없다.
- 검증: [workspace.test.js](../tests/workspace.test.js)의 성공 순서, 입력 실패 때 저장 미호출, 같은 ID·URL 재시도/다른 ID 중복 거절, 저장·조회 실패 보존, 진행 중 요청 차단, 제거된 화면에 늦은 성공 미전달, 같은 상태 중복 통지 방지.
- 비용·한계: 조율 책임이 집중되므로 외부 추출이나 자동 생성의 상세 규칙까지 Facade에 넣지 않는다. URL 중복 검사는 불러온 목록 범위이며 다른 탭의 동시 등록을 서버에서 유일하게 막지는 않는다.

## 5. Observer: 데이터와 알림의 독립 구독

- 문제: 저장 결과로 화면 데이터와 성공 안내를 각각 갱신하되, 안내 오류가 서버 저장 실패로 보이면 안 된다.
- 참여 요소: [WorkspaceSubject](../src/application/WorkspaceSubject.js)의 Set·`register/unregister/notify`, [useJobs](../src/hooks/useJobs.js)의 `dataObserver`, [App](../src/App.jsx)의 `notificationObserver`.
- 실제 호출: Facade → Subject → 공통 `update(event)` 계약. 데이터 구독자는 snapshot을 React 상태에 반영하고, 알림 구독자는 saved 이벤트를 토스트로 바꾼다. 각 effect가 정리될 때 구독을 해제한다.
- 전후: `8d672f3`의 훅 상태 갱신과 화면별 성공 안내를 `730c209`에서 명시적 Subject·두 구독자로 연결했다. React 자체 렌더링을 Observer 적용 실적으로 계산하지 않는다.
- 검증: [workspace.test.js](../tests/workspace.test.js)의 복수 구독자, 중복 등록, 해제, 통지 대상 복사, 한 구독자 예외 격리, 저장 성공 후 통지·실패 시 미통지.
- 비용·한계: 이벤트 순서와 구독 수명 관리가 필요하다. 이벤트를 영구 저장하거나 재전송하지 않는다. 필수 데이터를 구독자들이 따로 저장하도록 분산하지 않는다.

```mermaid
sequenceDiagram
    participant F as JobFacade
    participant R as Repository
    participant S as WorkspaceSubject
    participant D as dataObserver
    participant N as notificationObserver
    D->>S: register(update)
    N->>S: register(update)
    F->>R: create/update/remove
    alt 저장 성공
        R-->>F: 결과
        F->>S: notify(snapshot)
        S->>D: update(snapshot)
        S->>N: update(snapshot), 무시
        F->>S: notify(saved)
        S->>D: update(saved), 무시
        S->>N: update(saved), 안내
    else 저장 실패
        R-->>F: 오류
        F->>S: notify(error 포함 snapshot)
        S->>D: 기존 기록 유지·오류 표시
        S->>N: snapshot이므로 성공 안내 없음
    end
    D->>S: cleanup에서 unregister
    N->>S: cleanup에서 unregister
```

## 6. Command: 할 일 완료·되돌리기

- 문제: 이전 콜백만으로는 동일 작업의 이전 값·실행 단계·저장 버전을 하나로 보관하기 어려웠다.
- 참여 요소: [TaskCommand](../src/application/TaskCommand.js)의 `ToggleTaskCommand`, `CommandInvoker`; Receiver는 `JobFacade`; 호출자는 [App](../src/App.jsx)의 `runTaskCommand`.
- 실제 호출: 체크 → `facade.taskCommand()`로 jobId·taskId·이전 완료값·revision 보관 → Invoker.execute → Command.execute → Facade.update. 토스트의 되돌리기는 같은 객체에 Invoker.undo를 요청하고, 다시 누르면 execute로 재실행한다.
- 전후: `8d672f3`의 콜백 기반 되돌리기를 `730c209`에서 실행/취소 계약과 실행자를 가진 명령 객체로 교체했다.
- 검증: [workspace.test.js](../tests/workspace.test.js)의 실행·되돌리기·재실행, 중복 실행 거절, 이후 수정이 있으면 취소 충돌로 최신 기록 보존, 저장 전 실패 후 같은 명령 재시도.
- 비용·한계: 공고 문서 전체 revision이 바뀌면 다른 필드 수정이어도 되돌리기를 거절하는 보수적 방식이다. 명령은 새로고침 후 유지되지 않는다. 서버에는 반영됐으나 응답을 잃은 경우는 재조회가 필요하다.

```mermaid
sequenceDiagram
    participant U as Workspace
    participant I as CommandInvoker
    participant C as ToggleTaskCommand
    participant F as JobFacade
    U->>F: taskCommand(taskId, expected)
    F-->>U: 이전 값·revision을 가진 명령
    U->>I: execute(command)
    I->>C: execute()
    C->>F: update(task, revision)
    F-->>C: 새 revision
    C-->>U: 실행 결과
    U->>I: undo(command)
    I->>C: undo()
    C->>F: update(반대 완료값, 새 revision)
    F-->>C: 결과 또는 충돌
```

## 7. Strategy: 목록 정렬 교체

- 문제: 검색·필터 규칙은 유지하면서 사용자가 정렬 알고리즘을 바꿔야 한다.
- 참여 요소: [jobOrdering](../src/domain/jobOrdering.js)의 `JobOrdering`, `RecentFirstStrategy`, `DeadlineFirstStrategy`; [jobs](../src/domain/jobs.js)의 `filterJobs`; [JobsPage](../src/pages/JobsPage.jsx)의 정렬 메뉴.
- 실제 호출: 메뉴 선택 → `filterJobs({ sort })` → 전략을 Context에 전달 → `sort(jobs, today)` 위임. 최근순은 생성 시각, 마감순은 유효한 미래·오늘 마감 우선 후 최근순 동률 처리로 계산한다.
- 전후: `730c209`의 함수 내부 정렬 조건을 `79c2661`에서 교체 가능한 두 전략과 Context로 분리했다.
- 검증: [state-ordering.test.js](../tests/state-ordering.test.js)의 Context 전략 교체, 결과 차이, 원본·상태 보존, 마감 미정·지난 기한·종료 공고·동률 처리. 기존 필터 테스트도 통과했다.
- 비용·한계: 정렬 두 개에 클래스를 두는 비용이 있다. 할 일 우선순위나 추천 알고리즘까지 구현한 것은 아니다.

```mermaid
sequenceDiagram
    participant P as JobsPage
    participant F as filterJobs
    participant C as JobOrdering
    participant R as RecentFirstStrategy
    participant D as DeadlineFirstStrategy
    P->>F: query·status·region·sort
    F->>F: 검색·필터
    F->>C: 선택 전략으로 Context 생성
    alt 최근순 선택
        C->>R: sort(jobs, today)
        R-->>C: 생성 시각 내림차순의 복사본
    else 마감순 선택
        C->>D: sort(jobs, today)
        D-->>C: 마감 우선·최근순 동률 처리 복사본
    end
    C-->>F: 정렬 결과
    F-->>P: 원본을 보존한 목록
```

## 8. State: 지원 상태별 정책 전환

- 문제: 마감 안내·진행 집계·활성 할 일·일정에서 같은 지원 상태 조건을 반복했다.
- 참여 요소: [applicationState](../src/domain/applicationState.js)의 Context `ApplicationProgress`, 기본 `ApplicationState`, `InterestedState`, `InProgressState`, `ClosedState`; [records](../src/domain/records.js)의 `reviseRecord`, [jobs](../src/domain/jobs.js)의 집계·목록 함수.
- 실제 호출: 상태 변경 → `ApplicationProgress.changeTo(status)` → 현재 상태의 `transitionTo`로 다음 상태 객체 교체 → 이후 정책을 해당 객체에 위임. 같은 상태는 이력·revision을 추가하지 않는다. 저장 형식은 상태 문자열을 유지한다.
- 전후: `730c209`까지 분산된 문자열 조건을 `79c2661`에서 상태 객체로 옮겼다. 7개 상태는 행동이 같은 관심/진행/종료 3종으로 묶었으며, 동일 행동 클래스를 상태 수만큼 복제하지 않았다.
- 검증: [state-ordering.test.js](../tests/state-ordering.test.js)의 실제 Context 전환과 모든 7단계 정책, 잘못된 전환 후 보존, 같은 상태 무변경. 도메인·저장 테스트에서 이력·일정·할 일 경계도 확인했다.
- 비용·한계: 객체 생성과 간접 호출이 늘어난다. 모든 전형 단계를 순서대로 강제하지 않는다. 저장된 할 일의 자동 생성·삭제·완료 처리는 아직 하지 않으며, 종료 상태는 활성 목록에서만 제외한다.

```mermaid
classDiagram
    direction TB
    class ApplicationProgress {
        changeTo(status)
        deadlineSoon(job, today)
        countsInProgress()
        visibleTasks(tasks)
    }
    class ApplicationState {
        transitionTo(status)
        isActive()
        countsInProgress()
        deadlineSoon()
        visibleTasks(tasks)
    }
    class InterestedState {
        deadlineSoon(job, today)
    }
    class InProgressState {
        countsInProgress()
    }
    class ClosedState {
        isActive()
        countsInProgress()
        visibleTasks()
    }
    ApplicationProgress --> ApplicationState : delegates and replaces
    ApplicationState <|-- InterestedState
    ApplicationState <|-- InProgressState
    ApplicationState <|-- ClosedState
```

## 9. Chain of Responsibility: 공고 변경 요청 분담

> 2026-12-13 개선 (Issue #15): 요청 종류로 처리자 하나를 고르던 구조를 단계별 검사 연쇄로 바꿨다. 순서는 `RevisionCheckHandler` → `ClosedJobPolicyHandler`(종료 공고 규칙, State와 협력) → `RevisionStampHandler` → 정보·상태·할 일·일정 처리자다. 각 단계는 거절하거나 다음 단계로 넘긴다. `reviseRecord()`의 조건문은 모두 연쇄로 옮겼다. 테스트는 116개로 늘었다. 구조도·규칙·검증·한계는 [16차 기록](implementation-16.md)에 있다. 아래 문단은 14차 도입 당시의 기록이다.

정보·상태·할 일·일정 변경이 추가되면서 reviseRecord의 조건 분기가 커져 책임 연쇄를 추가했다. RecordChangeHandler가 요청 유형을 보고 담당하면 처리하고 아니면 다음 처리자로 넘긴다. InfoChangeHandler → StatusChangeHandler → TaskChangeHandler → EventChangeHandler로 연결한다. 변경 요청은 기존 두 Repository에서 실제로 이 연쇄를 거친다.

revision 검사는 연쇄 앞에, 무변경 판단·순번 갱신은 결과 뒤에 남겼다. State의 단계 정책, Command의 실행 취소, Repository의 원자 저장·개수 제한과 역할을 구분한다. 초기의 단순 입력 검사 체인 후보를 그대로 되살린 것이 아니라 실제 변경 처리의 책임을 나눈 것이다.

적용 전 cb14f84 → 적용 후 d3332e4. 기존 107개와 연쇄 검사 4개를 포함한 111개·빌드가 통과했다. 장점은 담당 기능의 규칙을 독립적으로 수정할 수 있다는 점이며, 비용은 파일·호출 단계가 늘고 새 작업군을 연결해야 한다는 점이다. 구조도·핵심 코드·한계는 [14차 기록](implementation-14.md)에 정리했다.

## 검증 결과와 범위

2026-12-11에 `npm test` 44개 전부 통과, 실패·건너뜀 0개를 확인했다. `npm run build`도 성공했다.

| 파일 | 수 | 주요 검증 |
|---|---:|---|
| `tests/rules.test.js` | 9 | 날짜·입력·검색·집계·활성 목록의 기존 규칙 |
| `tests/repository.test.js` | 11 | Adapter 변환·재시도·revision·계정 변경·실패 |
| `tests/runtime.test.js` | 2 | Singleton 생성 통제·동시 연결·실패 복구 |
| `tests/workspace.test.js` | 17 | Factory·저장 계약·Facade·Observer·Command |
| `tests/state-ordering.test.js` | 5 | State 전환·7단계 정책, Strategy 교체·경계 |

리팩터링 직후 개발 서버 화면에서 확인한 범위는 아래와 같다. 자동화 재실행과 별개인 수동 검증 기록이다.

| 상황 | 실제 결과 |
|---|---|
| 미리보기 진입 | 예시 공고 12개·할 일 3개·일정 2개 표시 |
| Command 완료·되돌리기 | 활성 할 일 3 → 2 → 3개 |
| Facade 등록·Observer 알림 | 미리보기 검증 공고 등록, 12 → 13개, 상세와 성공 안내 표시 |
| Strategy 메뉴 교체 | 최근순 첫 항목은 새 공고, 마감순 첫 항목은 그로브 |
| State 종료·재개 | 그로브를 불합격으로 바꾸면 활성 할 일 2개·마감 안내 2개, 면접으로 정정하면 할 일 3개·진행 9개 |
| Firebase 로그인·목록·로그아웃 | 기존 검증 계정 A로 공고 0개 조회 후 로그아웃. 이번에는 실제 공고 생성·삭제 없음 |
| 모드 분리 | 미리보기에서 추가한 공고가 실제 사용자 목록에 없음. 미리보기 종료 후 임시 기록 폐기 |
| 브라우저 콘솔 | 확인한 동작에서 오류 없음 |

실제 Firebase 전체 CRUD·접근 권한·동시 수정 결과는 [4차 기록](implementation-04.md)의 리팩터링 이전 결과이다. 이번 44개 테스트를 실제 Rules 실행이나 리팩터링 후 전체 서버 회귀 검증으로 확대해 적지 않는다.

## 커밋과 남은 일

| 커밋 | 단위 |
|---|---|
| `a1946be` | 수업 기준 8종 구조·수명·계약 설계 |
| `8d672f3` | Firebase Singleton·Firestore Adapter |
| `730c209` | Factory Method·Facade·Observer·Command와 실제 React 연결 |
| `79c2661` | State·Strategy와 도메인 함수 연결 |
| 이 문서를 추가하는 커밋 | Adapter 날짜 변환·Facade URL 재시도 추가 검증, 현재 문서 정리 |

패턴 구조 작업을 마쳤으며 서비스 전체가 완성된 것은 아니다. 다음은 할 일 자동 생성·사용자 관리, 공고 가져오기, 사용자 일정 관리, 실패·권한 추가 검증이다. GitHub Actions, JCloud, 최종 PDF·영상은 이후 진행한다. 보고서 초안은 별도로 갱신하고 커밋하지 않는다.
