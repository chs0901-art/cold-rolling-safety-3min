/* 냉연 안전 3분 — 서비스워커
 * - 앱 껍데기(오프라인 화면 + 그 화면의 JS·CSS)를 설치 때 받아 둔다
 * - 안전카드 사진은 화면이 직접 "ns3-card-photos" 캐시에 넣고, 여기서는 꺼내 주기만 한다
 * - 전파가 없을 때 /t/<QR> 주소로 들어오면 기기에 저장된 카드 화면(/offline?t=…)으로 보낸다
 * 내용을 바꾸면 VERSION 을 올린다.
 */
const VERSION = "v3";
const SHELL = `ns3-shell-${VERSION}`;
const STATIC = "ns3-static"; // /_next/static (파일 이름에 해시가 있어 바뀌지 않음)
const PAGES = "ns3-pages"; // 최근에 연 홈·제보 화면
const PHOTOS = "ns3-card-photos";
const OFFLINE_URL = "/offline";
const SHELL_FILES = [OFFLINE_URL, "/manifest.webmanifest", "/icons/icon-192.png", "/images/placeholder/step.svg", "/images/placeholder/case.svg"];
const PAGE_PATHS = ["/", "/report", "/cases"];

/** 오프라인 화면과 그 화면이 쓰는 JS·CSS 를 받아 둔다 (설치 때 + 새 빌드를 배포했을 때) */
async function precacheShell() {
  const cache = await caches.open(SHELL);
  await cache.addAll(SHELL_FILES);
  const html = await (await cache.match(OFFLINE_URL)).text();
  // HTML 의 <script src="/_next/static/..."> 와 화면 데이터 안의 "static/chunks/..." 를 모두 찾는다
  const found = html.match(/(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\s\\]+/g) || [];
  const assets = [...new Set(found.map((a) => (a.startsWith("/_next/") ? a : `/_next/${a}`)))];
  const st = await caches.open(STATIC);
  await Promise.all(assets.map((a) => st.add(a).catch(() => undefined)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("ns3-shell-") && key !== SHELL) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  // 로그인 화면에 오면 이전 사용자의 화면 캐시를 지운다
  if (event.data === "clear-pages") event.waitUntil(caches.delete(PAGES));
  // 화면이 새 빌드로 바뀌었으면(빌드 표시가 다르면) 오프라인 화면을 다시 받아 둔다
  if (event.data && event.data.type === "build") {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(SHELL);
        const prev = await cache.match("/__build");
        if (prev && (await prev.text()) === event.data.id) return;
        await precacheShell();
        await cache.put("/__build", new Response(event.data.id));
      })().catch(() => undefined),
    );
  }
});

async function cacheFirst(req, cacheName, store) {
  const hit = await caches.match(req, cacheName ? { cacheName } : undefined);
  if (hit) return hit;
  const res = await fetch(req);
  if (store && res.ok) (await caches.open(cacheName)).put(req, res.clone());
  return res;
}

async function navigate(req, url) {
  try {
    const res = await fetch(req);
    if (res.ok && !res.redirected && PAGE_PATHS.includes(url.pathname)) {
      (await caches.open(PAGES)).put(url.pathname, res.clone());
    }
    return res;
  } catch {
    const card = /^\/t\/([A-Za-z0-9_-]{16,64})(\/quiz)?\/?$/.exec(url.pathname);
    if (card) return Response.redirect(`/offline?t=${card[1]}`, 302);
    const page = PAGE_PATHS.includes(url.pathname) ? await caches.match(url.pathname, { cacheName: PAGES }) : undefined;
    if (page) return page;
    const view = url.pathname === "/report" ? "?view=report" : "";
    if (url.pathname === OFFLINE_URL || view) {
      return (await caches.match(OFFLINE_URL, { cacheName: SHELL, ignoreSearch: true })) || Response.error();
    }
    return Response.redirect(`${OFFLINE_URL}${view}`, 302);
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(navigate(req, url));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req, STATIC, true));
    return;
  }
  if (url.pathname.startsWith("/images/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(req, SHELL, false).catch(() => cacheFirst(req, STATIC, true)));
    return;
  }
  if (/^\/files\/(cards|cases)\//.test(url.pathname)) {
    // 저장된 카드 사진이면 캐시에서, 아니면 네트워크
    event.respondWith(caches.match(req, { cacheName: PHOTOS }).then((hit) => hit || fetch(req)));
  }
});
