import "server-only";
import { cookies } from "next/headers";
import { signToken, verifyToken } from "./session";

/**
 * 확인 문제 진행 상태 — 서명된 httpOnly 쿠키에 둔다.
 * 서명(CheckLog 저장)은 이 쿠키에 passed=true 가 있을 때만 허용한다.
 * 정답 여부는 서버만 판정하고, 쿠키는 위조할 수 없다(HMAC).
 */
export const ATTEMPT_COOKIE = "ns3_attempt";
const ATTEMPT_TTL = 30 * 60; // 30분 안에 서명까지 마쳐야 한다

export type Attempt = {
  uid: string;
  taskId: string;
  cardVersion: number;
  tried: string[]; // 이번 진입에서 낸 문제 id
  first: boolean | null; // 이번 진입에서 처음 푼 문제를 맞혔는지
  passed: boolean;
};

export async function readAttempt(): Promise<Attempt | null> {
  const store = await cookies();
  return verifyToken<Attempt>("attempt", store.get(ATTEMPT_COOKIE)?.value);
}

/** 같은 사람·작업·카드 버전의 진행 상태만 이어 쓴다 */
export function sameAttempt(a: Attempt | null, uid: string, taskId: string, cardVersion: number): a is Attempt {
  return !!a && a.uid === uid && a.taskId === taskId && a.cardVersion === cardVersion;
}

export async function writeAttempt(a: Attempt) {
  const store = await cookies();
  store.set(ATTEMPT_COOKIE, await signToken("attempt", a, ATTEMPT_TTL), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ATTEMPT_TTL,
  });
}

export async function clearAttempt() {
  const store = await cookies();
  store.delete(ATTEMPT_COOKIE);
}
