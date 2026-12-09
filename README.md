# 다음칸 (Daeumkan)

채용 공고를 모으고, 지원 과정에서 다음에 할 일을 챙겨주는 개인 지원 관리 서비스.

## 사용 흐름

로그인 → 공고 링크 입력 → 추출 결과 확인·수정 → 공고 저장·준비할 일 생성 → 지원 상태·일정 관리 → 우선순위와 지원 현황 확인

## 구현할 기능

1. 회원가입·로그인·개인별 접근
2. 링크 기반 공고 가져오기와 본문 입력 대안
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

React + JavaScript + Vite 화면에 이메일 회원가입·로그인 UI와 Firebase Authentication·Cloud Firestore 연결 코드를 추가했습니다. 실제 Firebase 프로젝트 설정과 보안 규칙 배포·검증은 아직 진행 전입니다. 설정이 없으면 로그인 준비 안내를 표시하며, 별도로 선택하는 미리보기에서는 예시 데이터만 사용하고 새로고침 시 초기화됩니다.

Firebase를 연결할 때는 `.env.example`을 `.env.local`로 복사하고 웹 앱 설정 4개를 입력합니다. Authentication의 이메일·비밀번호 로그인을 활성화하고 Firestore를 만든 뒤 `firestore.rules`를 배포해야 합니다. 저장 경로는 `users/{uid}/jobs/{jobId}`이며, 할 일·일정·이력은 해당 공고 문서에 함께 보관합니다. SDK는 버전을 고정한 공식 CDN 모듈을 사용하므로 실제 연결에는 인터넷이 필요합니다.

기존 핵심 규칙 테스트 9개와 빌드는 통과했습니다. 실제 계정의 로그인·재로그인 후 데이터 유지·다른 사용자 접근 거절은 프로젝트 연결 후 확인해야 합니다. 현재 자동화 테스트는 Firestore Security Rules를 실행하는 테스트가 아닙니다.

### 지금 확인할 수 있는 기능

- 초록 계열 3열 그리드 대시보드, 지원 현황과 마감 안내
- 대시보드·내 공고·일정 메뉴 이동, 브라우저 뒤로/앞으로 이동
- 공고 직접 등록·상세·수정·삭제, 입력 검사와 중복 링크 검사
- 회사·직무·메모 검색, 상태·지역 필터, 최근/마감순 정렬
- 지원 상태 변경과 변경 이력, 현황 집계 반영
- 할 일 완료·되돌리기, 일정 조회
- 좁은 화면에서 접히는 메뉴와 카드 재배치

### 실행

Node.js 22.12 이상에서 저장소 폴더를 연 뒤 실행합니다.

```powershell
npm install
npm run dev
```

기본 주소는 http://127.0.0.1:5173 입니다.

```powershell
npm test
npm run build
npm run preview
```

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
| `src/services` | Firebase SDK 초기화, 사용자별 공고 저장·조회와 트랜잭션 |
| `src/hooks` | 인증 상태, 공고 로딩·저장 상태, 화면 이동 |
| `tests` | 날짜 경계·권한과 연결될 상태 규칙·입력 검사 등 핵심 규칙 테스트 |

### 다음 단계

Firebase 프로젝트 생성·설정 → 실제 인증·저장·Security Rules 검증 → 링크 추출과 할 일 자동 생성 → 패턴별 구조 개선·검증 → GitHub Actions·JCloud 배포 순서로 진행합니다.

현재 UI 재사용이나 단순 상태 처리를 디자인 패턴 8종 적용 완료로 계산하지 않습니다. GitHub Actions·배포·보고서·영상도 아직 완료 전입니다.

### 문서

- [사용 흐름과 구현 계획](docs/flow-plan.md)
- [다음칸 · UI 디자인 (Figma)](https://www.figma.com/design/h89F3wuz2RpCz8Y3GnWb6l?node-id=3-165): 초록 계열 대시보드의 그리드 개선 시안. 표시된 공고와 일정은 예시 데이터입니다.
- [메인 화면 디자인 기준](docs/dashboard-design.md)
- [1차 구현·검증 기록](docs/implementation-01.md)
- Firestore 규칙 초안은 `firestore.rules`에 있으며, 실제 배포와 권한 검증은 다음 단계에서 진행합니다.
- 링크 자동 추출의 지원 사이트와 처리 방식은 실제 공고로 검증한 뒤 정합니다.
- 패턴 목록은 설계 후보이며 실제 구조와 검증을 확인한 뒤 확정합니다.
