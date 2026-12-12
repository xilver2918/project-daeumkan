# 다음칸 프로젝트 보고서 초안

- 과목: 초급프로젝트
- 프로젝트: 다음칸 — 개인 지원 과정 관리 서비스
- 작성자: 양은철
- 저장소: https://github.com/xilver2918/project-daeumkan
- 작성 기준일: 2026-12-13
- 패턴 구현 기준 커밋: `79c2661a182de4f7225339d1ec146b370c6431ae`
- 패턴 검증·문서 정리 커밋: `a9bf0ae62b24dc62bf6580d8c08db919f5e28455`
- 할 일 기능의 상태 연계 구현: `800d1e6`
- 할 일 최종 검증·문서 커밋: `3aa07edd8dec6210765d09e98d7f8ae2cccc2804`
- 실제 규칙 게시·저장 검증 기록: `8036af378354469979cf7a03e324822653778651`
- 본문·일정 구현 기준: e9a9f64806ae4835c73ba9c009aa489c23773efb
- 달력 개선 구현 기준: fc10e0e
- 월별 달력·디데이 구현 기준: 6d7833b
- 미리보기 권한 구현 기준: `3e7afaa` · 화면 안내: `3aed869` · 검증 문서: `dbdcee0`
- 기능 허점 점검: 2026-12-12, 발견 기록은 7.12절·후속 수정은 7.13절
- 후속 수정: 편집·이탈 보호 7f01eb9 · 저장·조회 복구 153525d · 되돌리기 잠금 f5c0ff0
- 큰 달력·날짜 상세·오늘 기준 10일 일정: c0ac493 · 95367cb
- 달력 이름·날짜 범위·300개 제한: d3b6d5f · 573c8be · 0c7ae44
- 변경 책임 연쇄 적용: d3332e4 (기존 8종에 추가하여 총 9종)
- 책임 연쇄를 단계별 검사 구조로 개선·종료 공고 규칙: PR #19 (`e0a3cc2`), Rules 테스트 수정: PR #21 (#20)
- 권한 표·알려진 한계: PR #22 · README 채점 안내: PR #23 · AI 활용 기록·main 보호 규칙: PR #28 · 커버리지 측정: PR #30
- 최종 제출 기준 SHA: 개발과 배포 검증을 마친 뒤 확정

> 실제 Firebase 인증·CRUD·접근 권한·동시 수정 검증과 패턴 9종 적용, 자동화 테스트 116개(커버리지 줄 98.2%)·Rules 에뮬레이터 20개·빌드, JCloud 배포 회원 기능 확인을 반영한 초안이다. 2026-12-13 오후부터는 Issue → 브랜치 → PR로 작업했고(7.19절, 8절), 이 초안도 저장소에 포함해 관리한다. 실행 캡처와 시연 영상은 최종 PDF에서 보완한다.

## 1. 주제 선정과 개발 목적

인턴이나 채용 공고를 여러 사이트에서 찾아보면 공고마다 접수 기간과 준비할 서류가 달라 따로 정리해야 한다. 링크만 저장하면 나중에 어떤 공고였는지 다시 확인해야 하고, 지원한 뒤에는 현재 진행 단계와 다음 일정을 함께 관리하기 어렵다.

다음칸은 사용자가 직접 찾은 공고를 모으고 지원 과정을 관리하는 서비스로 기획했다. 서비스 이름에는 지금 단계에서 다음 단계로 이동한다는 의미를 담았다. 공고 검색과 지원서 제출은 사용자가 하고, 서비스는 공고 정리와 다음에 준비할 일을 안내하는 역할로 범위를 잡았다.

최종 목표는 공고 정보를 가져온 뒤 사용자가 확인·수정하여 저장하고, 지원 상태에 맞춰 준비할 일을 생성하는 것이다. 현재는 기본 화면과 직접 공고를 관리하는 기능을 구현하고, 실제 Firebase 계정으로 인증·저장·사용자별 접근 제어까지 확인했다. 이후 기본 할 일 생성·직접 관리·상태 연계, 명확한 라벨의 본문 항목 후보 확인·선택 입력, 사용자 전형 일정 CRUD를 구현했다. URL 자동 수집과 별도 Node API는 범위에서 제외했다.

## 2. 요구사항과 개발 범위

기능은 계정·개인별 접근, 공고 가져오기, 공고 관리, 지원 상태·이력, 준비할 일, 전형 일정, 우선순위·마감 안내, 지원 현황의 8개로 나눴다. 과제에서 요구하는 디자인 패턴 8종은 이 기능 구분과 별도로 설계·검증한다.

현재 미리보기는 공고·할 일·일정·현황을 조회하고 검색·필터·정렬·달력 선택을 할 수 있다. 공고·상태·할 일·일정 변경은 회원 안내로 차단한다. 과거 기록의 미리보기 등록·완료·되돌리기는 정책 변경 전 검증이다. 실제 Firebase 환경에서는 회원가입·로그인·로그아웃, 사용자별 공고 CRUD, 상태 변경·이력, 새로고침·재로그인 후 데이터 유지, 비로그인·다른 계정의 직접 읽기·생성·수정 거절을 확인했다. 두 창의 수정 충돌도 재현해 최신 데이터와 사용자의 입력이 보존되는지 확인했다.

| 구분 | 현재 상태 |
|---|---|
| 실제 서버로 확인 | 인증, 사용자별 CRUD, 상태·이력 저장, 재로그인 유지, 읽기·생성·수정 권한, 동시 수정 충돌 |
| 기본 화면·미리보기 구현 | 검색·필터·정렬, 예시 할 일·일정, 우선순위 안내·지원 현황 |
| 패턴 구조·검증 | Singleton·Factory Method·Adapter·Facade·Observer·Command·Strategy·State·Chain of Responsibility 9종, 전후 커밋·테스트·구조도·한계 기록 |
| 할 일 기능 구현·화면 검증 | 선택 생성, 제목·기한 직접 CRUD, 상태별 추가, 수정·삭제·완료 보존과 중복 방지 |
| 실제 할 일 저장 확인 | 새 규칙 게시, 기본 생성·제목/기한 수정·직접 추가·상태 정정·완료/되돌리기·새로고침·재로그인 유지 |
| 본문·일정 구현/검증 | 본문 후보 선택 적용·기존 값 보존, 미리보기 일정 CRUD·같은 시작 시각 안내, 실제 일정 저장·수정·새로고침 유지 |
| 미완료 | 실제 서버 네트워크 실패·비소유자 삭제 거절, 원격 Actions 성공 기록, JCloud 배포, 최종 PDF·영상 |

과제 필수 조건과 구현 상태의 대응은 [요구사항별 진행 현황](progress-tracker.md)에 정리했다.

## 3. 기술과 화면 설계

| 구분 | 선택한 기술·방식 | 선택 이유·현재 상태 |
|---|---|---|
| 화면 | React 18.3.1, JavaScript | 화면을 컴포넌트로 나누고 변경된 상태를 반영하기 위해 사용 |
| 개발·빌드 | Vite 8.3.0 | 개발 서버와 정적 파일 빌드 구성 |
| 디자인 | Figma, CSS Grid | 초록색 계열과 일정한 카드 간격을 먼저 정하고 화면 구현 |
| 인증 | Firebase Authentication | 이메일·비밀번호 방식의 실제 가입·로그인·로그아웃 확인 |
| 저장 | Cloud Firestore | UID별 공고 CRUD, 재조회·재로그인 유지와 트랜잭션 충돌 확인 |
| 접근 제어 | Firestore Security Rules | 콘솔 게시 후 본인·다른 계정·비로그인 요청 비교 |
| 테스트 | Node.js 기본 테스트 러너 | 규칙 9·저장 19·연결 2·워크스페이스 18·상태/정렬 5·할 일 13·본문 6·일정 7·달력/디데이 14·기간 정책 5·계정 한도 4·미리보기 접근 3·미저장 입력 2·변경 연쇄 4, 총 111개 통과 |
| 배포 | JCloud 예정 | 프런트엔드 배포 미진행 |

대시보드는 왼쪽 메뉴와 오른쪽 작업 영역으로 구성했다. 작업 영역은 3열 그리드를 기준으로 상단에 요약 카드 3개를 두고, 아래에는 오늘 할 일과 일정, 최근 공고와 지원 현황을 2:1 비율로 배치했다. 공고 목록은 검색과 비교가 쉽도록 표 형식으로 구성했다.

디자인 기준은 [화면 디자인 문서](dashboard-design.md)와 [Figma 파일](https://www.figma.com/design/h89F3wuz2RpCz8Y3GnWb6l?node-id=3-165)에 남겼다. 공고와 일정 예시는 실제 채용 정보가 아닌 가상 데이터이다.

## 4. 프로그램 구조와 데이터

화면은 `pages`와 `components`, 공고·날짜 규칙과 상태·정렬 정책은 `domain`, 인증·구독 전달은 `hooks`, SDK·저장 변환은 `services`, 생성·조율·구독·명령은 `application`에 두었다. 폴더 구분 자체를 패턴 적용 실적으로 계산하지 않고, 실제 객체의 생성·호출·협력을 아래에 기록한다.

| 위치 | 주요 역할 | 대표 코드 |
|---|---|---|
| `src/App.jsx` | 로그인 상태와 미리보기 진입, 화면 동작 연결 | `App`, `Workspace` |
| `src/pages` | 로그인·대시보드·공고 목록·일정 화면 | `AuthPage`, `Dashboard`, `JobsPage`, `SchedulePage` |
| `src/components` | 공통 레이아웃, 등록 폼, 상세 대화상자 | `Layout`, `JobForm`, `JobDetail`, `Dialog` |
| `src/domain` | 입력 검사, 날짜·현황 계산, 기록 변경 규칙 | `validateJob`, `dashboardSummary`, `reviseRecord` |
| `src/hooks` | 인증 구독, 공고 로딩·저장 상태, 해시 경로 | `useFirebaseAuth`, `useJobs`, `useRoute` |
| `src/services` | SDK 자원 공유와 저장 계약 변환 | `FirebaseRuntime`, `FirestoreJobRepositoryAdapter`, `MemoryJobRepository` |
| `src/application` | 생성·조율·구독·할 일 명령 | `WorkspaceFactory`, `JobFacade`, `WorkspaceSubject`, `ToggleTaskCommand` |

Firestore 저장 경로는 `users/{uid}/jobs/{jobId}`로 정했다. 공고의 회사명·직무·지역·마감·링크·메모·지원 상태와 함께 할 일·일정·상태 이력을 같은 문서에 둔다. 공고를 삭제할 때 관련 기록이 남지 않게 하고 한 작업에서 함께 수정하기 위한 선택이다.

`ownerId`는 소유자, `revision`은 수정 버전을 나타낸다. 생성·수정 시각에는 Firestore 서버 타임스탬프를 사용한다. 다른 창이 먼저 수정해 revision이 달라지면 기존 값을 덮어쓰기보다 다시 불러오도록 안내한다. 실제 두 창에서 같은 공고를 수정해 이 동작을 확인했다.

| 필드 | 저장 형식·역할 |
|---|---|
| `company`, `title`, `sourceUrl`, `region`, `employmentType`, `notes` | 공고 기본 정보와 메모 |
| `deadlineKind`, `deadline` | 마감 유형과 날짜. 날짜가 없으면 빈 문자열 |
| `status` | 현재 지원 단계 |
| `ownerId` | 인증 UID와 연결되는 소유자 식별자 |
| `revision` | 수정 시 1씩 증가하는 버전 |
| `createdAt`, `updatedAt` | 서버 타임스탬프. 생성 시각은 이후 변경 금지 |
| `tasks`, `events`, `history` | 공고에 연결된 할 일·전형 일정·상태 이력 배열 |

공고 문서 안에 배열을 함께 두면 변경을 한 작업으로 묶기 쉽지만, 기록이 많아질 때 문서 크기와 배열 검증에 제약이 생긴다. 이전 Rules는 배열의 타입·개수 검사까지였다. 이번에 초기·변경 항목 내부를 검사하는 새 규칙을 작성하고 실제 프로젝트에도 게시했다. 과거 규칙으로 저장한 미변경 항목 전체를 소급 검증했다고 주장하지 않으며, 게시·실행 검증 상태는 5차 기록에 구분한다. 실제 삭제 검증 당시 할 일·일정은 비어 있었고 상태 이력은 같은 문서에 저장되어 있었다.

## 5. 주요 구현 내용과 규칙

### 5.1 공고 등록과 검색

회사명과 공고명은 필수로 입력받는다. 원문 링크는 HTTP 또는 HTTPS만 허용하고, 같은 링크를 중복 입력하면 기존 공고를 확인하도록 안내한다. 공고 번호가 URL 쿼리에 들어갈 수 있어 쿼리를 전부 제거하지 않고 해시만 제거해 비교한다. 중복 검사는 현재 불러온 목록 범위이며 여러 창의 동시 등록까지 막는 검증은 남아 있다.

마감 정보가 없는 공고에는 임의 날짜를 넣지 않는다. 날짜 지정·상시·채용 시 마감·미확인을 구분하고, 존재하지 않는 날짜는 거절한다. 날짜가 지났다는 이유로 지원 상태나 합격 여부를 자동 변경하지 않는다.

공고 목록에는 회사·직무·메모 검색, 상태·지역 필터, 최근 저장순·마감순 정렬을 적용했다. 검색 결과가 없을 때는 필터를 초기화할 수 있게 했다.

### 5.2 지원 상태와 현황

지원 상태는 관심, 지원 완료, 서류 합격, 면접, 최종 합격, 불합격, 지원 취소로 구성했다. 상태가 바뀌면 이전·다음 상태와 변경 시각을 이력에 남긴다. 같은 상태를 다시 선택하는 경우에는 이력을 추가하지 않도록 작성했다.

접수 마감 안내에는 아직 지원하지 않은 관심 공고만 포함한다. 최종 합격·불합격·지원 취소는 활성 일정과 할 일 안내에서 제외하되 공고 기록은 유지한다. 주간 일정은 한국 시간 기준 월요일부터 일요일까지 집계한다.

### 5.3 저장 실패와 사용자 구분

저장 처리 중에는 중복 요청을 막고, 작업이 완료된 뒤 화면에 반영하도록 작성했다. 공고 등록이 실패하면 입력 내용과 같은 등록 ID를 유지해 재시도할 수 있게 했다. 조회 오류를 가상 데이터로 대체하지 않고 오류와 다시 불러오기 동작을 제공한다.

사용자 계정별로 작업 화면을 다시 구성하고 저장 계층에서 현재 인증 UID를 확인한다. 트랜잭션의 조회 응답을 기다리는 동안 계정이 바뀔 수 있어, 조회 직후에도 UID를 다시 검사하도록 보완했다. 이 경우를 SDK 대역 테스트로 재현해 쓰기 예약 전에 요청이 중단되는지 확인했다.

서버 권한은 별도로 Security Rules에서 검사한다. 본인 경로 접근, 소유자 일치, 허용 필드와 주요 값의 형식을 검사하고, 수정 시 소유자·생성 시각을 유지하며 revision이 1 증가하도록 제한했다. 아래는 실제 적용한 규칙 중 소유자 접근과 수정 조건의 발췌이다.

```javascript
function isOwner(uid) {
  return request.auth != null && request.auth.uid == uid;
}

match /users/{uid}/jobs/{jobId} {
  allow read: if isOwner(uid);
  allow update: if isOwner(uid) && validJob(request.resource.data, uid)
    && request.resource.data.ownerId == resource.data.ownerId
    && request.resource.data.createdAt == resource.data.createdAt
    && request.resource.data.revision == resource.data.revision + 1;
}
```

전체 생성·조회·수정·삭제 조건은 [firestore.rules](../firestore.rules)에 있다. 화면에서 다른 사람의 공고를 숨기는 것과 별개로, 실제 SDK에서 다른 계정·비로그인 요청을 보내 서버가 거절하는지 확인했다.

### 5.4 준비할 일 생성·직접 관리

#### 사용 흐름

공고 등록의 ‘기본 준비할 일 함께 만들기’를 선택하면 공고와 기본 항목 2개를 같은 Firestore 문서·트랜잭션으로 저장한다. 상세 화면에서 자동 추가를 켜거나 끌 수 있고, 각 할 일의 제목·기한 날짜·시각을 수정하거나 직접 추가·삭제할 수 있다. 체크박스와 토스트의 되돌리기는 기존 Command를 사용한다.

| 상태 | 자동으로 제안·생성하는 기본 항목 |
|---|---|
| 관심 | 지원 자격·제출 서류 확인, 지원서 작성·제출 준비 |
| 지원 완료 | 접수 여부 확인, 후속 전형 일정 확인 |
| 서류 합격 | 후속 전형 안내 확인, 후속 전형 준비 |
| 면접 | 면접 장소·방식 확인, 면접 준비 |
| 최종 합격·불합격·지원 취소 | 새 항목 없이 보관, 대시보드의 활성 안내에서 제외 |

기본 체크리스트는 공고 본문을 분석한 결과가 아니다. 특정 서류·합격 발표일·면접 날짜를 추측하지 않으며 자동 항목의 기한은 비워 둔다. 사용자가 확인한 날짜·시각을 입력한다. 시각만 있고 날짜가 없는 입력은 거절한다.

#### 보존·중복·실패 규칙

- 자동 추가는 `templateKey`가 없는 항목만 만든다. 같은 상태를 다시 선택하거나 이전 상태로 돌아가도 같은 항목을 추가하지 않는다.
- 자동 항목의 제목·기한 수정은 `userEdited: true`로 보관한다. 이후 상태가 바뀌어도 덮어쓰지 않고 활성 목록에 유지한다.
- 직접 추가한 항목은 자동 생성과 분리해 보존한다.
- 수정하지 않은 지난 단계의 자동 항목은 완료로 바꾸지 않는다. 상세에 ‘현재 단계 안내에서 제외’로 남기며 대시보드에서는 제외한다.
- 자동 항목 삭제는 `deleted: true` 기록을 남긴다. 상세·대시보드에서는 숨기되 중복 방지 키를 남겨 재생성을 막는다. 직접 추가한 항목은 배열에서 제거한다.
- 종료 상태에서는 직접 항목도 활성 안내에서 제외한다. 다시 진행 상태로 정정하면 완료되지 않은 관련 항목을 재표시한다.
- 자동 추가를 끄면 이후 항목 추가를 멈추며 기존 항목을 지우지 않는다. 기존 공고에서 설정이 없으면 기본값은 꺼짐이다.
- 공고별 200개 한도에는 삭제한 자동 항목 기록도 포함한다. 자동 생성 공간이 부족하면 상태·이력·할 일을 모두 반영하지 않고 실패한다.
- revision이 달라지면 오래된 편집·삭제·되돌리기를 거절한다. 저장 실패 시 기록과 편집 입력을 보존하며 성공 안내를 보내지 않는다.

구체적인 저장 필드·호출 경로·규칙과 테스트 환경은 [5차 구현 기록](implementation-05.md)에 정리했다. 실제 화면에서 기한 입력이 저장되지 않던 문제를 발견하고 input 이벤트와 제출 시 폼 값 읽기를 보완한 뒤 `12.15 14:00` 재표시를 확인했다.

## 6. 디자인 패턴 9종의 적용과 검증

수업자료를 기준으로 Builder·검사 체인 후보를 Singleton·Factory Method로 교체했다. 현재 기능에 연결한 실제 역할과 전후 변경을 아래에 기록한다. 이 작업은 Firestore 문서 형식·저장 경로·Security Rules를 바꾸지 않았다.

### 1. Singleton: Firebase 연결 관리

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

### 2. Factory Method: 워크스페이스 생성

- 문제: 미리보기와 로그인 모드는 서로 다른 저장소를 사용하지만 화면은 같은 조율·구독 구조를 사용해야 한다.
- 참여 요소: [WorkspaceFactory](../src/application/WorkspaceFactory.js), `PreviewWorkspaceFactory`, `FirebaseWorkspaceFactory`, `JobFacade`, 저장소 두 종류.
- 실제 호출: [App](../src/App.jsx)의 `useMemo` → 구체 생성자의 `createWorkspace()` → 기본 클래스가 `this.createRepository()` 호출 → 하위 클래스가 메모리 또는 Firestore 제품 반환 → 공통 `JobFacade` 생성.
- 전후: `8d672f3`에서는 화면·훅이 모드를 구분했다. `730c209`에서 기본 생성 절차와 재정의되는 생성 메서드를 연결했다. 모드별 if문만 있는 단순 팩토리가 아니며, 관련 제품군을 만들지 않으므로 Abstract Factory로 계산하지 않는다.
- 검증: [workspace.test.js](../tests/workspace.test.js)의 두 하위 생성자 실제 제품·초기 데이터, 새 미리보기 간 데이터 분리.
- 비용·한계: 제품이 두 종류뿐인데 생성자 계층이 추가된다. 현재는 저장소 생성만 다르며 추가 제품군 생성은 없다.

### 3. Adapter: Firestore와 저장 계약 연결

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

### 4. Facade: 검사·저장·조회 상태 조율

- 문제: 훅이 입력 검사, 저장 모드 분기, 기록 갱신, 로딩·오류 상태, 알림 발생 순서를 모두 처리했다.
- 참여 요소: [JobFacade](../src/application/JobFacade.js), `validateJob`, Repository, `WorkspaceSubject`; [useJobs](../src/hooks/useJobs.js)는 구독과 화면 전달을 맡는다.
- 실제 호출: 폼·상태 변경 → `useJobs` → Facade → 입력 검사·중복 요청 차단 → Repository → 저장 결과 반영 → 데이터 이벤트 → 성공 이벤트. 실패하면 기존 기록을 보존하고 성공 이벤트를 보내지 않는다.
- 전후: `8d672f3`의 훅 중심 처리에서 `730c209`의 하나의 조율 진입점으로 이동했다. 화면은 SDK나 저장 순서를 알 필요가 없다.
- 검증: [workspace.test.js](../tests/workspace.test.js)의 성공 순서, 입력 실패 때 저장 미호출, 같은 ID·URL 재시도/다른 ID 중복 거절, 저장·조회 실패 보존, 진행 중 요청 차단, 제거된 화면에 늦은 성공 미전달, 같은 상태 중복 통지 방지.
- 비용·한계: 조율 책임이 집중되므로 외부 추출이나 자동 생성의 상세 규칙까지 Facade에 넣지 않는다. URL 중복 검사는 불러온 목록 범위이며 다른 탭의 동시 등록을 서버에서 유일하게 막지는 않는다.

### 5. Observer: 데이터와 알림의 독립 구독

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

### 6. Command: 할 일 완료·되돌리기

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

### 7. Strategy: 목록 정렬 교체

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

### 8. State: 지원 상태별 정책 전환

- 문제: 마감 안내·진행 집계·활성 할 일·일정에서 같은 지원 상태 조건을 반복했다.
- 참여 요소: [applicationState](../src/domain/applicationState.js)의 Context `ApplicationProgress`, 기본 `ApplicationState`, `InterestedState`, `InProgressState`, `ClosedState`; [records](../src/domain/records.js)의 `reviseRecord`, [jobs](../src/domain/jobs.js)의 집계·목록 함수.
- 실제 호출: 상태 변경 → `ApplicationProgress.changeTo(status)` → 현재 상태의 `transitionTo`로 다음 상태 객체 교체 → 이후 정책을 해당 객체에 위임. 같은 상태는 이력·revision을 추가하지 않는다. 저장 형식은 상태 문자열을 유지한다.
- 전후: `730c209`까지 분산된 문자열 조건을 `79c2661`에서 상태 객체로 옮겼다. 7개 상태는 행동이 같은 관심/진행/종료 3종으로 묶었으며, 동일 행동 클래스를 상태 수만큼 복제하지 않았다.
- 검증: [state-ordering.test.js](../tests/state-ordering.test.js)의 실제 Context 전환과 모든 7단계 정책, 잘못된 전환 후 보존, 같은 상태 무변경. 도메인·저장 테스트에서 이력·일정·할 일 경계도 확인했다.
- 종료 공고 규칙(PR #19): 상태 객체에 `acceptsPlanChanges()`를 추가했다. 기본 상태는 true, `ClosedState`는 false를 반환하고, 책임 연쇄의 `ClosedJobPolicyHandler`가 이 값만 물어 종료 공고의 할 일·일정 추가·수정을 거절한다. 종료 상태의 이름 목록을 연쇄 쪽에 중복으로 두지 않아 State와 Chain of Responsibility가 역할을 나눠 협력한다.
- 비용·한계: 객체 생성과 간접 호출이 늘어난다. 모든 전형 단계를 순서대로 강제하지 않는다. 종료 상태는 활성 목록에서 제외되고 할 일·일정의 추가·수정이 막히지만, 상태 변경(재개)·정보 수정·삭제는 허용한다. 종료 공고 규칙은 앱 계층 규칙이며 Security Rules에는 넣지 않았다.
- 왜 마감일이 아니라 지원 상태로 잠갔는가: 접수 마감은 지원 과정의 끝이 아니다. 예를 들어 12월 7일 마감 공고에 지원했다면 12월 20일 서류 발표, 1월 5일 면접 같은 일정과 면접 준비 할 일은 마감 뒤에 추가된다. 마감일로 잠그면 서비스의 핵심 흐름인 지원 후 전형 관리가 막힌다. 마감일은 사용자가 입력하는 값이라 잘못 입력하면 공고 전체가 잠기는 문제도 있다. 그래서 사용자가 지원이 끝났다고 직접 정한 상태(최종 합격·불합격·지원 취소)만 잠금 기준으로 삼았다. 지원하지 않은 채 마감이 지난 공고는 목록에 '접수 종료'로 표시만 하고, 사용자가 지원 취소로 바꾸면 그때 잠긴다.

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
        acceptsPlanChanges()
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
        acceptsPlanChanges()
        countsInProgress()
        visibleTasks()
    }
    ApplicationProgress --> ApplicationState : delegates and replaces
    ApplicationState <|-- InterestedState
    ApplicationState <|-- InProgressState
    ApplicationState <|-- ClosedState
```

### 9. Chain of Responsibility: 공고 변경 요청의 단계별 검사

- 문제: 정보·상태·할 일·일정 변경이 늘면서 `reviseRecord()`가 10종 요청을 긴 조건문으로 처리했다. 14차(d3332e4)에서 요청 종류별 처리자로 나눴지만, 요청 종류에 맞는 처리자 하나를 고르는 구조라 동작이 `switch`문과 거의 같았다. revision 충돌 검사와 버전 갱신도 연쇄 밖에 남아 있었고, 종료된 공고에 대한 서비스 규칙을 넣을 자리가 없었다.
- 선택 이유: 변경 요청 하나가 "충돌 검사 → 서비스 규칙 → 버전 갱신 → 적용"을 차례로 통과해야 하고, 각 단계는 거절하거나 다음으로 넘긴다. 단계를 추가·제거·재배치해도 다른 단계와 호출자(`reviseRecord`)를 고치지 않도록 책임 연쇄를 택했다. 조건문 안에 검사를 더하는 방식은 새 규칙마다 같은 함수를 수정해야 한다.
- 참여 요소: [RecordChangeHandler](../src/domain/recordChanges/RecordChangeHandler.js)(공통 Handler: `setNext`·`handle`·`passOn`), `ActionChangeHandler`(종류가 맞으면 `apply`), [RevisionCheckHandler](../src/domain/recordChanges/RevisionCheckHandler.js), [ClosedJobPolicyHandler](../src/domain/recordChanges/ClosedJobPolicyHandler.js), [RevisionStampHandler](../src/domain/recordChanges/RevisionStampHandler.js), Info·Status·Task·Event 처리자, 연결 순서를 정하는 [createRecordChangeChain](../src/domain/recordChanges/createRecordChangeChain.js), Client인 [reviseRecord](../src/domain/records.js).
- 실제 호출: React → JobFacade → Memory/Firestore Repository → `reviseRecord(record, expectedRevision, action, now)` → ① revision이 다르면 `daeumkan/conflict` 거절 → ② 종료 공고의 계획 변경이면 `daeumkan/closed` 거절 → ③ 뒤 단계 결과가 원본과 다를 때만 revision·수정 시각 갱신 → ④ 종류별 처리자가 변경 적용.
- 전후: 적용 전 cb14f84(조건문) → 1차 d3332e4(종류별 처리자) → 개선 `e0a3cc2`(PR #19, 단계별 검사). `reviseRecord()`는 요청을 첫 처리자에게 넘기는 한 줄만 남았다.
- 검증: [record-change-chain.test.js](../tests/record-change-chain.test.js)에서 검사 처리자의 통과·거절 전달, revision 검사가 종료 규칙보다 먼저 실행됨, 종료 공고의 6종 계획 변경 거절과 기록 불변, 허용 동작(재개·정보 수정·삭제)과 재개 후 수정 가능, 변경 없을 때 revision 유지를 확인했다. 단위 테스트 116개와 Rules 20개 통과.
- 비용·한계: 클래스와 호출 단계가 늘었다. ③은 다음 처리자의 결과를 받아 후처리하므로 순서를 바꾸면 결과가 달라질 수 있어, 순서는 `createRecordChangeChain()` 한곳에서만 정한다. 이 변경 직후 Rules 테스트 하나가 새 규칙과 충돌해 CI가 실패했고(#20), 테스트를 고친 뒤 main 보호 규칙을 적용했다(#25, 7.19절).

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

```js
// src/domain/recordChanges/createRecordChangeChain.js
const first = new RevisionCheckHandler();
first.setNext(new ClosedJobPolicyHandler())
  .setNext(new RevisionStampHandler())
  .setNext(new InfoChangeHandler())
  .setNext(new StatusChangeHandler())
  .setNext(new TaskChangeHandler())
  .setNext(new EventChangeHandler());
```

자세한 규칙 표와 검증은 [16차 기록](implementation-16.md)에 있다.

## 7. 검증 결과

### 7.1 자동화 검사

2026-12-11에 `npm test` 총 58개가 통과했고 실패·건너뜀은 0개였다. 도메인 규칙 9개, 저장 계층 12개, 연결 관리자 2개, 워크스페이스 17개, 상태·정렬 5개, 할 일 규칙 13개로 구성했다. `npm run build`도 성공했다. 저장 계층의 변환·충돌·재시도·계정 변경뿐 아니라 생성 제품·구독 수명·실패 보존·명령 취소·상태와 전략 교체를 확인했다.

저장 계층 검사는 실제 SDK 대신 테스트용 대역을 사용한다. 같은 등록 ID 재시도의 중복 방지, 오래된 revision의 수정·삭제 거절, 저장 실패 전달, 잘못된 기록의 조회 중단, 계정 변경 시 쓰기 중단을 검사한다. 이 테스트를 실제 Firestore Security Rules 실행 결과로 표현하지 않는다.

### 7.2 실제 인증·데이터 확인

실제 Firebase 프로젝트 `daeumkan`과 개발 서버 `http://127.0.0.1:5173/`에서 검증용 계정 A·B로 다음 작업을 확인했다. 아래 전체 CRUD·접근 권한·충돌은 패턴 리팩터링 이전의 검증이다. 리팩터링 후 실제 서버 재확인은 로그인·목록 조회·로그아웃과 미리보기 데이터 분리까지이며, 새 실제 공고는 만들거나 삭제하지 않았다.

| 검증 상황 | 수행·실제 결과 |
|---|---|
| 회원가입·로그인 | A·B 가입 성공, 각 계정의 워크스페이스 진입 |
| 로그인 실패 | 잘못된 비밀번호에 확인 안내, 로그인되지 않음 |
| 공고 등록·조회 | A의 검증용 공고 등록 후 목록 0 → 1건, 상세 조회 |
| 상태·정보 수정 | 관심 → 지원 완료, 이력 생성. 제목·메모 수정 후 상태·이력 보존 |
| 새로고침·재로그인 | 기존 공고와 수정 내용·이력을 서버에서 다시 조회 |
| 본인 공고 삭제 | 사용자 승인 후 검증 공고 삭제, 목록 1 → 0건 |
| 삭제 후 새로고침 | 로딩 완료 후 목록 0건, 오류와 삭제 공고가 없음 |
| 두 계정 분리 | B의 공고는 0건이며 A의 공고는 표시되지 않음 |
| 동시 수정 충돌 | 먼저 저장한 창은 성공, 오래된 revision의 창은 충돌 오류 |
| 충돌 후 보존 | 실패한 창의 입력 유지, 서버의 최신 메모도 유지 |

검증용 공고는 이후 삭제했고 테스트 계정 2개는 남아 있다. 개인 비밀번호나 테스트 계정 비밀번호는 보고서·저장소에 넣지 않는다.

### 7.3 실제 접근 권한 확인

개발용 [접근 검증 화면](../scripts/firebase-check.html)에서 A 공고의 실제 경로에 SDK 요청을 보냈다. 조회·생성·수정 요청은 아래와 같이 처리됐다.

| 요청 | 본인 A | 비로그인 | 다른 계정 B |
|---|---|---|---|
| 단건 읽기 | 허용 | `permission-denied` | `permission-denied` |
| 사용자별 목록 조회 | 허용 | `permission-denied` | `permission-denied` |
| A 경로에 공고 생성 | 앱에서 저장 성공 | `permission-denied` | `permission-denied` |
| A 공고 수정 | 앱에서 수정 성공 | `permission-denied` | `permission-denied` |

거절 검사가 끝난 뒤 A로 다시 로그인해 기준 문서의 값이 유지되는지 확인했다. 본인 삭제는 실제 확인했지만 비로그인·B의 삭제 거절은 아직 직접 검증하지 않았다.

### 7.4 패턴 리팩터링 후 화면 확인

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

### 7.5 새 할 일 기능과 Security Rules 실행 검증

기본 생성 선택·해제, 상세에서 켜기, 제목·기한 직접 관리, 상태별 추가와 기존 수정·삭제 보존, 완료·되돌리기를 개발 서버 화면에서 확인했다. 날짜·시각 입력이 저장되지 않던 문제는 수정 후 `12.15 14:00` 재표시로 확인했다.

별도 Firestore Standard 에뮬레이터에서 실제 `firestore.rules`를 컴파일·실행해 테스트 10개 모두 통과했다. 실제 Adapter 트랜잭션의 생성·할 일 CRUD·상태 정정·재조회, 기존 형식 호환, 비로그인·타 계정 읽기·생성·수정·삭제 거절, 소유자·생성 시각·필드·revision·항목 형식과 200개 경계를 검사했다. 당시 단위·대역 테스트 58개(12.12 현재 72개)와 이 Rules 실행 10개를 구분한다.

이후 실제 Firebase 프로젝트에도 새 규칙을 게시했다. 에뮬레이터 10개 결과와 아래 실제 서버 저장·재로그인 확인 결과는 구분한다. 구체적인 재현 환경·명령·제약은 [5차 기록](implementation-05.md)에 남겼다.

### 7.6 실제 프로젝트 게시·저장 검증

2026-12-11 오후(한국 시간), 사용자 Google 로그인 후 Firebase 콘솔의 `daeumkan` 프로젝트에서 새 규칙을 게시했다. 콘솔의 편집 내용 전체가 준비한 규칙과 일치하는지 확인했고 게시 후 Success 안내를 확인했다. 게시 파일은 `3aa07ed`에 포함된 `firestore.rules`이며, 줄바꿈을 정규화하고 끝 공백을 제거한 텍스트는 109줄·6,828자이다. 콘솔에서 기본 데이터베이스와 위치 `asia-northeast3`도 확인했다.

| 실제 검증 | 결과 |
|---|---|
| 기존 테스트 계정 A 로그인 | 개인 목록 0건 조회 |
| 공고·자동 할 일 저장 | 가상 공고 1건과 기본 할 일 2개를 함께 저장 |
| 자동 항목 수정 | 제목 ‘사용자가 수정한 준비 항목’, 기한 12.15 14:00 저장 |
| 직접 할 일 추가 | ‘직접 추가한 준비 항목’, 기한 12.16 10:00 저장 |
| 상태 변경 | 관심 → 지원 완료, 접수 확인·후속 일정 확인 2개 추가, 전체 5개 |
| 사용자 수정·직접 항목 보존 | 이전 제목·기한 그대로 유지, 수정하지 않은 이전 단계 항목은 안내에서 제외 |
| 완료·되돌리기 | 직접 추가한 항목 체크 후 같은 Command로 미완료 복원 |
| 새로고침 | 서버에서 상태·항목 5개·수정한 기한·변경 이력 재조회 |
| 로그아웃·재로그인 | 같은 공고·상태·항목 5개·기한 유지 |
| 상태 정정·재진행 | 지원 완료 → 관심 → 지원 완료 후에도 전체 5개, 중복 생성 없음 |
| 대시보드 | 진행 1건·활성 할 일 4개, 이전 단계 미수정 항목 1개 제외 |
| 브라우저 콘솔 | 확인한 동작에서 오류 없음 |

검증은 기존 테스트 계정 A에서 수행했다. 확인용 가상 공고 ‘[검증용] 할 일 저장 확인’ 1건을 남겼으며 공고 ID는 `02c44243-e70a-41f3-8391-5cf239acf2f0`이다. 비밀번호·토큰·서비스 계정 키는 기록하지 않는다. 이번 실제 서버 검증에서 공고나 할 일을 삭제하지 않았다. 삭제와 잘못된 내부 형식·타 사용자 요청 거절은 앞의 에뮬레이터 결과와 구분한다. 실제 서버의 네트워크 저장 실패·비소유자 삭제 거절은 추가 확인할 범위이다.


### 7.7 본문 입력 보조·일정 관리 (2026-12-12)

본문 보조는 지원 라벨이 명확한 항목만 후보로 만들고 근거·기존 값과 대조한 뒤 선택 적용한다. 기존 제목·메모 보존과 최종 공고 저장을 미리보기에서 확인했다. 모든 사이트 URL 추출이나 제출 서류 분석을 구현한 것으로 계산하지 않는다.

일정은 공고 상세에서 날짜·선택 시각·메모를 CRUD하고 날짜별로 조회한다. 같은 날짜·시작 시각만 안내하며 저장을 막지 않는다. 미리보기에서 추가·수정·삭제와 다른 항목 보존을 확인했다. 실제 계정 A의 검증 공고에는 일정 1개를 남겼고 12.13 14:00에서 15:00로 수정한 뒤 새로고침 유지와 일정 페이지 표시를 확인했다. 실제 서버 삭제·재로그인은 이번에 실행하지 않았다.

최종 단위/SDK 대역 72개는 모두 통과했고 실패·건너뜀은 0개다. 빌드도 성공했다. Rules는 바꾸지 않았고 에뮬레이터 10개는 12.11 실행 기록이다. 상세 준비·동작·예상/실제 결과는 [6차 기록](implementation-06.md)에 있다.

### 7.8 CI 구성과 새 설치 검증 (2026-12-12)

push·PR·수동 실행에 앱 테스트/빌드와 Rules 에뮬레이터 검사를 각각 수행하는 GitHub Actions를 구성했다. 앱의 package-lock.json을 새로 추가했고, 처음 새 설치에서 React 하위 의존성 scheduler 누락으로 빌드가 실패한 것을 잠금 파일 재생성으로 수정했다. 이후 새 설치에서 단위/대역 72개·빌드 성공, Rules 전용 잠금 파일 새 설치 후 에뮬레이터 10개 성공, actionlint 1.7.12 문법 검사를 확인했다. 실제 Firebase 설정·개인 비밀번호·서비스 계정 키는 CI에 필요하지 않다.

로컬 환경은 Windows·Node 24.14.1·JDK 24.0.2이고 원격 워크플로는 Ubuntu·Node 24·Temurin Java 21이다. 이번에 원격 푸시는 하지 않았으므로 원격 Actions 성공은 미확인이다. 실제 실행 URL·SHA는 푸시 후 추가한다. [7차 기록](implementation-07.md)에 명령과 확인 범위를 정리했다.

### 7.9 날짜 선택과 4주 달력 (2026-12-12)

대시보드의 표시용 날짜를 버튼으로 바꿔 선택한 날짜의 전형 일정 전체를 시각순으로 표시한다. 일정이 있는 날은 점, 오늘은 테두리, 선택한 날은 초록 배경으로 구분한다. +/−로 7일과 28일을 전환하고 이전/다음 기간·오늘 이동을 제공한다. 월요일 시작, 월/연도 경계·평년/윤년은 기존 UTC 날짜 계산으로 처리했다. 선택 없이 처음 열면 가까운 일정 2개를 표시하고 날짜 선택·기간 설정은 새로고침 시 초기화한다.

실제 시연 계정에서 12.13 설명회·12.12 빈 상태, 4주 펼침/접힘과 선택 유지, 12.26 키보드 선택, 2월 탐색과 일정 행의 공고 상세 이동을 확인했다. 1440×1000과 390×844 화면에서 28개 버튼과 7열을 유지하고 가로 넘침이 없었다. 임시 화면 크기는 복원했다. 기존 테스트 72개에 달력 규칙 6개를 추가해 총 78개·빌드가 통과했다. 날짜 선택 06aaac1, 4주 확장 fc10e0e로 나눠 커밋했다. 자세한 결과는 [8차 기록](implementation-08.md)에 있다.

### 7.10 월별 달력과 선택 날짜 디데이 (2026-12-12)

사용자 피드백으로 4주 초안을 월별 달력으로 정리했다. 해당 월 전체를 표시하고 다른 달 칸은 비워 월 이름·숫자가 섞이지 않게 했다. 이전/다음은 한 달씩 이동하고, 가까운 일정 목록도 표시 월의 일정만 보여준다. 날짜를 선택하면 오늘 기준 D-N·D-DAY·D+N을 요약 영역에 한 번 표시한다. 이번 범위는 대시보드 일정 패널이며 다른 위치에 디데이를 추가하는 일은 이후 논의한다.

월별 개선에서 79개, 디데이까지 반영한 최종 단위/저장 대역 81개·빌드가 모두 통과했다. 12월 31개, 11월 30개, 2월 28개 날짜 버튼과 빈칸을 확인했고, 실제 12.13 D-1·오늘 D-DAY·12.10 D+2·2.28 D-78과 상세 연결을 확인했다. 넓은/좁은 화면 가로 넘침은 없었고 임시 크기는 복원했다. 월별 e0c903a, 디데이 6d7833b로 나눠 커밋했다. 상세 근거는 [9차 기록](implementation-09.md)에 있다.

### 7.11 미리보기 조회 전용과 회원 안내 (2026-12-12)

미리보기에서 공고·상태·할 일·일정을 변경하려 하면 “회원 전용 기능이에요”, “로그인 후 이용할 수 있는 기능이에요.” 안내를 표시한다. 로그인·회원가입은 해당 인증 화면을 열고 계속 둘러보기는 같은 상세를 복원한다. 검색·정렬·월 이동·날짜 선택·디데이 조회는 허용하며 예시 데이터를 개인 계정으로 복사하지 않는다.

JobFacade의 읽기 전용 미리보기 표식과 공통 쓰기 검사로 저장소 호출·스냅샷 변경·성공 알림 전에 거절한다. 화면에서도 편집기·삭제 확인 전에 공통 안내로 연결한다. 상세와 안내 Dialog를 동시에 열지 않아 Escape·본문 스크롤 잠금 중첩을 피했다. 실제 Firebase 소유자 Rules는 유지했다.

접근 정책 테스트 3개를 추가해 단위/대역 84개와 빌드가 통과했다. 브라우저에서 공고·상태·할 일·일정 변경 차단, 원래 데이터 유지, 검색·달력 허용, 상세 복귀·로그인/가입 구분, 회원 등록 폼·390px 모바일 안내를 확인했다. 실제 회원 저장은 이번 검증에서 실행하지 않았으며 Rules 10개는 이전 실행 근거다. 변경 차단 3e7afaa와 UI 3aed869로 나눠 커밋했고 상세 결과는 [10차 기록](implementation-10.md)을 따른다.

### 7.12 기능 허점 발견 당시의 기록 (2026-12-12)

아래는 수정 전 발견 기록이며, 네 가지 문제의 후속 수정·검증은 7.13절에 반영했다.

현재 기능의 실제 이용 흐름을 점검했다. 기존 자동화 테스트 84개는 다시 통과했으나 아래 조합은 현재 회귀 테스트에 포함되지 않았다. 이번 점검에서 코드 수정·DB 기록 변경·새 커밋은 수행하지 않았으며, 아래 문제를 해결한 것으로 계산하지 않는다.

| 우선순위 | 확인한 문제 | 재현·영향 | 검증 방법과 보완 방향 |
|---|---|---|---|
| 높음 | 같은 상세 화면의 편집과 체크가 서로 충돌 | 일정 편집을 시작한 revision 0에서 할 일을 체크해 revision 1이 되면 일정 저장이 conflict로 거절된다. 편집기가 이전 revision을 계속 사용한다 | 브라우저에서 편집 중 상태·할 일 조작이 활성임을 확인하고, 회원 모드 Facade와 메모리 대역으로 충돌을 재현. 편집 중 다른 변경을 제어하고 초안을 보존하는 복구 흐름 필요 |
| 높음 | 작성 중 창을 닫으면 초안 유실 | 공고 입력 중 Escape로 닫고 다시 열면 입력값이 비어 있다. 공통 Dialog의 바깥 클릭도 닫기를 호출한다 | 브라우저에서 미저장 입력 후 Escape·재열기를 확인. 변경된 입력의 닫기 확인 또는 초안 보존 필요 |
| 중간 | 잘못된 문서 하나가 전체 조회 중단 | 정상 문서와 필수 항목이 잘못된 문서를 함께 조회하면 정상 문서도 반환하지 않고 오류 상태가 된다. DB 직접 수정 시 주의가 필요하다 | SDK 대역으로 문서 2개 중 표시 0개를 재현. 비정상 문서 분리·오류 문서 식별과 복구 안내 필요 |
| 중간 | 두 창의 같은 링크 중복 등록 허용 | 같은 초기 목록을 읽은 두 워크스페이스가 동일 URL을 서로 다른 공고 ID로 저장하면 2개가 남는다 | 공유 메모리 저장소와 Facade 2개로 재현. 저장 시점의 중복 제어 또는 중복 감지·정리 흐름 필요 |

추가로 비밀번호 재설정 화면이 없고, 종료 상태 공고의 일정은 ‘지난 일정 포함’을 켜도 일정 전체 목록에서 제외된다. 두 항목은 기능 보완·정책 검토 대상으로 구분한다. 기능 확장보다 편집 충돌 방지와 입력 보호를 먼저 개선한다. 실제 서비스의 전체 보안 점검을 완료한 결과로 해석하지 않는다.

### 7.13 편집·입력 보호와 저장·조회 복구 (2026-12-12)

네 가지 문제를 세 구현 커밋으로 수정했다. 7f01eb9는 한 공고에서 하나의 편집만 허용해 상태·체크·다른 편집으로 발생하는 자기 충돌을 막고, 변경된 공고·본문·할 일·일정 입력의 닫기·취소·이동을 확인하도록 했다. 확인창에서 취소하면 원래 입력을 유지한다. 새로고침·탭 닫기에는 beforeunload를 사용하며 문구와 표시 여부는 브라우저 정책을 따른다. 자동 임시 저장은 추가하지 않았다.

f5c0ff0는 토스트의 완료 되돌리기도 편집 중 잠그고, 이미 만들어진 콜백이 현재 편집 잠금을 참조하도록 보완했다. 해당 보완은 코드와 빌드로 확인했으며 실제 회원 기록의 되돌리기를 이번 화면 검사에서 실행한 결과와 구분한다.

153525d는 DB 문서별 형식 검증으로 잘못된 문서만 분리하고 정상 기록을 조회한다. 오류 문서 ID를 안내하며 원본은 보존한다. 복구 후 새로 조회하면 목록에 포함되고 경고가 해제된다. 같은 링크의 동시 저장은 최신 서버 목록과 users/{uid}/locks/jobUrls의 revision을 공고 트랜잭션과 함께 검사해 제어한다. 경쟁으로 저장 순번이 바뀌면 다시 확인하고 중복을 안내한다. 본인 잠금 경로의 스키마·순번·시각과 공고의 원자 갱신을 Rules로 검사한다.

최종 단위/대역 테스트 90개, Firestore 에뮬레이터 14개와 빌드가 통과했다. 동시 쓰기의 패자가 일반 권한 오류를 받는 경계를 재현하고 순번 변경 확인 후 재시도하도록 보완했다. 브라우저에서는 편집 중 다른 변경 잠금, 닫기 확인 취소 후 입력 유지와 확인 후 종료, 뒤로가기 취소 후 URL·초안 복원을 확인했다. 실제 회원 기록의 새 생성·삭제는 실행하지 않았으며 저장 경쟁은 에뮬레이터에서 검증했다.

2026-12-12 19:47 한국 시간에 실제 Firebase daeumkan의 기본 데이터베이스 규칙을 게시했다. 편집기 전체 8,220자를 원본과 대조하고 최신 게시 이력을 확인했다. 새 코드와 규칙을 함께 사용해야 한다. 관리자의 콘솔 직접 입력이나 서로 다른 URL의 의미상 중복까지 보장하는 고유 제약은 아니다. 비밀번호 재설정·종료 공고 일정 조회 정책은 별도 보완 대상으로 남긴다. 상세 근거는 [11차 기록](implementation-11.md)을 따른다.

### 7.14 큰 월별 달력과 날짜별 상세 (2026-12-12)

일정 메뉴를 큰 월별 달력 → 선택 날짜 상세 → 오늘부터 10일 이내 일정으로 구성했다. 처음에는 오늘을 선택하고 날짜를 누르면 상세 날짜·회사·전형·시각·직무·메모·디데이가 바뀐다. 가까운 목록은 선택 날짜와 독립적으로 오늘부터 D-10까지 유지한다. 월 이동은 해당 월 1일을 선택하고 오늘 버튼은 오늘로 복귀한다. 지난 일정은 달력의 날짜를 직접 선택해 조회한다.

공통 MonthCalendar를 추출해 대시보드의 작은 달력과 일정 메뉴의 큰 달력에 사용했다. 일정에서 /schedule/{jobId}로 공고 상세를 열고 닫을 때 같은 페이지를 유지해 선택한 월·날짜가 남도록 했다. 저장 형식과 회원·미리보기 권한은 유지했다.

조회 규칙 c0ac493과 화면 재구성 95367cb로 나눠 커밋했다. 새 경계 검사 3개를 추가한 단위/대역 93개와 빌드가 통과했다. 실제 12.13 상세·D-1, 2월 이동 후에도 오늘 기준 가까운 목록 유지, 2.28 공고 상세 왕복 후 선택 유지, 오늘 복귀·지난 날짜 D+2·Enter 선택·미리보기 회원 안내를 확인했다. 360/390px에서 가로 넘침이 없고 대시보드의 기존 날짜 조회도 유지했다. Rules 14개는 이전 실행 근거이며 이번에 다시 실행하지 않았다. 상세 결과는 [12차 기록](implementation-12.md)을 따른다.

### 7.15 달력 일정 이름과 저장 범위 제한 (2026-12-12~13)

큰 달력의 개수 표시를 회사명·일정명의 마스킹테이프 형태로 바꿨다. 회사명 10자·일정명 24자 제한과 원본 툴팁, 날짜당 2개와 +N개 표시를 사용한다. 긴 이름의 이동은 마우스를 올렸을 때만 적용하고 동작 줄이기 설정을 존중한다. 상세의 전체 내용은 유지한다.

전형 일정의 신규 작성·날짜 변경은 한국 시간 기준 오늘의 앞뒤 1년까지 허용한다. 윤년 경계와 양 끝 날짜를 포함하며 구간 밖의 기존 기록을 자동 삭제하지 않는다. 계정 전체 저장 일정은 과거·종료 공고의 항목도 포함해 300개, 공고별 기존 제한은 100개다. 한도에서는 새 추가만 차단하고 기존 수정·삭제를 허용한다. 일정·공고 삭제 시 개수를 함께 차감한다.

계정별 개수 문서를 추가해 일정 변경과 같은 트랜잭션으로 갱신하고 Rules에서 실제 공고 배열의 전후 차이를 대조한다. 두 창의 동시 등록과 개수 위조를 검사했다. 기존 데이터가 있는 두 계정은 관리 권한으로 일정 총합 1개·10개를 반영했고 공고·일정 원본은 건드리지 않았다. 누락·불일치 개수를 자동 0으로 만들지 않는다. 콘솔에서 직접 일정을 바꾸면 개수 정보도 맞춰야 한다.

단위/대역 107개·Rules 20개·빌드가 통과했다. 규칙은 12.12 20:52 한국 시간에 실제 프로젝트에 게시했다. 12.13 브라우저에서 관리자 10/300개와 경고 해소, 달력의 2025.12.13~2027.12.13 범위, 하루 밖 입력 차단, D-DAY·상세·모바일 폭과 콘솔 오류 없음을 확인했다. 실제 계정의 대량 생성·삭제는 하지 않았으며 300개 경쟁 검증은 에뮬레이터에서 수행했다. 자세한 근거는 [13차 기록](implementation-13.md)에 있다.

### 7.16 공고 목록 표시 정리 (2026-12-13)

내 공고와 최근 저장한 공고의 접수 마감 날짜·D-day를 별도 열로 나눴다. 지난 마감일도 날짜를 남기고 D-day 열에 접수 종료를 표시한다. 메인 화면 메뉴와 현재 위치의 대시보드 명칭은 홈으로 바꿨다. 화면 표시 수정이므로 해당 두 표·메뉴 확인과 빌드만 수행했고 전체 테스트나 Rules 검사는 반복하지 않았다.

### 7.17 JCloud 정적 배포와 외부 접속 (2026-12-13)

사용자 PC에서 배포 스크립트를 실행해 코드 a53f30e6e3f7dfbddd5e74151c370564fef974c3을 Ubuntu VM의 Nginx에 올렸다. 사용자 출력으로 빌드·압축 업로드·nginx -t·서비스 활성화, 서버 내부 HTTP 200·없는 asset 404와 80번 리스닝을 확인했다. 서버 응답 시각은 한국 시간 01:17:55다.

외부 브라우저에서 http://s.jedutools.io:22252/ 의 로그인 화면과 /deploy-revision.txt의 SHA 일치를 직접 확인했다. Firebase 초기화 후 로그인 폼이 활성화되고 미리보기의 홈·일정 이동과 월별 달력이 동작했으며 확인한 동작의 콘솔 오류는 없었다. 실제 회원 로그인·DB 저장 회귀와 원격 Actions 성공 확인은 아직 남아 있다. 상세 결과는 [배포 기록](deployment.md)을 따른다. PR은 만들지 않고 main의 기능별 커밋으로 관리한다.

### 7.18 검증의 한계와 추가 증거

실제 서버에서 네트워크를 차단한 상태의 저장 실패·재시도, 비소유자 삭제 거절 재확인, JCloud 배포 환경 검증은 남아 있다. 배열 내부 항목과 비소유자 삭제 거절은 기존 Rules 에뮬레이터 검증과 실제 서버 재확인을 구분한다. 7.12절의 네 가지 기능 문제는 7.13절의 범위로 수정했으며, 최종 배포 환경에서 회귀 검증을 보완한다. 현재 HTTP 개발 서버에서 확인한 결과를 JCloud 배포 완료로 적지 않는다. 최종 보고서에는 인증·CRUD·권한·충돌 화면의 캡처를 별도로 추가한다.

과거 미리보기와 실행 환경 제약은 [1차 기록](implementation-01.md), [2차 기록](implementation-02.md)에 보관했다. 저장 계층 수정은 [3차 기록](implementation-03.md), 이번 실제 서버·삭제 검증은 [4차 기록](implementation-04.md)을 기준으로 정리했다.

### 7.19 최종 자동 검증, 커버리지와 CI 실패 기록 (2026-12-13)

| 검사 | 결과 | 근거 |
|---|---|---|
| `npm test` | 116개 통과, 실패 0 | 기존 111개 + 책임 연쇄·종료 공고 규칙 5개 |
| `npm run test:coverage` | `src` 기준 줄 98.2%, 분기 약 92%, 함수 95.5% | 줄 90%·분기 85%·함수 90% 미만이면 CI 실패. 테스트가 불러오는 모듈만 측정하며 화면 컴포넌트(`.jsx`)와 Firebase 초기화는 측정 대상이 아님 |
| `npm run test:rules` | 20개 통과 | 로컬 Java 에뮬레이터와 GitHub Actions에서 실행 |
| GitHub Actions | main `fc386f0`에서 두 작업 모두 성공 | 실행 요약 페이지에 커버리지 표 출력 |

사용자별 접근 권한(비로그인·본인·다른 계정 × 읽기·목록·생성·수정·삭제)과 각 칸의 근거 테스트는 [권한 검증과 알려진 한계](known-issues-and-access.md)에 표로 정리했다.

**CI 실패와 재발 방지.** PR #19(종료 공고 규칙)를 병합한 직후 Firestore Security Rules 작업이 실패했다. 일정 300개 한도 테스트가 불합격 공고의 일정을 수정해 "한도에서도 수정은 허용된다"를 확인하고 있었는데, 새 규칙이 이 수정을 거절했다. Java 에뮬레이터가 필요한 Rules 테스트를 PR 전에 로컬에서 실행하지 않았고, CI 결과를 확인하기 전에 병합한 것이 원인이다. Issue #20으로 기록하고, 종료 공고의 수정 거절과 진행 공고의 수정 허용을 나눠 검사하도록 테스트를 고쳤다(PR #21, 로컬 에뮬레이터 20개 통과 후 병합). 이어서 main에 브랜치 보호 규칙을 적용해 두 검사가 통과해야만 병합할 수 있게 했다(#25, 관리자에게도 적용).

**배포 사이트 확인 (2026-12-13, 배포 `fc386f0`).** 회원 계정으로 로그인해 다음을 확인했다.

| 확인 | 방법 | 결과 |
|---|---|---|
| 종료 공고 잠금 | 상태가 불합격인 시연 공고 상세를 열어 버튼 상태 확인 | 안내 문구 표시. 할 일 추가·완료·수정, 자동 추가 설정, 일정 추가·수정은 비활성. 할 일·일정 삭제, 상태 변경, 정보 수정, 공고 삭제는 사용 가능 |
| 저장 실패 안내 | 브라우저에서 페이지의 네트워크 요청(fetch·XHR)이 모두 실패하도록 바꾼 뒤 확인용 공고의 상태를 관심 → 지원 완료로 변경 | "서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해주세요." 안내, 성공 알림 없음, 선택값이 관심으로 복귀. 네트워크를 되돌리고 새로고침한 뒤에도 서버의 상태는 관심이라 저장되지 않았음을 확인 |

저장 실패는 브라우저 개발자 도구의 Offline 모드가 아니라 페이지 안에서 네트워크 요청을 실패시키는 방식으로 재현했다. 실제 회선 단절의 모든 경우(응답 지연, 재연결 뒤 자동 재시도 등)를 확인한 것은 아니다.

## 8. 개발 이력과 개선

| 커밋 | 변경 내용 | 보고서에서 활용할 근거 |
|---|---|---|
| `e769115` | 기획·디자인, 메모리 기반 화면과 도메인 규칙·테스트 | 최초 화면 구조와 동작 범위 |
| `fd80e3e` | 인증 화면·Firestore 연결 코드·Rules 초안 | 저장 연결과 오류 처리 구조의 변화 |
| `06bdd6f` | 진행 현황·인증 연결 기록 정리 | 준비한 코드와 실제 검증 범위 구분 |
| `8ed1ec0` | 계정 변경 시 쓰기 중단, 저장 계층 테스트 추가 | 실패 사례 재현과 수정 후 총 19개 테스트 통과 |
| `f57427e` | 실제 인증·저장·접근 권한 검증과 재현 화면 | 실제 서버 요청 결과와 원본 보존 근거 |
| `dcd5524` | 본인 공고 삭제·새로고침 검증 기록 | 실제 CRUD 흐름 확인 |
| `a1946be` | 수업 기준 패턴 8종 구조 설계 | 선택 이유·수명·공통 저장 계약 |
| `8d672f3` | Singleton·Firestore Adapter | 생성 통제·연결 공유·SDK 형식 변환 |
| `730c209` | Factory Method·Facade·Observer·Command | 생성 절차·조율·구독·실행 취소와 실제 화면 연결 |
| `79c2661` | State·Strategy | 상태별 정책·정렬 전략 위임과 기존 규칙 유지 |
| `a9bf0ae` | 추가 테스트·패턴 근거·현재 문서 | 44개 테스트·빌드, 실제 호출·전후 커밋·한계 |
| `5224b2b` | 공고 등록 시 기본 할 일 생성 | 선택 옵션·단일 문서 저장·중복 방지 |
| `b737c89` | 할 일 직접 CRUD와 상세 화면 | 제목·기한·실패 입력 보존 |
| `800d1e6` | 상태별 생성과 사용자 변경 보존 | 정정·삭제 기록·활성 목록 정책 |
| `3aa07ed` | 기한 입력 보완·규칙 실행 검사·문서 | 단위/대역 58개, Firestore 에뮬레이터 10개와 빌드 통과 |
| `8036af3` | 실제 규칙 게시·할 일 저장 검증 기록 | 실제 계정의 수정·상태 연계·새로고침·재로그인 유지 |
| `3e7afaa` | 미리보기 변경 요청 차단과 회귀 검사 | 저장소 쓰기·데이터·성공 알림 변경 없이 거절 |
| `3aed869` | 회원 전용 안내와 로그인·가입 전환 | 조회 허용·변경 차단·상세 복귀·회원 폼·모바일 확인 |
| `dbdcee0` | 최신 미리보기 정책과 검증 기록 | 자동화 84개·빌드와 실제 브라우저 확인 범위 |
| 7f01eb9 | 편집 충돌과 미저장 입력 이탈 보호 | 편집 조작 잠금·나가기 취소 후 입력 유지 |
| 153525d | 중복 저장 직렬화와 비정상 문서 분리 | 단위/대역 90개·Rules 14개·실제 규칙 게시 |
| f5c0ff0 | 편집 중 완료 되돌리기 잠금 | 토스트와 지연된 콜백의 편집 상태 확인 |
| c0ac493 | 오늘 기준 10일 일정 조회 규칙 | D-DAY/D-10 경계·월/연도 경계·시간순 검사 |
| 95367cb | 큰 월별 달력과 선택 날짜 상세 | 회원·미리보기 조회·선택 유지·93개 테스트·빌드 |
| d3b6d5f | 마스킹테이프 일정 이름 | 회사·제목 제한·원본 툴팁·넘침 측정 |
| 573c8be | 앞뒤 1년 날짜 정책 | 경계·윤년·기존 기록 보존·서버 날짜 검사 |
| 0c7ae44 | 계정 전체 300개 제한 | 107개 단위/대역·20개 Rules·실제 계정 개수 전환 |
| d3332e4 | 변경 요청의 책임 연쇄 | 기존 107개·연쇄 4개, 총 111개·빌드 |
| PR #18 | 보고서 초안·검증 요약 문서 반영 (#14) | 첫 Issue → 브랜치 → PR 흐름 |
| PR #19 | 책임 연쇄를 단계별 검사로 개선, 종료 공고 규칙 (#15) | 116개 통과, 병합 후 Rules CI 실패 발견 |
| PR #21 | 일정 한도 Rules 테스트 수정 (#20) | 실패 원인 기록, 로컬 에뮬레이터 20개·CI 통과 후 병합 |
| PR #22, #23 | 권한 표·알려진 한계 문서, README 채점자 안내 (#16, #17) | 권한 검증 근거 정리 |
| PR #28 | AI 활용 기록, main 보호 규칙 (#24, #25) | 실패 재발 방지 |
| PR #29 (미병합) | 비밀번호 재설정 (#26) | 필수 요건이 아니고 마감 전 검증 부담이 커 보류. 범위 판단 기록 |
| PR #30 | 테스트 커버리지 측정 (#27) | 커버리지 기준을 CI에 적용 |

본문 입력 보조는 93082fc, 일정 규칙은 89682aa, 일정 UI·Adapter 검증은 e9a9f64로 나눠 커밋했다. 최신 검증·요구사항 점검은 [6차 기록](implementation-06.md), 제출 전 점검은 [과제 기준 점검](assessment.md)에 정리했다.

처음에는 메인 화면과 기본 흐름부터 만든 뒤 실제 저장을 연결하는 순서로 진행했다. 도메인 규칙을 화면에서 분리해 테스트할 수 있게 했고, 이후 Firebase 통신을 담당하는 코드를 추가했다. 이후 수업자료에 맞춰 패턴 구조를 먼저 적용했다. 기본 할 일과 본문 입력 보조·일정 관리까지 구현했으며 이제 CI·JCloud·제출 자료로 마무리한다.

2026-12-13 오전까지는 main 브랜치에 작업 단위 커밋으로 진행했다. 오후부터는 작업마다 Issue를 열고 브랜치에서 변경한 뒤 PR 본문에 변경 이유·확인 결과·관련 Issue를 적어 병합했다(#14~#30). 그 전의 주요 기능과 오류 수정은 Issue #1~#13으로 사후 정리하고 `소급 기록` 라벨과 "사후 정리" 문구를 붙였다. 생성 날짜는 정리한 날이며, 실제 작업 시점은 연결한 커밋 날짜로 확인할 수 있다. 오류 수정 과정은 `bug` 라벨 Issue(#2, #9, #10, #20)에 있다. 최종 제출 SHA는 배포가 끝난 뒤 확정한다.

## 9. AI와 외부 자료 활용

주제·서비스 이름·초록 계열 디자인·사용자가 공고 링크를 직접 가져오는 범위는 사용자가 정했다. AI가 만든 구현은 테스트와 실제 동작 확인으로 검증하며, 아직 검증하지 않은 범위는 위에 구분했다.

| 도구 | 기간 | AI가 한 일 | 사용자가 직접 한 일 |
|---|---|---|---|
| ChatGPT | 2026-12-10 ~ 12-12 | 기획 정리, Figma 디자인·React 코드·도메인 테스트·Firebase 연결 코드·문서의 초안 작성 | 주제·범위·디자인 방향 결정, Firebase 프로젝트·웹 앱·DB 생성과 Rules 게시, 실제 계정 검증, 변경 승인 |
| Claude Code (Anthropic, Claude Opus 5.5) | 2026-12-13 ~ | 과제 기준 채점·보완점 제안, 지난 작업의 소급 Issue(#1~#13)와 새 Issue 작성, 브랜치·PR 생성, 책임 연쇄를 단계별 검사 구조로 개선(#15), 종료 공고 규칙 구현·테스트, Rules 테스트 실패 원인 분석·수정(#20), 권한 표·알려진 한계·README 채점 안내 작성, main 보호 규칙 설정, 커버리지 측정 추가, 비밀번호 재설정 구현 제안(#29) | 보완 순서와 종료 공고 규칙 도입 여부 결정, 비밀번호 재설정 보류 결정(#29 미병합), GitHub CLI 로그인, PR 검토·병합, 회원 모드에서 종료 공고 잠금 동작 직접 확인, JCloud 재배포 |

ChatGPT의 세부 모델명은 사용 기록을 확인해 최종 보고서에 적는다. Claude Code가 작성한 커밋에는 `Co-Authored-By: Claude` 표시가, PR 본문에는 `Generated with Claude Code` 표시가 있어 저장소에서 범위를 확인할 수 있다. AI가 작성한 코드도 단위 테스트(`npm test`), Rules 에뮬레이터 테스트(`npm run test:rules`), GitHub Actions, 실제 화면 확인을 거친 뒤 병합했다. #19처럼 검증이 빠진 상태로 병합한 사례와 그 수정 과정(#20, #25)도 기록했다.

| 자료 | 활용 범위 |
|---|---|
| 과제 안내문 `Term_Project_안내문.pdf` | 필수 기술·검증·배포·제출 조건 확인 |
| 수업자료 `01. 객체지향 디자인패턴.pdf` | 객체의 책임·협력, 패턴 선택과 과도한 추상화의 한계 확인 |
| 수업자료 `02. 싱글톤 패턴 (Singleton Pattern).pdf` | 생성 통제, 공통 자원 공유와 테스트 의존성 검토 |
| 수업자료 `12주차_일반_Observer_Pattern.pdf` | Subject·Observer 계약, 구독 등록·해제·통지 구조 검토 |
| 수업자료 `14주차_생성패턴과_프로젝트_통합.pdf` | Factory Method·Abstract Factory 구분, 생성 시점과 재사용 흐름 검토 |
| 다음칸 Figma 파일 | 그리드·색상·컴포넌트 배치 기준 |
| [React 공식 문서](https://react.dev/learn/creating-a-react-app) | React 앱 구조 참고 |
| [Vite 공식 문서](https://vite.dev/guide/) | 실행·빌드 환경 참고 |
| [Firebase 웹 설정](https://firebase.google.com/docs/web/setup) | 웹 SDK 초기화와 공식 CDN 모듈 방식 참고 |
| [Firebase 트랜잭션 문서](https://firebase.google.com/docs/firestore/manage-data/transactions) | 공고 변경의 트랜잭션 처리 참고 |
| [Firestore 필드 제어 문서](https://firebase.google.com/docs/firestore/security/rules-fields) | 허용 필드·타입·변경 제약 초안 참고 |

## 10. 최종 제출 전에 추가할 결과

- 최종 제출 커밋으로 JCloud 재배포(배포 SHA와 제출 SHA 일치). 종료 공고 잠금은 `fc386f0` 배포에서 확인 완료(7.19절).
- 실제 화면 캡처: 로그인·로그인 실패, 공고 CRUD·상태 이력, 할 일·일정, 새로고침·재로그인 유지, 다른 계정 접근 결과, 종료 공고 잠금.
- 저장 실패 안내는 배포 사이트에서 확인 완료(7.19절). 보고서에는 해당 화면 캡처를 추가.
- GitHub Actions 성공 화면·커버리지 요약 캡처, Issue·PR 목록 캡처.
- 제출 기준 전체 커밋 SHA(태그 `v1.0.0`), 최종 보고서 PDF와 1~3분 시연 영상.
- ChatGPT 세부 모델명(9절 표).

## 11. 이후 작업과 JCloud 배포 순서

지금까지의 기능·디자인 패턴 9종·실제 검증 결과를 보고서 초안에 기록했다. 이후 확인한 허점의 수정·회귀 결과와 배포·제출 증거를 보완한다. JCloud의 최종 배포는 기능·패턴 통합 이후에 진행한다. 다만 계정·인스턴스 접속과 웹서버 사용 가능 여부는 배포 전에 확인한다.

1. 현재까지의 보고서 초안 정리.
2. 구현한 본문 입력 보조·일정 관리까지 포함한 최종 회귀 검증.
3. GitHub Actions 빌드·테스트 확인.
4. JCloud에 프런트엔드 빌드 결과 배포.
5. 외부 브라우저에서 로그인·로그아웃·화면 이동·새로고침·CRUD와 필요한 인증 제공자 설정 확인.
6. 배포 주소·접근 방법·검증 캡처를 보고서에 반영하고 최종 PDF 작성.
7. 배포된 서비스로 1~3분 시연 영상 촬영, 최종 코드 SHA와 제출 항목 확인.

Firebase는 현재 로컬 앱에서 이미 사용하는 인증·데이터 서비스이다. 이후 JCloud 작업은 프런트엔드 파일을 제공하는 서버를 마련하고, 그 배포 주소에서도 같은 인증·데이터 흐름이 동작하는지 확인하는 과정이다.

배포 준비(2026-12-13): main 단일 운영으로 정리하고 9번째 패턴을 반영했다. 다음칸용 기존 JCloud 인스턴스가 있다는 답변을 받았으며 SSH 주소·포트와 키 경로는 받았지만 이 실행 환경에서 TCP 연결이 Permission denied로 차단됐다. 키 인증이나 서버 명령은 실행되지 않았다. 로컬에서 한 번 실행할 배포 스크립트와 Nginx 설정을 준비했고 PowerShell 문법 검사는 통과했다. 이후 사용자 PC 실행으로 서버 설치·정적 업로드가 성공했고, 외부 22252에서 다음칸과 배포 SHA를 확인했다. 회원 로그인·저장 회귀는 남아 있다.

README·원격 CI 정리(2026-12-13): 친구의 알고리즘 복습 서비스 README에서 서비스 소개·기능 확인 순서·시연 데이터·실행 방법의 구성을 참고해 다음칸 문서를 재구성했다. 서비스 기능과 디자인 패턴 9종을 분리하고 미리보기 권한, 자동 할 일의 지원 범위, 일정 제한, 실제 확인 결과와 남은 배포 회원 회귀를 명시했다. 사용자가 푸시한 `eff3f114281d3c0220a09b745f58a2c8e6d62e18`의 [CI #8](https://github.com/xilver2918/project-daeumkan/actions/runs/48997112377)은 2026-12-13 01:22 한국 시간에 실행되어 테스트·빌드와 Firestore Security Rules 두 작업 모두 성공했다. 공개 요약 화면에서 확인한 결과이며 상세 로그를 읽은 것으로 기록하지 않는다. README 정리에서는 문서 링크·변경 형식만 확인하고 코드 테스트·빌드를 반복하지 않았다. 보고서 초안은 계속 커밋에서 제외한다.

README 확인 순서 보완(2026-12-13): 미리보기 5단계와 회원 기능 10단계를 행동·입력값·예상 결과 표로 정리했다. 회원 확인용 공고의 링크·회사·직무를 지정하고 등록·상태별 할 일·완료 되돌리기·일정 등록·날짜 변경·검색·재로그인·확인용 기록 삭제 순서로 구성했다. 별도 보호 동작 표에는 미리보기 변경 차단, 소유자 접근, 전형 일정 계정 300개·공고별 100개, 한국 시간 오늘 앞뒤 1년, 동일 링크 중복, 필수값, 미저장 이탈, 동시 수정 충돌을 기록했다. 실제 화면·도메인의 문구와 규칙을 확인해 작성했으며 새 동작을 구현하거나 이 안내 순서를 실제 배포 환경에서 전부 실행한 결과로 계산하지 않는다. 동일 시각 일정은 경고 후 저장 허용, 기존 범위 밖 기록은 보존, 300개는 공고 수가 아닌 일정 수라는 예외도 구분했다.

중간 자체 점검(2026-12-13): 안내문 8쪽 평가표와 현재 코드·수행 기록을 대조했다. 보고서·시연·이해 10점 항목을 제외하면 기능 27~29/30, 설계 24~27/30, 검증 12~14/15, 개발·배포 12~14/15로 총 75~84/90, 중심 추정은 약 80/90이다. 교수의 채점 결과가 아니며 최종 보고서 미완료를 설계에서 중복 감점하지 않는 임시 평가다. 원격 CI·외부 배포 확인으로 이전 배포 전 추정의 조건이 바뀌었다. PR 개수의 별도 배점은 없으므로 main 운영만으로 감점하지 않는다. 배포 회원 로그인·저장·재로그인과 실제 저장 실패·재시도 확인이 우선이며 새 테스트를 반복하지 않았다.

배포 회원 확인(2026-12-13): 사용자가 배포 탭에 로그인한 뒤 별도 확인용 공고를 만들어 실제 저장·수정·면접 상태와 이력·자동 할 일·완료·되돌리기를 확인했다. 일정 등록·수정·삭제로 계정 개수 10→11→10, 오늘 달력·상세·D-DAY·10일 목록과 같은 시각 안내를 확인했다. 새로고침 후 수정 메모·상태·이력·완료 여부·일정 유지, 필수값·중복 링크 차단과 미저장 이탈 취소 시 입력 유지, 콘솔 error 0개를 확인했다. 기존 시연 공고 10개는 바꾸지 않았다. 패턴 9종의 실제 호출도 대조했다. 명시적 재로그인·확인용 공고 정리·실제 네트워크 차단·타 계정 삭제 거절은 아직 완료로 기록하지 않는다. [15차 기록](implementation-15.md)에 실제 범위와 남은 작업을 구분했으며, 자동 검사 반복이나 기능 코드 수정은 없었다.

배포 재로그인·정리 후속 확인(2026-12-13): 명시적으로 로그아웃한 뒤 사용자가 같은 계정으로 재로그인했다. 확인용 공고의 수정 메모·면접 상태·이력·할 일 4개가 유지됐으며, 완료 항목 true와 되돌린 항목 false도 화면 입력 상태로 확인했다. 이후 확인용 공고만 삭제하고 목록을 새로고침해 전체 10개·데이터 행 10개·확인용 회사 버튼 0개를 확인했다. 계정 일정은 앞서 10개로 복원했다. 앞 문단에서 남겨 둔 재로그인·정리는 이 확인으로 완료됐고, 실제 네트워크 실패·추가 삭제 권한·최종 제출 CI는 구분해 남긴다. 파일럿 계정 로그인 정보는 소스·문서·Git에 적지 않는다.

구조 보완·개발 과정 정리(2026-12-13 오후): 과제 기준으로 다시 점검한 뒤 남은 감점 요인을 Issue로 만들어 PR로 처리했다. 지난 작업 13건을 소급 Issue로 정리하고, 책임 연쇄를 단계별 검사 구조로 바꾸면서 종료 공고 규칙을 추가했다(#15). 병합 후 Rules CI 실패를 발견해 원인을 기록하고 고쳤으며(#20), main 보호 규칙으로 재발을 막았다(#25). 권한 표와 알려진 한계(#16), README 채점 안내(#17), AI 활용 기록(#24), 커버리지 측정(#27)을 추가했다. 비밀번호 재설정(#26)은 구현했지만 필수 요건이 아니고 검증 부담이 커서 병합하지 않았다. 이 보고서 초안도 이때부터 저장소에 포함한다. 자세한 흐름은 7.19절과 8절에 있다.
