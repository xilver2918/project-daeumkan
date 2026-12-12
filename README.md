# 다음칸 (Daeumkan)

채용 공고를 모으고, 지원 과정에서 다음에 할 일을 챙겨주는 개인 지원 관리 서비스.

## 사용 흐름

로그인 → 원문 링크 보관·공고 본문 붙여넣기 또는 직접 입력 → 후보 확인·선택 적용 → 공고 저장·기본 준비할 일 생성 → 지원 상태·일정 관리 → 현황 확인

## 구현한 기능

1. 회원가입·로그인·개인별 접근
2. 원문 링크 보관과 공고 본문 항목 입력 보조
3. 공고 등록·조회·수정·삭제·검색
4. 지원 상태와 변경 이력 관리
5. 준비할 일 자동 생성과 관리
6. 전형 일정 관리
7. 우선순위·마감 안내
8. 지원 현황·기록 조회

## 과제 필수 조건

- React 또는 Vue, JavaScript 또는 TypeScript
- Firebase Authentication, Firebase 데이터 저장, Security Rules
- 서로 다른 디자인 패턴 8종 이상을 실제 기능에 적용하고 설명
- 핵심 규칙 자동화 테스트, GitHub Actions 빌드·테스트
- JCloud 프런트엔드 배포
- 보고서 PDF, 1~3분 시연 영상, 저장소·배포·제출 기준 커밋 정보

## 현재 상태

2026-12-12 기준 디자인 패턴 8종, 기본 할 일 생성·직접 관리·상태 연계, 공고 본문 후보 확인·선택 입력, 사용자 일정 CRUD를 구현했습니다. [본문·일정 검증](docs/implementation-06.md)과 [과제 기준 점검](docs/assessment.md)에 현재 결과와 남은 제출 조건을 정리했습니다. [할 일 기능 기록](docs/implementation-05.md), [패턴별 적용 근거](docs/pattern-evidence.md), [요구사항별 진행표](docs/progress-tracker.md)에서 검증 범위와 남은 조건을 확인할 수 있습니다.

React + JavaScript + Vite 화면을 Firebase 프로젝트 `daeumkan`에 연결했습니다. 실제 테스트 계정으로 회원가입·로그인·로그아웃, 공고 등록·수정과 상태 이력, 새로고침·재로그인 후 유지, 비로그인·타 계정의 직접 읽기·쓰기 거절을 확인했습니다. 설정이 없으면 로그인 준비 안내를 표시하며, 미리보기는 예시 데이터 조회 전용입니다. 공고 저장·상태 변경·할 일 체크·일정 편집을 누르면 공통 로그인·회원가입 안내가 열리며 검색·정렬·달력 조회는 계속 이용할 수 있습니다.

Firebase를 연결할 때는 `.env.example`을 `.env.local`로 복사하고 웹 앱 설정 4개를 입력합니다. Authentication의 이메일·비밀번호 로그인을 활성화하고 Firestore를 만든 뒤 `firestore.rules`를 배포해야 합니다. 저장 경로는 `users/{uid}/jobs/{jobId}`이며, 할 일·일정·이력은 해당 공고 문서에 함께 보관합니다. SDK는 버전을 고정한 공식 CDN 모듈을 사용하므로 실제 연결에는 인터넷이 필요합니다.

자동화 테스트 84개와 빌드가 통과했습니다. 도메인 규칙 9개, 저장 계층 13개, 연결 관리자 2개, 워크스페이스·구독·명령 17개, 상태·정렬 5개, 할 일 규칙 13개, 본문 입력 보조 6개, 일정 규칙 7개, 달력·디데이 규칙 9개, 미리보기 접근 정책 3개입니다. 저장 계층 테스트는 SDK 대역으로 변환·충돌·재시도·계정 변경을 확인합니다. 별도의 실제 Firebase 검증에서는 본인 접근 허용과 비로그인·타 계정의 접근 거절, 두 창의 동시 수정 충돌과 입력 보존을 확인했습니다. `npm test` 자체는 Firestore Security Rules를 실행하는 테스트가 아니며, 규칙 검사는 별도 `npm run test:rules`로 실행합니다.

패턴 구조 도입 당시에는 변경 가능한 미리보기로 등록·완료·되돌리기·상태 정책을 검증했습니다. 현재는 미리보기를 조회 전용으로 바꿨으며, 변경 차단·인증 전환·회원 등록 폼과 모바일 안내를 [10차 기록](docs/implementation-10.md)에서 확인할 수 있습니다. 전체 실제 CRUD·권한 검증 기록은 [4차 기록](docs/implementation-04.md)의 리팩터링 이전 결과입니다.

### 지금 확인할 수 있는 기능

- 초록 계열 3열 그리드 대시보드, 지원 현황과 마감 안내
- 대시보드·내 공고·일정 메뉴 이동, 브라우저 뒤로/앞으로 이동
- 공고 직접 등록·상세·수정·삭제, 입력 검사와 중복 링크 검사
- 회사·직무·메모 검색, 상태·지역 필터, 최근/마감순 정렬
- 지원 상태 변경과 변경 이력, 현황 집계 반영
- 선택한 공고의 기본 할 일 생성, 제목·기한 직접 추가·수정·삭제
- 상태별 기본 항목 추가, 사용자 수정·삭제·직접 항목 보존, 완료·되돌리기
- 공고 본문의 명확한 라벨 항목 추출·근거 확인·선택 적용, 기존 입력 보존
- 전형 일정 추가·수정·삭제·날짜별 조회, 같은 날짜·시작 시각 안내
- 월별 달력·이전/다음 달·오늘 이동, 날짜 선택·해당일 일정·오늘 기준 디데이 요약
- 좁은 화면에서 접히는 메뉴와 카드 재배치
- 조회 전용 미리보기와 변경 시 공통 로그인·회원가입 안내

달력은 한 달 전체를 표시하고 이전·다음 달로 이동합니다. 일정이 있는 날짜에는 점을 표시하며, 날짜를 누르면 오늘 기준 D-N·D-DAY·D+N 요약과 그날의 일정 전체를 보여줍니다. 선택 해제하면 표시 중인 달의 가까운 일정 2개로 돌아옵니다. [월별 달력·디데이 검증](docs/implementation-09.md)에 동작과 화면 확인 결과를 정리했습니다.

### 실행

Node.js 22.12 이상에서 저장소 폴더를 연 뒤 실행합니다.

```powershell
npm ci
npm run dev
```

기본 주소는 http://127.0.0.1:5173 입니다.

```powershell
npm test
npm run build
npm run preview
```

Rules 실행 검사는 Java 21 이상에서 테스트 전용 도구를 설치한 뒤 실행합니다. `demo-daeumkan-tests` 프로젝트와 로컬 포트 8088을 사용합니다.

```powershell
npm --prefix tests/firestore ci
npm run test:rules
```

새 규칙은 Firestore 에뮬레이터에서 10개 테스트를 통과했고, 2026-12-11에 실제 프로젝트 `daeumkan`에도 게시했습니다. 기존 검증 계정으로 자동 할 일 생성·제목/기한 수정·직접 추가·상태 연계·완료/되돌리기와 새로고침·재로그인 유지를 확인했습니다. 검증 범위와 남겨 둔 가상 공고는 [5차 기록](docs/implementation-05.md)에 정리했습니다. 다른 Firebase 프로젝트에 연결할 때도 최신 `firestore.rules`를 게시해야 합니다.

서버 없이 화면을 열어보려면 빌드 후 아래 명령을 실행하고 `dist/preview.html`을 브라우저로 엽니다.

```powershell
npm run preview:file
```

오프라인 미리보기는 현재 단일 JavaScript 번들 구조를 위한 보조 기능입니다. Firebase 연결과 최종 JCloud 검증은 실제 웹 주소에서 수행해야 합니다.

### 코드 구조

| 위치 | 역할 |
|---|---|
| `src/components` | 공통 화면 틀, 카드·버튼·대화상자, 공고 등록·상세 |
| `src/pages` | 대시보드, 내 공고, 일정 화면 |
| `src/domain` | 날짜, 입력 검사, 검색·정렬, 마감·통계 계산 |
| `src/data` | 화면 검증용 가상 공고·할 일·일정 |
| `src/application` | 워크스페이스 Factory Method, 저장 작업 Facade, Subject·Observer 계약, 할 일 Command |
| `src/services` | Firebase Singleton, Firestore Adapter, 미리보기 메모리 저장소 |
| `src/hooks` | 인증 상태, 워크스페이스 구독과 화면 전달, 화면 이동 |
| `tests` | 도메인·저장 계약과 패턴의 정상·실패·경계 조건 테스트 |

적용한 8종은 Singleton, Factory Method, Adapter, Facade, Observer, Command, Strategy, State입니다. 현재 기능의 생성·저장·구독·되돌리기·정렬·상태 정책에 연결했습니다. 단순 파일 분리나 React의 자동 화면 갱신을 별도 패턴으로 계산하지 않습니다.

### CI

[GitHub Actions 설정](.github/workflows/ci.yml)을 추가했습니다. push·PR·수동 실행 시 Node.js 24에서 잠금 파일로 설치하고, 테스트 84개와 빌드를 검사합니다. 별도 작업에서 Java 21과 Firestore 에뮬레이터로 Rules 검사 10개를 실행합니다. Firebase 자격 증명은 필요하지 않습니다. 로컬 새 설치·테스트·빌드와 Rules 재검증·워크플로 문법 검사를 통과했으며, 원격 Actions 실행 성공은 푸시 후 확인해야 합니다. [CI 검증 기록](docs/implementation-07.md)에 재현 방법과 결과를 정리했습니다.

### 다음 단계

GitHub Actions 빌드·테스트 → JCloud 배포와 외부 접속 회귀 검증 → 최종 보고서 PDF·1~3분 영상 순으로 마무리합니다. 기능 범위는 현재 구현까지로 잡습니다.

패턴 8종 적용과 제출 준비 완료는 구분합니다. CI 설정은 추가했고, 원격 Actions 성공 기록·JCloud 배포·최종 PDF·영상은 남아 있습니다. URL 자동 크롤링·별도 Node API는 현재 범위에서 제외합니다. 본문 입력 보조는 명확한 라벨 항목만 읽고, 자동 할 일은 지원 단계에 따른 기본 체크리스트입니다.

### 문서

- [미리보기 권한·회원 안내·변경 차단](docs/implementation-10.md)
- [월별 달력·선택 날짜 디데이](docs/implementation-09.md)
- [CI 구성·새 설치·규칙 재검증](docs/implementation-07.md)
- [과제 평가 기준과 남은 작업](docs/assessment.md)
- [공고 본문 입력 보조·전형 일정 관리](docs/implementation-06.md)
- [준비할 일 생성·직접 관리·보존 규칙](docs/implementation-05.md)
- [패턴 8종의 실제 연결과 검증](docs/pattern-evidence.md)
- [수업 기준 패턴 구조 설계](docs/pattern-architecture.md)
- [실제 Firebase 인증·저장·접근 권한 검증](docs/implementation-04.md)
- [저장 계층 검증과 계정 변경 처리 보완](docs/implementation-03.md)
- [요구사항별 진행 현황](docs/progress-tracker.md): 과제 조건과 서비스 기능별 진행표
- [2차 인증·저장 연결 준비 기록](docs/implementation-02.md): 변경 이유·코드·검증 범위·커밋 비교
- [사용 흐름과 구현 계획](docs/flow-plan.md)
- [다음칸 · UI 디자인 (Figma)](https://www.figma.com/design/h89F3wuz2RpCz8Y3GnWb6l?node-id=3-165): 초록 계열 대시보드의 그리드 개선 시안. 표시된 공고와 일정은 예시 데이터입니다.
- [메인 화면 디자인 기준](docs/dashboard-design.md)
- [1차 구현·검증 기록](docs/implementation-01.md)
- 기존 `firestore.rules`의 본인/타 계정/비로그인 접근과 본인의 삭제는 실제 요청으로 검증했습니다. 새 규칙은 초기·변경 항목 내부 형식도 검사하며 실제 프로젝트 게시·할 일 저장까지 확인했습니다. 새 규칙에서 비소유자 삭제 거절은 에뮬레이터 검증 결과이며, 실제 서버에서 해당 요청을 다시 실행하지는 않았습니다.
- 본문 보조는 사이트에 접속하지 않습니다. 라벨 없는 자유 문장과 문서 파일 자체는 지원하지 않으며 모호한 값은 직접 확인합니다. 일정 안내는 같은 시작 시각만 비교합니다.
- 최초 후보의 Builder·검사 체인은 현재 기능의 필요성과 수업 기준을 검토해 Singleton·Factory Method로 교체했습니다. 선택 이유와 한계는 패턴 문서에 남겼습니다.
