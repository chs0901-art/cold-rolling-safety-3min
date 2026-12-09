import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./session";
import { can, safeNext, type Permission } from "./auth";
import type { Role } from "./types";

export type CurrentUser = {
  id: string;
  name: string;
  employeeNo: string | null;
  dept: string;
  team: string | null;
  company: string | null;
  role: Role;
  consentAt: Date | null;
};

/** 쿠키의 세션을 검증하고 DB 에서 사용자를 다시 읽는다. 잠금·비활성 계정은 null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    select: { id: true, name: true, employeeNo: true, dept: true, team: true, company: true, role: true, consentAt: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return null;
  const { status: _status, ...rest } = user;
  return { ...rest, role: rest.role as Role };
}

/** 미들웨어가 넣어 준 현재 경로 (로그인·동의 후 돌아올 주소) */
export async function currentPath(): Promise<string> {
  const h = await headers();
  return safeNext(h.get("x-next-path"));
}

/** 로그인 + 최초 설정(PIN 변경·동의)까지 마친 사용자만 통과 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  const next = await currentPath();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!user.consentAt) redirect(`/setup?next=${encodeURIComponent(next)}`);
  return user;
}

/** 특정 권한이 있어야 통과. 없으면 null 을 돌려 화면에서 안내한다. */
export async function requirePermission(permission: Permission): Promise<CurrentUser | null> {
  const user = await requireUser();
  return can(user.role, permission) ? user : null;
}

export async function createSession(user: { id: string; role: string }) {
  const token = await signSession({ uid: user.id, role: user.role as Role });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
