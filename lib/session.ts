/**
 * 서명된 토큰 (Edge 런타임에서도 동작 — 미들웨어에서 import 한다)
 *
 * 형식: base64url(JSON payload) + "." + base64url(HMAC-SHA256 서명)
 * - 세션 쿠키: httpOnly · SameSite=Lax · 30일. 미들웨어가 DB 조회 없이 역할을 확인한다.
 *   계정 잠금·비활성은 서버의 getCurrentUser() 가 매 요청 DB 에서 다시 확인한다.
 * - 확인 문제 진행 쿠키(lib/attempt.ts)도 같은 서명을 쓴다.
 */
import type { Role } from "./types";

export const SESSION_COOKIE = "ns3_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30일 (초)

export type SessionPayload = { uid: string; role: Role; exp: number };

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

let keyPromise: Promise<CryptoKey> | null = null;
function getKey(): Promise<CryptoKey> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET 환경변수가 없거나 32자보다 짧습니다. .env 를 확인하세요.");
  }
  keyPromise ??= crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
  return keyPromise;
}

/** 객체에 만료 시각(exp, 초)을 붙여 서명한다. kind 로 토큰 용도를 구분한다. */
export async function signToken<T extends object>(kind: string, data: T, ttlSeconds: number): Promise<string> {
  const payload = { ...data, k: kind, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const body = b64urlEncode(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await getKey(), enc.encode(body)));
  return `${body}.${b64urlEncode(sig)}`;
}

/** 서명·만료·용도를 확인하고 payload 를 돌려준다. 하나라도 틀리면 null. */
export async function verifyToken<T>(kind: string, token: string | undefined | null): Promise<(T & { exp: number }) | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    // crypto.subtle.verify 는 상수 시간 비교를 한다
    const ok = await crypto.subtle.verify("HMAC", await getKey(), b64urlDecode(sig), enc.encode(body));
    if (!ok) return null;
    const payload = JSON.parse(dec.decode(b64urlDecode(body)));
    if (payload?.k !== kind || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload as T & { exp: number };
  } catch {
    return null;
  }
}

export function signSession(data: { uid: string; role: Role }): Promise<string> {
  return signToken("session", data, SESSION_MAX_AGE);
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  const p = await verifyToken<SessionPayload>("session", token);
  return p && typeof p.uid === "string" ? p : null;
}
