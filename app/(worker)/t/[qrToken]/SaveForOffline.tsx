"use client";

import { useEffect } from "react";
import { saveCard, setLastUser, type OfflineCard } from "@/lib/offline/store";

/** 카드를 열면 기기에 저장해 둔다 (전파가 없어도 카드·확인 문제가 열리도록). 화면에는 보이지 않는다. */
export default function SaveForOffline({ token }: { token: string }) {
  useEffect(() => {
    if (!navigator.onLine || !("indexedDB" in window)) return;
    const ctrl = new AbortController();
    fetch(`/api/offline/card/${token}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Omit<OfflineCard, "openedAt">>) : null))
      .then((bundle) => {
        if (!bundle) return;
        setLastUser({ id: bundle.userId, name: bundle.userName });
        return saveCard(bundle);
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [token]);
  return null;
}
