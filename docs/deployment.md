# JCloud 배포

상태: 로컬 설정·배포 스크립트 준비. 제공된 SSH 대상의 연결을 시도했지만 실행 환경에서 TCP 연결이 Permission denied로 차단됐다. 키 인증·서버 명령·업로드는 수행되지 않았다.

React의 빌드 결과를 JCloud Ubuntu VM의 Nginx에서 제공한다. 인증과 DB 요청은 브라우저가 기존 Firebase 프로젝트 daeumkan으로 보낸다. 별도 Node API나 Firebase 프로젝트를 만들지 않는다.

## 필요한 접속 정보

- JCloud SSH 접속 주소·외부 포트·사용자명·로컬 키 파일 경로
- 웹 접속 외부 포트와 이에 연결된 VM 내부 포트
- 같은 VM에서 기존 서비스가 동작하는지 여부

SSH 외부 포트와 웹 외부 포트는 다를 수 있다. 주소나 포트를 다른 사람의 프로젝트에서 복사하지 않는다. 키 내용·비밀번호·개인 접속 설정은 커밋하지 않는다.

## 준비한 파일과 절차

[Nginx 설정](../deploy/nginx-daeumkan.conf)은 VM의 80번에서 /var/www/daeumkan을 제공한다. 기존 서비스가 있으면 먼저 포트와 서버 블록을 확인하고 충돌 없이 맞춘다. index.html은 재검증하고 해시가 붙은 assets는 캐시한다. 없는 asset 요청은 HTML 대신 404를 반환한다.

1. SSH로 OS·Nginx·기존 서비스·웹 포트 확인.
2. 필요한 경우 Nginx 설치와 다음칸 전용 디렉터리·설정 구성. 기존 서비스 설정을 임의로 지우지 않는다.
3. 로컬 `.env.local`의 기존 Firebase 설정으로 `npm run build` 실행. 키 파일·환경 파일 없이 dist의 정적 파일만 업로드.
4. `nginx -t` 성공 후 설정 반영.
5. JCloud 웹 포트 연결·보안 그룹에서 해당 내부 포트가 허용되는지 확인.
6. 외부 주소에서 로그인 화면, 새로고침, 로그인 후 목록 조회·홈·공고·일정 이동 확인.
7. 테스트용 기록으로 저장·재조회, 로그아웃과 계정 분리 확인. 실제로 수행한 결과만 아래에 기록.

앱은 hash 경로를 사용하므로 외부 주소 뒤의 #/jobs·#/schedule이 서버에 직접 전달되지 않는다. Firebase SDK를 공식 CDN에서 불러와 실제 로그인·저장에는 인터넷 연결이 필요하다. Firebase 웹 설정은 브라우저용이며 데이터 접근은 Authentication·Security Rules로 제어한다.

## 실제 결과

### 사용자 PC에서 한 번 실행

[배포 스크립트](../scripts/deploy-jcloud.ps1)는 빌드 → 정적 파일 묶기 → SCP 업로드 → [서버 설치 스크립트](../scripts/install-jcloud.sh) 실행을 수행한다. 아래 값은 자신의 접속 정보로 바꾼다. 원격 기본 OS는 Ubuntu, 비밀번호 없는 sudo 권한을 전제로 한다.

```powershell
.\scripts\deploy-jcloud.ps1 -Server "서버주소" -SshPort 22 -IdentityFile "키파일의 전체 경로"
```

서버는 다음칸 설정이 이미 있으면 갱신하고, 다른 Nginx 사이트나 같은 HTTP 포트의 서비스가 있으면 변경 전에 멈춘다. 새 Nginx를 설치한 경우에만 패키지의 기본 welcome 사이트 연결을 다음칸으로 교체한다. 기존 서비스 설정·방화벽은 임의로 바꾸지 않는다. 설치 후 nginx -t와 서버 내부 HTTP 200·없는 asset 404를 확인한다. 외부 접속 성공은 별도로 확인한다.

키·환경 파일은 묶지 않는다. 업로드 대상은 dist와 이 프로젝트의 Nginx·설치 스크립트이며, dist/deploy-revision.txt에 배포한 Git SHA를 적는다. 업로드 임시 파일은 서버의 고유한 /tmp/daeumkan-* 디렉터리에 남기고, Windows의 임시 압축 파일만 정리한다.

아직 배포 주소와 서버 검증 결과는 없다. 서버 확인 후 접속 주소, 배포한 코드 SHA, 실행 시각, 수행 결과를 추가한다. 로컬 빌드·스크립트 문법 검사 통과를 외부 배포 성공으로 기록하지 않는다.
