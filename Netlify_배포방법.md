# 냉연 안전 3분 — Netlify 배포 방법 (체험판)

`냉연안전3분_netlify.zip` 을 Netlify 에 올리면 `https://○○○.netlify.app` 주소로 체험판이 열립니다.
빌드 과정이 없는 정적 사이트라서 Node·Git 이 없어도 됩니다.

## zip 안에 든 것

| 파일 | 역할 |
|---|---|
| `index.html` | 체험판 앱 전체 (화면·데이터·QR 생성기가 한 파일에 들어 있음) |
| `netlify.toml` | 배포 설정: 빌드 없음, 보안 헤더, 검색엔진 노출 막기, 캐시 |
| `manifest.webmanifest`, `icons/` | 휴대폰 "홈 화면에 추가" 할 때 앱 이름·아이콘 |
| `robots.txt` | 검색엔진 수집 막기 |

## 방법 1 — 끌어다 놓기 (가장 쉬움, 5분)

1. zip 파일의 **압축을 풉니다** (폴더 안에 `index.html` 이 바로 보여야 합니다).
2. 브라우저에서 **app.netlify.com/drop** 을 엽니다. Netlify 계정이 없으면 만듭니다 (무료).
3. 압축을 푼 **폴더 전체**를 화면의 점선 상자에 끌어다 놓습니다.
4. 잠시 뒤 `https://임의이름.netlify.app` 주소가 나옵니다. 그 주소를 열면 로그인 화면이 보입니다.
5. 주소를 바꾸려면: **Site configuration → Change site name** (예: `ns3-demo` → `ns3-demo.netlify.app`).

> 계정 없이 끌어다 놓으면 사이트가 1시간 뒤 사라집니다. 계속 쓰려면 로그인한 상태에서 올리세요.

## 방법 2 — 이미 만든 사이트를 새 내용으로 바꾸기

1. Netlify 에서 사이트를 엽니다 → **Deploys** 탭.
2. 화면 아래 "Drag and drop your site output folder here" 상자에 새로 압축을 푼 폴더를 끌어다 놓습니다.
3. 주소는 그대로이고 내용만 바뀝니다. 문제가 있으면 이전 배포를 골라 **Publish deploy** 로 되돌릴 수 있습니다.

## 방법 3 — GitHub 저장소에 연결 (푸시하면 자동 배포)

저장소: https://github.com/chs0901-art/cold-rolling-safety-3min (공개)

1. Netlify 로그인 → **Add new project → Import an existing project → GitHub**.
2. GitHub 권한 창이 뜨면 Netlify 가 `cold-rolling-safety-3min` 저장소를 읽을 수 있게 허용합니다.
3. 저장소를 고르면 설정이 저장소 맨 위 `netlify.toml` 에서 자동으로 채워집니다.
   - Base directory: `deploy/netlify` · Build command: 비움 · Publish directory: `deploy/netlify`
   - 화면에 다른 값(예: `npm run build`, `.next`)이 보이면 위 값으로 고칩니다.
4. **Deploy** 를 누르면 몇 초 뒤 `https://○○○.netlify.app` 주소가 생깁니다.

이후 내용을 바꿀 때:

```
node demo/build-netlify.mjs
git add -A
git commit -m "체험판 갱신"
git push
```

→ 푸시하면 Netlify 가 자동으로 새 버전을 게시합니다.

## 배포한 뒤 확인할 것

- 주소를 열고 "안전관리자로 바로 들어가기" → 현황판이 보이는지
- **QR 출력**에서 라벨을 만들고 휴대폰 카메라로 찍기 → 같은 사이트의 안전카드가 열리는지 (처음엔 로그인 화면이 먼저 나옵니다)
- 휴대폰에서 공유 → "홈 화면에 추가" 하면 "안전 3분" 아이콘이 생기는지

## 꼭 알아 둘 점

- **체험판입니다.** 데이터는 접속한 사람의 브라우저에만 저장되고 서로 공유되지 않습니다.
  A 휴대폰에서 서명해도 관리자 PC 현황판에는 나오지 않습니다.
- 서버 검증, 실제 로그인 보안, 오프라인 자동 전송은 없습니다. 계정·PIN 이 화면에 적혀 있으므로
  **실제 작업자 정보나 실제 사고 내용을 넣지 마세요.**
- 검색엔진에는 나오지 않게 해 두었지만, 주소를 아는 사람은 누구나 열 수 있습니다.
  보호가 필요하면 Netlify 유료 요금제의 **Password protection** 을 켜세요.
- 실제 운영용(서버·DB 가 있는 원래 앱)은 Netlify 정적 배포로는 동작하지 않습니다.
  SQLite·업로드 사진을 서버 디스크에 저장하기 때문이며, README 5절처럼 PostgreSQL 과 HTTPS 서버가 필요합니다.

## 다시 만들기

내용을 바꾼 뒤 프로젝트 폴더에서:

```
node demo/build-netlify.mjs
```

→ `deploy/netlify/` 폴더와 `냉연안전3분_netlify.zip` 이 새로 만들어집니다.
