# 5차 구현: 준비할 일 생성과 직접 관리

기준일: 2026-12-11 · 변경 전: `a9bf0ae` · 상태별 생성 구현: `800d1e6`

## 사용 흐름

공고 등록의 ‘기본 준비할 일 함께 만들기’를 선택하면 공고와 기본 항목 2개를 같은 Firestore 문서·트랜잭션으로 저장한다. 상세 화면에서 자동 추가를 켜거나 끌 수 있고, 각 할 일의 제목·기한 날짜·시각을 수정하거나 직접 추가·삭제할 수 있다. 체크박스와 토스트의 되돌리기는 기존 Command를 사용한다.

| 상태 | 자동으로 제안·생성하는 기본 항목 |
|---|---|
| 관심 | 지원 자격·제출 서류 확인, 지원서 작성·제출 준비 |
| 지원 완료 | 접수 여부 확인, 후속 전형 일정 확인 |
| 서류 합격 | 후속 전형 안내 확인, 후속 전형 준비 |
| 면접 | 면접 장소·방식 확인, 면접 준비 |
| 최종 합격·불합격·지원 취소 | 새 항목 없이 보관, 대시보드의 활성 안내에서 제외 |

기본 체크리스트는 공고 본문을 분석한 결과가 아니다. 특정 서류·합격 발표일·면접 날짜를 추측하지 않으며 자동 항목의 기한은 비워 둔다. 사용자가 확인한 날짜·시각을 입력한다. 시각만 있고 날짜가 없는 입력은 거절한다.

## 보존·중복·실패 규칙

- 자동 추가는 `templateKey`가 없는 항목만 만든다. 같은 상태를 다시 선택하거나 이전 상태로 돌아가도 같은 항목을 추가하지 않는다.
- 자동 항목의 제목·기한 수정은 `userEdited: true`로 보관한다. 이후 상태가 바뀌어도 덮어쓰지 않고 활성 목록에 유지한다.
- 직접 추가한 항목은 자동 생성과 분리해 보존한다.
- 수정하지 않은 지난 단계의 자동 항목은 완료로 바꾸지 않는다. 상세에 ‘현재 단계 안내에서 제외’로 남기며 대시보드에서는 제외한다.
- 자동 항목 삭제는 `deleted: true` 기록을 남긴다. 상세·대시보드에서는 숨기되 중복 방지 키를 남겨 재생성을 막는다. 직접 추가한 항목은 배열에서 제거한다.
- 종료 상태에서는 직접 항목도 활성 안내에서 제외한다. 다시 진행 상태로 정정하면 완료되지 않은 관련 항목을 재표시한다.
- 자동 추가를 끄면 이후 항목 추가를 멈추며 기존 항목을 지우지 않는다. 기존 공고에서 설정이 없으면 기본값은 꺼짐이다.
- 공고별 200개 한도에는 삭제한 자동 항목 기록도 포함한다. 자동 생성 공간이 부족하면 상태·이력·할 일을 모두 반영하지 않고 실패한다.
- revision이 달라지면 오래된 편집·삭제·되돌리기를 거절한다. 저장 실패 시 기록과 편집 입력을 보존하며 성공 안내를 보내지 않는다.

## 데이터와 코드

저장 경로는 계속 `users/{uid}/jobs/{jobId}`이다. 별도 할 일 컬렉션이나 사용자 데이터 일괄 마이그레이션은 없다.

| 위치 | 변경 |
|---|---|
| [tasks.js](../src/domain/tasks.js) | 4단계 템플릿, 제목 1~120자·실제 날짜·시각 검사, 생성 병합·한도 |
| [applicationState.js](../src/domain/applicationState.js) | State의 단계별 템플릿·활성 목록 정책 |
| [records.js](../src/domain/records.js) | 공고와 할 일 생성, 수동 CRUD, 상태·이력·할 일 원자 변경, 구형 기록 읽기 |
| [JobFacade.js](../src/application/JobFacade.js) | 자동 옵션 전달, 기존 검사·저장·성공 이벤트 경로 재사용 |
| [jobRepository.js](../src/services/jobRepository.js) | Adapter에서 고정 등록 ID와 옵션을 비교하고 한 문서로 저장 |
| [JobForm.jsx](../src/components/JobForm.jsx) | 기본 생성 선택, 날짜 입력 이벤트 반영 |
| [TaskManager.jsx](../src/components/TaskManager.jsx) | 추가·수정·삭제 확인·기한 입력·로컬 오류 보존·자동 추가 설정 |
| [App.jsx](../src/App.jsx) | 할 일 저장 연결과 Observer 성공 안내, 오류 이후 상세에서 재시도 |

공고에 선택 필드 `taskAutomation: boolean`을 추가했다. 할 일은 기존 `id/title/dueDate/dueTime/completed`에 선택 필드 `templateKey/userEdited/deleted`를 둔다. 이전 기록에서 새 필드가 없어도 읽을 수 있다. 생성 ID는 `auto-{jobId}-{templateKey}`이므로 공고 간 체크 동작이 섞이지 않는다.

```mermaid
sequenceDiagram
    participant U as 등록·상세 화면
    participant F as JobFacade
    participant R as Repository
    participant D as 기록·State 규칙
    participant S as Firestore
    U->>F: 등록 또는 상태·할 일 변경
    F->>R: 생성 또는 revision 지정 갱신
    R->>D: 입력·상태·기존 항목으로 다음 기록 구성
    D-->>R: 공고·이력·할 일을 포함한 기록
    R->>S: 단일 문서 트랜잭션
    alt 저장 성공
        S-->>R: 성공
        R-->>F: 저장 결과
        F-->>U: 데이터 구독·성공 안내
    else 충돌 또는 실패
        S-->>R: 실패
        R-->>F: 오류
        F-->>U: 기존 기록·입력 유지, 오류 안내
    end
```

## Security Rules 변경과 경계

이전 규칙은 생성 시 `tasks.size() == 0`만 허용하므로 이번 기능에는 새 [firestore.rules](../firestore.rules) 게시가 필요하다. 새 규칙은 본인 경로·ownerId·생성 시각 보호·revision 증가 조건을 유지하면서 자동 항목 2개의 초기 저장을 허용한다. `taskAutomation`은 선택 bool 필드로 검사한다.

배열의 새 항목·변경 항목은 `removeAll`로 기존 항목과 구분한다. 한 요청에 바뀌는 항목은 할 일 2개·상태 이력 1개·일정 1개까지이며 각 내부 필드·길이·형식·허용 키를 검사한다. 앱의 현재 동작은 이 한도를 지킨다. 동일한 기존 배열 항목을 다시 검사하는 방식은 아니므로, 예전 규칙으로 저장된 항목 전체가 검증됐다고 주장하지 않는다. 앱에서는 읽은 할 일 전체를 검사한다. 서버의 날짜 문자열 검사는 형식 검사이며 잘못된 실제 달력 날짜는 앱에서 추가 거절한다.

규칙은 검증용 프로토타입이다. 소유자 접근과 입력 형식을 제한하도록 작성했으며, 공개 범위를 넓히기 전에 실제 환경에서 재확인해야 한다.

> I've set up prototype Security Rules to keep the data in Firestore safe. They are designed to be secure for owner-only access, immutable ownership, bounded fields and validation of inserted or changed task entries. However, you should review and verify them before broadly sharing your app. If you'd like, I can help you harden these rules.

참고: [공식 필드 검사 문서](https://firebase.google.com/docs/firestore/security/rules-fields), [Rules List.removeAll](https://firebase.google.com/docs/reference/rules/rules.List#removeAll).

## 검증과 재현

`npm test` 58개와 `npm run build`가 통과했다. 추가된 `tests/tasks.test.js` 13개는 등록 옵션·다른 공고 ID 분리·중복 방지·직접 CRUD·삭제 기록·입력 검사·기존 기록 호환·단계 정정·실패·용량 경계를 다룬다. 저장 대역을 사용하는 `tests/repository.test.js`는 12개이며 할 일 생성부터 상태·수정·삭제 기록 재조회까지 추가했다. 다른 테스트 33개도 통과했다.

| 화면 검증 | 확인한 결과 |
|---|---|
| 기본 생성 선택·해제 | 선택하면 2개, 해제하면 0개. 이후 상세에서 켜면 현재 단계 2개 생성 |
| 자동 항목 수정 | 제목 수정과 `12.15 14:00` 기한 저장·재표시 |
| 직접 항목·입력 검사 | 추가·삭제 확인, 날짜 없이 시간만 입력하면 거절하고 입력 유지 |
| 단계 변경·정정 | 면접·서류 합격 항목 생성, 직접 수정·추가 보존, 기존 단계 항목 보관 |
| 삭제·중복 방지 | 삭제한 자동 항목은 상태를 오가도 다시 표시되지 않음 |
| 완료·되돌리기 | 같은 Command로 완료값 복원 |
| 콘솔 | 확인한 동작에서 브라우저 오류 없음 |

기한 입력이 표시돼도 저장되지 않는 문제를 화면 검증에서 발견했다. 날짜·시각의 input 이벤트를 반영하고, 제출 시 실제 폼 값을 검증·저장하도록 수정한 뒤 기한 재표시를 확인했다.

Rules 실행 검사는 기본 단위 테스트와 분리했다. Java 21 이상과 Node.js 22.12 이상에서 아래처럼 준비한다. 테스트 전용 의존성은 일반 앱 빌드에 포함하지 않는다.

```powershell
npm --prefix tests/firestore ci
npm run test:rules
```

실제 서버를 사용하지 않도록 `demo-daeumkan-tests`, 로컬 포트 `8088`에 고정한다. [security.test.js](../tests/firestore/security.test.js)는 소유자 저장 경로, 실제 Adapter 트랜잭션, 비로그인·타 사용자 읽기·생성·수정·삭제, 초기·변경 항목 형식·200개 경계·소유자·revision·허용 필드를 확인한다. 에뮬레이터가 없으면 테스트가 실제 서버로 전환되지 않고 중단한다.

2026-12-11에 Firestore Standard 에뮬레이터에서 위 규칙을 컴파일·실행해 테스트 10개 전부 통과, 실패·건너뜀 0개를 확인했다. 정상 Adapter 생성·변경 경로뿐 아니라 비로그인·다른 계정의 삭제 거절도 검증했다. 200개 기존 항목 중 1개 수정은 허용되고 201개 저장은 거절됐다. 예상된 `permission-denied` 로그는 거절 검사의 결과이며 테스트 실패가 아니다.

실행 도구를 작업 폴더에 설치할 때 Windows 파일 권한 오류가 있어 임시 도구 경로를 지정한 같은 실행 세션에서 검증했다. 소스와 Rules는 현재 저장소 파일을 그대로 읽었고 실행 시 Rules 사본과 테스트 설정을 같은 임시 프로젝트 경로에 만들었다. 도구 경로가 필요한 환경에서는 `DAEUMKAN_RULES_TOOLS`로 테스트용 `package.json`·`node_modules`가 있는 폴더를 지정할 수 있다. 일반 환경의 재현 명령은 위와 같다.

에뮬레이터는 종료했다. 실제 Firebase 프로젝트 `daeumkan`에는 새 규칙을 아직 게시하지 않았으며, 이번 검증으로 실제 사용자 공고를 만들거나 삭제하지 않았다. 실제 서버에서 할 일 저장·재로그인 유지는 게시 이후 확인할 범위이다.

## 개발 단위

| 커밋 | 변경 |
|---|---|
| `5224b2b` | 기본 할 일 생성·등록 옵션·저장 계약·규칙 초안 |
| `b737c89` | 직접 추가·수정·삭제와 상세 화면 |
| `800d1e6` | 상태별 생성·기존 항목 보존·활성 목록 정책 |
| 이 기록을 추가하는 커밋 | 기한 입력 보완·저장 경로 통합 검사·규칙 실행 테스트·문서 |

남은 서비스 기능은 공고 가져오기와 사용자 전형 일정 관리다. 별도로 실제 서버의 네트워크 실패, 전체 회귀 검증, Actions·JCloud·최종 PDF·영상이 남아 있다. 보고서 초안은 갱신하지만 커밋하지 않는다.
