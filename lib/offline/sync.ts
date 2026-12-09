"use client";

import { listQueue, removeQueue, updateQueue, type QueueItem } from "./store";

/**
 * 대기열 전송. clientId 를 함께 보내므로 같은 항목을 여러 번 보내도 서버에는 한 번만 저장된다.
 * - 200: 저장(또는 이미 저장됨) → 대기열에서 뺀다
 * - 401/409: 로그인 필요·다른 사람 기록 → 그대로 두고 다음에 다시
 * - 그 밖의 4xx: 저장할 수 없는 기록 → "전송 실패"로 표시 (사용자에게 보임)
 * - 네트워크 오류·5xx: 연결이 돌아오면 다시
 */
let running: Promise<void> | null = null;

export function flushQueue(): Promise<void> {
  if (running) return running;
  running = doFlush().finally(() => {
    running = null;
  });
  return running;
}

async function send(item: QueueItem): Promise<Response> {
  if (item.kind === "check") {
    return fetch("/api/sync/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: item.clientId, userId: item.userId, checkedAt: item.createdAt, ...item.payload }),
    });
  }
  const fd = new FormData();
  fd.set("clientId", item.clientId);
  fd.set("userId", item.userId);
  fd.set("createdAt", item.createdAt);
  fd.set("deviceId", item.payload.deviceId);
  fd.set("type", item.payload.type);
  fd.set("process", item.payload.process);
  fd.set("equipment", item.payload.equipment);
  fd.set("content", item.payload.content);
  fd.set("anonymous", item.payload.anonymous ? "1" : "0");
  item.photos.forEach((b, i) => fd.append("photos", new File([b], `photo-${i + 1}.jpg`, { type: "image/jpeg" })));
  return fetch("/api/sync/report", { method: "POST", body: fd });
}

async function doFlush() {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  const items = (await listQueue()).filter((i) => i.status === "pending");
  for (const item of items) {
    let res: Response;
    try {
      res = await send(item);
    } catch {
      return; // 연결 끊김 — 다음 기회에
    }
    if (res.ok) {
      await removeQueue(item.clientId);
      continue;
    }
    if (res.status === 401 || res.status === 409 || res.status >= 500) {
      continue; // 지금은 보낼 수 없음 — 다른 항목은 계속 시도
    }
    const msg = await res
      .json()
      .then((j: { error?: string }) => j.error)
      .catch(() => undefined);
    await updateQueue({ ...item, status: "failed", error: msg ?? `전송 실패 (${res.status})` });
  }
}
