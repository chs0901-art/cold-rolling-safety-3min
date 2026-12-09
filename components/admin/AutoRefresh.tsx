"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** 현황판 자동 새로고침 (기본 30초). 화면이 숨겨져 있으면 쉬었다가 다시 보이면 바로 갱신한다. */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  const [at, setAt] = useState("");
  useEffect(() => {
    const stamp = () =>
      setAt(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
    stamp();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      stamp();
    };
    const id = window.setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, seconds]);
  return (
    <p className="text-caption text-text-sub">
      {seconds}초마다 자동 갱신{at && ` · 마지막 갱신 ${at}`}
    </p>
  );
}
