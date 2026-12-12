# GitHub Actions CI

작업일: 2026-12-12 (한국 시간) · 변경 전: `eafe83c`

## 실행 범위

[ci.yml](../.github/workflows/ci.yml)은 push, pull request, 수동 실행에 반응한다. 다음 두 작업을 독립적으로 실행하며 어느 작업이든 실패하면 해당 검사를 실패로 남긴다.

| 작업 | 환경 | 수행 |
|---|---|---|
| Unit tests and production build | Ubuntu, Node.js 24 | 루트 `package-lock.json`으로 `npm ci` → `npm test` → `npm run build` |
| Firestore Security Rules | Ubuntu, Node.js 24, Temurin Java 21 | `npm --prefix tests/firestore ci` → `npm run test:rules` |

공식 checkout·setup-node·setup-java 액션을 사용한다. 저장소 읽기 권한만 주고 checkout 인증 정보는 보관하지 않는다. 같은 브랜치의 이전 실행은 새 실행이 시작되면 취소하며 작업별 제한 시간은 각각 10분과 15분이다. npm 다운로드 캐시는 각 잠금 파일을 기준으로 구분한다.

CI는 배포를 수행하지 않는다. 실제 Firebase 설정·서비스 계정 키·로그인 비밀번호 없이 실행하며, Rules 검사는 기존 실행기를 통해 `demo-daeumkan-tests`와 로컬 Firestore 에뮬레이터만 사용한다. 설정 없이 빌드할 수 있다는 결과가 실제 인증·데이터 연결의 성공을 뜻하지는 않는다. 최종 JCloud 빌드에는 앱의 Firebase 웹 설정을 별도로 반영하고 실제 접속 검증을 한다.

## 잠금 파일과 새 설치 검증

기존 루트 저장소에는 기본 앱의 잠금 파일이 없었다. 처음 기존 설치 폴더를 참조해 만든 잠금 파일에서는 React의 하위 의존성 `scheduler`가 빠져 새 설치 후 빌드가 실패했다. 설치 상태를 참조하지 않는 폴더에서 공식 npm 패키지 정보로 잠금 파일을 다시 생성하고, 이를 커밋 대상으로 추가했다. React·React DOM·Vite의 직접 의존성 버전은 변경하지 않는다.

일반 재현 명령:

```powershell
npm ci
npm test
npm run build
npm --prefix tests/firestore ci
npm run test:rules
```

Rules 실행에는 Java 21 이상이 필요하다. Windows의 도구 설치 경로 제약이 있는 환경에서는 [5차 기록](implementation-05.md)의 `DAEUMKAN_RULES_TOOLS` 방식으로 같은 테스트 의존성 잠금 파일을 별도 도구 경로에 설치할 수 있다.

## 로컬 확인 결과

| 검사 | 2026-12-12 결과 |
|---|---|
| 새 폴더, 로컬 Firebase 설정 없이 `npm ci` | 설치 성공 |
| 위 새 설치의 `npm test` | 72개 통과, 실패·건너뜀 0개 |
| 위 새 설치의 `npm run build` | 성공, 46개 모듈 |
| 별도 도구 경로에 Rules 잠금 파일로 `npm ci` 후 에뮬레이터 실행 | 10개 통과, 실패·건너뜀 0개, 종료 코드 0 |
| 공식 actionlint 1.7.12로 워크플로 검사 | 진단 없음, 종료 코드 0 |

로컬 Node는 24.14.1, Java는 설치된 JDK 24.0.2를 사용했다. CI의 Ubuntu·Temurin Java 21 환경을 실제 실행한 결과로 대체하지 않는다. Rules 검사의 `PERMISSION_DENIED` 로그는 거절을 예상한 테스트에서 발생한 것으로 전체 검사는 성공했다. 에뮬레이터는 종료했으며 실제 Firebase 데이터와 배포 규칙은 변경하지 않았다.

## 원격 실행 확인

초기 CI 작성 당시에는 원격 성공이 확인되지 않았다. 이후 사용자의 푸시를 반영해 2026-12-13에 아래 실행의 요약 화면을 직접 확인했다.

| 항목 | 확인 결과 |
|---|---|
| 실행 | [CI #8](https://github.com/xilver2918/project-daeumkan/actions/runs/48997112377), main push |
| 대상 SHA | `eff3f114281d3c0220a09b745f58a2c8e6d62e18` |
| 실행 시각 | 2026-12-13 01:22 한국 시간 |
| Unit tests and production build | 성공, 10초 |
| Firestore Security Rules | 성공, 29초 |
| 전체 상태 | Success, 31초 |

공개 요약의 커밋·실행 상태·두 작업의 성공을 확인했다. 로그인해야 열리는 상세 로그를 읽은 결과로 기록하지 않는다. 최신 로컬 검사 수는 단위/SDK 대역 111개, Rules 20개이며 각각 [14차](implementation-14.md)·[13차](implementation-13.md) 기록에 있다.

이후 변경의 CI 확인 순서는 다음과 같다.

1. 푸시한 커밋 SHA와 실행 대상 SHA가 일치하는지 확인한다.
2. 두 작업이 모두 성공했는지 확인한다. 설치·테스트·빌드 중 실패한 단계가 있으면 해당 로그를 보고 수정한다.
3. 성공한 실행의 상세 URL과 SHA를 최종 보고서에 기록한다. 워크플로 URL 자체는 성공 실행의 증거를 대체하지 않는다.
4. JCloud 배포와 외부 브라우저의 인증·CRUD는 별도로 확인한다.

## 참고

- [GitHub setup-node](https://github.com/actions/setup-node): Node 버전과 잠금 파일 기반 npm 캐시
- [GitHub checkout](https://github.com/actions/checkout): 소스 체크아웃과 읽기 권한
- [GitHub setup-java](https://github.com/actions/setup-java): Temurin JDK 준비
- [Firebase 에뮬레이터 CI 안내](https://firebase.google.com/docs/emulator-suite/install_and_configure): 로컬 에뮬레이터 실행
