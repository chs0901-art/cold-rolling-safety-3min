/**
 * 기기 저장소 (IndexedDB, 브라우저 전용)
 * - cards: 최근 연 안전카드 20개 (카드 + 확인 문제 + 사고사례 요약)
 * - queue: 전파가 없을 때 남긴 서명·제보 (연결되면 /api/sync/* 로 전송)
 */
"use client";

import type { CardStep } from "@/lib/types";

export const MAX_SAVED_CARDS = 20;
export const PHOTO_CACHE = "ns3-card-photos";
const DB_NAME = "ns3-offline";
const DB_VERSION = 1;
export const QUEUE_EVENT = "ns3-queue";

export type OfflineCard = {
  token: string;
  userId: string;
  userName: string;
  savedAt: string;
  openedAt: number;
  task: { name: string; process: string; equipment: string; riskLevel: string };
  card: {
    version: number;
    revisedAt: string;
    isNew: boolean;
    keyRisks: string[];
    ppe: string[];
    preActions: string[];
    steps: CardStep[];
    prohibited: string[];
  };
  quizzes: { id: string; question: string; options: string[]; answerIndex: number; explanation: string }[];
  cases: { occurredAt: string; type: string; what: string; cause: string; action: string; photoUrl: string | null }[];
};

export type QueueItem =
  | {
      kind: "check";
      clientId: string;
      userId: string;
      createdAt: string; // 실제 서명 시각
      status: "pending" | "failed";
      error?: string;
      label: string; // 화면 표시용 (작업명)
      payload: { token: string; cardVersion: number; answers: { quizId: string; picked: number }[] };
    }
  | {
      kind: "report";
      clientId: string;
      userId: string;
      createdAt: string;
      status: "pending" | "failed";
      error?: string;
      label: string;
      payload: { deviceId: string; type: string; process: string; equipment: string; content: string; anonymous: boolean };
      photos: Blob[];
    };

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("cards")) db.createObjectStore("cards", { keyPath: "token" });
      if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "clientId" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function run<T>(store: "cards" | "queue", mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

/** 이 휴대폰에서 마지막으로 로그인한 사람 (오프라인 서명·제보를 누구 이름으로 남길지) */
export const LAST_USER_KEY = "ns3_last_user";
export function getLastUser(): { id: string; name: string } | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_USER_KEY) ?? "null");
  } catch {
    return null;
  }
}
export function setLastUser(u: { id: string; name: string } | null) {
  if (u) localStorage.setItem(LAST_USER_KEY, JSON.stringify(u));
  else localStorage.removeItem(LAST_USER_KEY);
}

export function newClientId(): string {
  return crypto.randomUUID();
}

// ───────── 카드 ─────────
export async function getCard(token: string): Promise<OfflineCard | undefined> {
  return run<OfflineCard | undefined>("cards", "readonly", (s) => s.get(token));
}

export async function listCards(): Promise<OfflineCard[]> {
  const all = await run<OfflineCard[]>("cards", "readonly", (s) => s.getAll());
  return all.sort((a, b) => b.openedAt - a.openedAt);
}

function photoUrls(c: OfflineCard): string[] {
  return [...c.card.steps.map((s) => s.photoUrl), ...c.cases.map((x) => x.photoUrl)].filter(
    (u): u is string => typeof u === "string" && u.startsWith("/"),
  );
}

/** 카드를 저장하고 사진을 캐시에 담는다. 20개를 넘으면 오래 안 연 카드부터 지운다. */
export async function saveCard(card: Omit<OfflineCard, "openedAt">): Promise<void> {
  await run("cards", "readwrite", (s) => s.put({ ...card, openedAt: Date.now() }));

  const cards = await listCards();
  for (const old of cards.slice(MAX_SAVED_CARDS)) await run("cards", "readwrite", (s) => s.delete(old.token));

  if (!("caches" in window)) return;
  const keep = new Set(cards.slice(0, MAX_SAVED_CARDS).flatMap(photoUrls));
  const cache = await caches.open(PHOTO_CACHE);
  for (const url of photoUrls(card as OfflineCard)) {
    if (!(await cache.match(url))) await cache.add(url).catch(() => undefined);
  }
  // 남은 카드가 쓰지 않는 사진은 지운다
  for (const req of await cache.keys()) {
    if (!keep.has(new URL(req.url).pathname)) await cache.delete(req);
  }
}

// ───────── 대기열 ─────────
function notify() {
  window.dispatchEvent(new Event(QUEUE_EVENT));
}

export async function enqueue(item: QueueItem): Promise<void> {
  await run("queue", "readwrite", (s) => s.put(item));
  notify();
}

export async function listQueue(): Promise<QueueItem[]> {
  const all = await run<QueueItem[]>("queue", "readonly", (s) => s.getAll());
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeQueue(clientId: string): Promise<void> {
  await run("queue", "readwrite", (s) => s.delete(clientId));
  notify();
}

export async function updateQueue(item: QueueItem): Promise<void> {
  await run("queue", "readwrite", (s) => s.put(item));
  notify();
}
