# 냉연 안전 3분

작업 투입 전 3분 안에 안전카드를 확인하고 서명하는 모바일 웹앱 + 관리자 화면.
QR 찍기 → 핵심 위험 3개 확인 → 확인 문제(틀리면 카드 다시 보기) → 서명 → 현황판 반영.

- 작업자 화면: 휴대폰 세로 360px 기준, 글자 18px·버튼 56px 이상 (Playwright 로 점검)
- 관리자 화면 `/admin`: PC·태블릿 기준. 관리감독자는 자기 공정·조만, 안전관리자는 전체
- 전파가 없어도: 최근 연 카드 20개는 열리고, 서명·제보는 휴대폰에 저장했다가 연결되면 자동 전송
- 기술: Next.js 15 (App Router) · TypeScript · Tailwind · Prisma (SQLite → 운영은 PostgreSQL) · zod

> 시드 데이터(사람·작업·사례)는 모두 **가상**입니다. 실제 이름·사번을 넣지 마세요.

---

## 1. 설치·실행

필요: Node.js 20 이상

```bash
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
# .env 의 SESSION_SECRET 을 32자 이상 임의 문자열로 바꾼다
npx prisma migrate deploy     # DB 만들기 (prisma/dev.db)
npm run db:seed               # 가상 시드 데이터
npm run dev                   # http://localhost:3000
```

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 (서비스워커는 꺼져 있음. 켜려면 `.env` 에 `NEXT_PUBLIC_SW_DEV=1`) |
| `npm run build` → `npm start` | 운영 빌드·실행 (서비스워커 켜짐) |
| `npm run db:seed` | 시드 다시 넣기 (기존 데이터 지움. 감사 기록은 남음) |
| `npm run db:reset` | DB 를 완전히 지우고 새로 만들기 + 시드 |
| `npm run qr:list` | 시드 작업의 QR 주소 목록 (`npm run qr:list -- http://192.168.0.10:3000`) |
| `npm run test:e2e` | Playwright 테스트 (아래 4장) |
| `npm run icons` | 앱 아이콘 PNG 다시 만들기 |

### 휴대폰에서 시험하기
카메라 QR 스캔과 서비스워커(오프라인)는 **HTTPS 에서만** 동작합니다 (localhost 는 예외).
같은 와이파이의 휴대폰에서 시험하려면:

```bash
npx next dev --experimental-https -H 0.0.0.0
```

---

## 2. 시드 계정 (초기 PIN 모두 `1234`)

처음 로그인하면 개인정보 동의 → 새 PIN 4자리 설정 화면이 나옵니다 (1111, 1234 같은 쉬운 PIN 은 안 됨).

| 구분 | 로그인 | 이름 | 역할 | 소속 |
| --- | --- | --- | --- | --- |
| 직영 | 사번 `100001` | 김현장 | 작업자 | 산세 A조 |
| 직영 | 사번 `100002` | 이감독 | 관리감독자 | 산세 A조 |
| 직영 | 사번 `100003` | 박안전 | 안전관리자 | 안전보건팀 |
| 직영 | 사번 `100004`, `100005` | 최라인, 정압연 | 작업자 | 산세 A조 |
| 직영 | 사번 `100006`, `100007` | 한교대, 오설비 | 작업자 | 산세 B조 |
| 협력사 | 업체 `OO기공` · 이름 `홍길동` · 뒷자리 `5678` | 홍길동 | 작업자 | OO기공 |

- PIN 5번 틀리면 잠김 → 관리자 화면 `사용자 관리`에서 잠금 해제·PIN 초기화
- 같은 IP 에서 10분에 로그인 시도 30회 넘으면 잠시 막힘

---

## 3. 화면 구성

### 작업자 (휴대폰)
| 주소 | 화면 |
| --- | --- |
| `/login`, `/setup` | 로그인(직영·협력사), 첫 로그인 동의·PIN 설정 |
| `/` | 홈: QR 스캔, 작업 검색, 최근 확인, 공정별 작업 |
| `/t/<QR토큰>` → `/quiz` → `/done` | 안전카드 → 확인 문제 → 서명 완료 |
| `/report` | 위험·아차사고 제보 (사진 1~3장, 익명 가능), 내 제보 |
| `/cases` | 사고사례 |
| `/offline` | 전파 없을 때: 저장된 카드, 보낼 기록, 오프라인 제보 |

### 관리자 (`/admin`, 관리감독자·안전관리자)
| 메뉴 | 내용 | 권한 |
| --- | --- | --- |
| 현황판 | 날짜·공정·조 필터, 확인 인원·건수·첫 시도 정답률·미처리 제보, 미확인자, 작업별 표(80% 미만 "카드 개선 필요"), 30초 자동 새로고침, CSV 내보내기(확인 기록·제보) | 감독자: 자기 공정·조 |
| 제보 관리 | 상태별 탭, 14일 넘은 미완료 빨간 표시, 상세에서 조치 내용·상태 변경(처리자·처리일 자동), 카드 의견 탭 | 감독자: 자기 공정 |
| 콘텐츠 관리 | 작업 등록·게시, 안전카드 편집(핵심 위험 정확히 3개, 20자 경고, 5~8단계+사진), 임시저장 → 검수 요청 → 승인·게시(버전+1, 이전 버전 보관), 확인 문제 2~3개, 사고사례, QR 라벨 A6 출력 | 수정·승인: 안전관리자만 / 감독자: 검수 의견만 |
| 사용자 관리 | CSV 일괄 등록(양식 내려받기), PIN 초기화, 잠금 해제, 비활성화, 역할 변경 | 안전관리자만 |

- 확인 기록으로 개인 순위·점수를 만드는 화면은 일부러 두지 않았습니다.
- 권한은 화면뿐 아니라 모든 서버 액션·API 에서 다시 검사합니다 (`lib/auth.ts`, `lib/scope.ts`).

### 보안·기록
- **감사 기록(AuditLog)**: 서명, 콘텐츠 변경, 제보 처리, 권한·사용자 변경을 "누가·언제·무엇을" 남깁니다. DB 트리거가 수정·삭제를 막습니다 (추가만 가능).
- 입력값은 zod 로 검사, 업로드는 JPEG·PNG·WebP 만(파일 앞부분으로 실제 형식 확인), 400KB 이하.
- 업로드 사진은 `storage/uploads/` (공개 폴더 밖)에 두고 로그인한 사람만 볼 수 있습니다.

### 오프라인 동작
- 카드를 열면 카드·확인 문제·사고사례 요약·사진을 휴대폰에 저장 (최근 20개)
- 전파가 없을 때 QR 주소로 들어오면 저장된 카드로 확인 문제까지 진행. 서명·제보는 휴대폰 대기열(IndexedDB)에 저장
- 연결되면 자동 전송. 기기가 만든 고유 ID(clientId)로 중복 저장을 막고, 서명 시각은 실제 서명한 시각으로 저장
- 서버는 전송된 답을 다시 채점해 **정답이 아니면 저장하지 않음** (7일 넘은 서명도 거부)
- 화면 상단: "오프라인 — 연결되면 자동 전송됩니다 (대기 N건)"

---

## 4. 테스트 (Playwright)

```bash
npx playwright install chromium   # 처음 한 번
npm run test:e2e
```

- 테스트 전용 DB(`prisma/test.db`)를 새로 만들고 시드를 넣은 뒤 3100 포트로 개발 서버를 띄웁니다. 개발용 DB 는 건드리지 않습니다.
- 같은 폴더에서 `npm run dev` 가 돌고 있으면 `.next` 폴더가 겹치므로 끄고 실행하세요.

| 파일 | 내용 |
| --- | --- |
| `e2e/main-flow.spec.ts` | 로그인 → QR 주소 → 위험 체크 → 오답 → 재시도(다른 문제) → 정답 → 서명 → 현황판 자동 반영 / 작업자의 /admin 차단(화면·내보내기) / 오답 서명·로그인 없는 API 거부, 오프라인 서명 중복 방지 / 관리감독자 권한 범위 |
| `e2e/mobile-audit.spec.ts` | 360px 작업자 화면 10곳: 글자 18px(보조 글자 16px), 버튼 높이 56px |

---

## 5. 운영 서버 배포 — PostgreSQL 로 바꾸기

1. PostgreSQL 데이터베이스와 계정을 만든다.
2. `prisma/schema.prisma` 의 datasource 를 바꾼다.
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. `.env` 의 `DATABASE_URL` 을 PostgreSQL 주소로 바꾼다 (`.env.example` 예시 참고).
4. 지금 `prisma/migrations` 는 SQLite 용이므로 PostgreSQL 용으로 새로 만든다.
   ```bash
   mv prisma/migrations prisma/migrations_sqlite        # 보관
   npx prisma migrate dev --name init --create-only
   ```
5. 만들어진 `prisma/migrations/<날짜>_init/migration.sql` 맨 끝에 감사 기록 보호 트리거를 붙인다.
   ```sql
   CREATE OR REPLACE FUNCTION auditlog_append_only() RETURNS trigger AS $$
   BEGIN
     RAISE EXCEPTION 'AuditLog is append-only';
   END;
   $$ LANGUAGE plpgsql;

   CREATE TRIGGER "AuditLog_no_update_delete"
   BEFORE UPDATE OR DELETE ON "AuditLog"
   FOR EACH ROW EXECUTE FUNCTION auditlog_append_only();
   ```
6. `npx prisma migrate deploy` → (시험 서버만) `npm run db:seed` → `npm run build` → `npm start`
7. 운영 서버 앞에는 HTTPS 리버스 프록시(nginx 등)를 둔다. 서비스워커·카메라는 HTTPS 에서만 동작.
   프록시는 `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto` 를 넘겨야 로그인 시도 제한과 QR 주소가 맞게 동작합니다.
8. `.env` 에 `APP_URL=https://실제주소` 를 넣고 나서 QR 라벨을 출력한다.

> 로그인 시도 제한은 서버 메모리에 기록합니다. 서버를 여러 대로 늘리면 Redis 같은 공유 저장소로 바꿔야 하고,
> 업로드 사진(`storage/`)도 공유 디스크나 객체 저장소(S3 등)로 옮겨야 합니다.

---

## 6. 백업

백업 대상은 **DB** 와 **`storage/` 폴더(업로드 사진)** 두 가지입니다. `.env` 는 따로 안전한 곳에 보관합니다.

### SQLite (개발·소규모)
서버가 쓰는 중에도 안전하게 복사하려면 sqlite3 의 `.backup` 을 씁니다.
```bash
sqlite3 prisma/dev.db ".backup 'backup/safety-$(date +%Y%m%d).db'"
tar czf backup/uploads-$(date +%Y%m%d).tgz storage/
```

### PostgreSQL (운영)
```bash
# 매일 새벽 2시 (crontab -e)
0 2 * * * pg_dump -Fc "$DATABASE_URL" > /backup/safety-$(date +\%Y\%m\%d).dump && tar czf /backup/uploads-$(date +\%Y\%m\%d).tgz /srv/safety/storage
```
- 복구: `pg_restore -d "$DATABASE_URL" --clean safety-YYYYMMDD.dump` + `storage/` 풀기
- 최소 30일치 보관, 다른 서버(또는 외부 매체)에 한 부 더. 분기마다 실제로 복구해 보는 연습을 권장합니다.
- 확인 기록·감사 기록 보관 기간은 사내 규정(개인정보 동의서에 적은 기간)에 맞춰 정합니다.

---

## 7. 폴더 구조

```
app/
  (worker)/          작업자 화면: login, setup, (tabs)/홈·제보·사례·내정보, scan, t/[qrToken], offline
  admin/             관리자 화면: 현황판, reports, content, users, qr, export, api/upload
  api/               offline/card (오프라인 카드 묶음), sync/check·report (대기열 전송)
  files/[kind]/[name]  업로드 사진 (로그인 필요)
  manifest.ts        홈 화면 설치 정보
components/          공용 UI (PinPad, BottomNav, OfflineStatus, admin/*)
lib/
  auth.ts scope.ts   역할별 권한, 관리감독자 범위
  audit.ts           감사 기록
  checks.ts reports.ts  서명·제보 저장 (온라인·오프라인 공용)
  offline/           IndexedDB 저장소, 대기열 전송
  admin/             관리자 화면용 (현황판 계산, CSV, 입력 검사)
  rate-limit.ts api.ts uploads.ts session.ts ...
prisma/              schema.prisma, migrations, seed.ts
public/sw.js         서비스워커
public/icons/        앱 아이콘
e2e/                 Playwright 테스트
storage/             업로드 사진 (git 제외, 백업 대상)
demo/                체험판 HTML 원본 (app.js) 과 만들기 스크립트
```

## 8. 체험판 HTML (서버 없이 보여 주기용)

`냉연안전3분_체험판.html` 하나만 더블클릭하면 브라우저에서 화면 흐름을 체험할 수 있습니다.
데이터는 그 브라우저(localStorage)에만 저장되고, 위쪽 "처음 상태로" 버튼으로 되돌립니다.
실제 운영용이 아닙니다 — 서버 검증·오프라인 전송·실제 로그인 보안은 없습니다.

다시 만들기 (`prisma/seed.ts` 의 작업 데이터를 가져옵니다):

```
node demo/build.mjs            # 체험판 HTML 만
node demo/build-netlify.mjs    # 체험판 + deploy/netlify 폴더 + zip
```

GitHub 저장소를 Netlify 에 연결하면, 맨 위 `netlify.toml` 설정대로 `deploy/netlify` 폴더가 게시됩니다.
자세한 순서는 `Netlify_배포방법.md` 참고.
