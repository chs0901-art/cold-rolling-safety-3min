"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { listQueue, QUEUE_EVENT, setLastUser } from "@/lib/offline/store";
import { flushQueue } from "@/lib/offline/sync";

/**
 * 모든 화면 상단: 서비스워커 등록 + 오프라인/대기열 표시 + 연결되면 자동 전송
 * 서비스워커는 운영 빌드에서만 켠다 (개발 중 캐시 혼선 방지). 개발에서 시험하려면 NEXT_PUBLIC_SW_DEV=1
 */
const SW_ENABLED = process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_SW_DEV === "1";

export default function OfflineStatus() {
  const pathname = usePathname();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(0);

  useEffect(() => {
    if (SW_ENABLED && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          // 새 빌드를 배포하면 webpack 파일 이름(해시)이 바뀐다 → 서비스워커가 오프라인 화면을 다시 받아 둔다
          const id = document.querySelector<HTMLScriptElement>('script[src*="/_next/static/chunks/webpack-"]')?.src;
          if (id && navigator.onLine) reg.active?.postMessage({ type: "build", id });
        })
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    // 로그인 화면: 이전 사용자의 화면 캐시를 지운다
    if (pathname?.startsWith("/login")) {
      navigator.serviceWorker?.controller?.postMessage("clear-pages");
      setLastUser(null);
    }
  }, [pathname]);

  useEffect(() => {
    if (pathname?.startsWith("/login")) return;
    let alive = true;
    const count = async () => {
      try {
        const q = await listQueue();
        if (!alive) return;
        setPending(q.filter((i) => i.status === "pending").length);
        setFailed(q.filter((i) => i.status === "failed").length);
      } catch {
        /* IndexedDB 를 못 쓰는 브라우저 */
      }
    };
    const sync = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) flushQueue().then(count).catch(() => undefined);
    };
    const offline = () => setOnline(false);
    sync();
    count();
    window.addEventListener("online", sync);
    window.addEventListener("offline", offline);
    window.addEventListener(QUEUE_EVENT, count);
    const timer = window.setInterval(sync, 30_000);
    return () => {
      alive = false;
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", offline);
      window.removeEventListener(QUEUE_EVENT, count);
      window.clearInterval(timer);
    };
  }, [pathname]);

  if (!online) {
    return (
      <div role="status" data-testid="offline-banner" className="sticky top-0 z-50 flex min-h-touch items-center gap-2 bg-text px-4 py-2 text-body font-bold text-white">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M3 3l18 18" />
        </svg>
        <span>
          오프라인 — 연결되면 자동 전송됩니다 (대기 {pending}건)
        </span>
      </div>
    );
  }
  if (failed > 0) {
    return (
      <a href="/offline" role="alert" className="sticky top-0 z-50 flex min-h-touch items-center gap-2 bg-danger px-4 py-2 text-body font-bold text-white">
        <span aria-hidden="true">⚠</span>
        보내지 못한 기록 {failed}건 — 눌러서 확인
      </a>
    );
  }
  if (pending > 0) {
    return (
      <div role="status" className="sticky top-0 z-50 flex min-h-touch items-center gap-2 bg-caution px-4 py-2 text-body font-bold text-text">
        <span aria-hidden="true">↻</span>
        저장해 둔 기록 {pending}건을 보내는 중…
      </div>
    );
  }
  return null;
}
