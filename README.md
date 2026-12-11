# 업무 취합 센터 (GitHub Pages + Google Apps Script + Google Sheets)

Supabase 없이 GitHub Pages를 프런트엔드로, Google Apps Script를 API/권한검증 계층으로, Google Sheets와 Drive를 저장소로 사용하는 MVP 프로젝트입니다.

## 포함 기능
- Google 로그인 (Google Identity Services)
- 관리자/매장 사용자 승인 목록
- 관리자 전용 계정 등록·비활성화
- 취합 업무 생성 및 대상 매장 지정
- 온라인 양식 생성 및 응답 제출
- 엑셀 파일 업로드(시트 데이터로 변환) 및 CSV/XLSX 내보내기
- 업무/응답 현황 조회

## 중요: 배포 전 필수 설정
이 프로젝트는 코드와 배포 절차를 제공하지만, 사용자의 Google Cloud 프로젝트, Apps Script 배포, GitHub 저장소에 대신 로그인하거나 배포할 수는 없습니다.
아래 설정값을 직접 입력해야 실제 서비스가 동작합니다.

1. Google Cloud Console에서 OAuth 웹 클라이언트 생성
   - 승인된 JavaScript 원본: `https://<GitHub사용자명>.github.io`
   - 클라이언트 ID를 `config.js`에 입력
2. Apps Script 프로젝트 생성 후 `gas/Code.gs` 전체 복사
3. Apps Script 프로젝트 설정에서 시간대 `Asia/Seoul`
4. `gas/Code.gs`의 `CONFIG.ADMIN_EMAIL` 및 초기 계정 목록 확인
5. Apps Script 편집기에서 `setup()`을 1회 실행하고 권한 승인
6. 웹 앱 배포:
   - 실행 사용자: 나
   - 액세스 권한: 모든 사용자
   - 배포 URL을 `config.js`에 입력
   - **공개 URL 자체가 보안 경계가 아닙니다. 모든 API 요청은 Google ID 토큰과 승인 목록을 검증합니다.**
7. GitHub 저장소에 프로젝트 파일을 올리고 Settings → Pages에서 배포
8. `config.js`의 `GAS_WEB_APP_URL`에 `/exec` 주소, `GOOGLE_CLIENT_ID`에 OAuth 클라이언트 ID 입력

## 보안 설계
- 프런트엔드의 계정 숨김/버튼 숨김은 보안으로 간주하지 않습니다.
- Apps Script에서 매 요청마다 Google ID 토큰을 Google tokeninfo에 확인하고 이메일/발급자/대상(aud)을 검증합니다.
- 승인 계정은 시트에 저장하며 관리자만 변경할 수 있습니다.
- 데이터 API는 서버에서 역할과 대상 매장 범위를 확인합니다.
- 최초 관리자: `chillinyg420@gmail.com`
- 초기 매장 계정: `gas/Code.gs`의 `INITIAL_USERS` 22개
- Google ID 토큰은 브라우저에서 발급되며, 토큰 만료 후 재로그인이 필요할 수 있습니다.

## MVP 제한 및 주의
- Google Sheets는 대규모 동시 편집용 데이터베이스가 아닙니다. 여러 사용자의 같은 행 동시 수정은 마지막 저장이 우선될 수 있습니다. 수정 시 버전 확인을 적용하지만, 고빈도 실시간 셀 공동 편집은 지원하지 않습니다.
- 엑셀 업로드는 브라우저에서 XLSX를 읽고 행 데이터를 API로 전송하는 방식입니다. 큰 파일은 Apps Script 실행시간/요청 크기 제한에 걸릴 수 있습니다. 처음에는 소규모 파일로 테스트하세요.
- 파일 첨부는 MVP에서 제외되어 있습니다. 다음 단계에서 Drive 업로드 전용 흐름을 추가하는 것을 권장합니다.
- Apps Script의 웹 앱 API는 CORS를 피하기 위해 JSONP 읽기 + 숨겨진 iframe 폼 POST + 작업 ID 폴링 방식을 사용합니다.
- Google Apps Script 및 Google Sheets/Drive의 서비스 약관·할당량·조직 정책을 확인하세요.

## 기본 테스트 순서
1. 관리자 계정으로 로그인
2. 매장 계정 한 개 추가/비활성화 테스트
3. 취합 업무 생성
4. 일반 계정으로 로그인해 대상 업무 제출
5. 관리자 계정으로 결과 조회 및 XLSX 다운로드
