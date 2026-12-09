import "server-only";
import { headers } from "next/headers";

/**
 * 간단한 메모리 기반 시도 횟수 제한 (서버 1대 기준).
 * 서버를 여러 대로 늘리면 Redis 같은 공유 저장소로 바꿔야 한다.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }
  hits.push(now);
  buckets.set(key, hits);
  // 메모리가 계속 늘지 않도록 가끔 정리
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
  }
  return { ok: true, retryAfterSec: 0 };
}

/** 요청한 쪽 IP (리버스 프록시 뒤에서는 X-Forwarded-For 첫 값) */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}
