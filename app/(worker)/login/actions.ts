"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/current-user";
import { safeNext } from "@/lib/auth";
import { isPinFormat, MAX_PIN_FAILS } from "@/lib/pin";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type LoginState = { error?: string; locked?: boolean };

// 계정이 없을 때도 응답 시간을 비슷하게 맞추기 위한 더미 해시
const DUMMY_HASH = bcrypt.hashSync("dummy-pin", 10);

const LOCKED_MSG = "PIN을 5번 틀려 계정이 잠겼습니다. 관리자에게 초기화를 요청하세요.";

type Candidate = { id: string; role: string; pinHash: string; status: string; consentAt: Date | null } | null;

async function finishLogin(user: Candidate, pin: string, next: string, notFoundMsg: string): Promise<LoginState> {
  if (!user) {
    await bcrypt.compare(pin, DUMMY_HASH);
    return { error: notFoundMsg };
  }
  if (user.status === "LOCKED") return { error: LOCKED_MSG, locked: true };
  if (user.status !== "ACTIVE") return { error: "사용이 중지된 계정입니다. 관리자에게 문의하세요." };

  const ok = await bcrypt.compare(pin, user.pinHash);
  if (!ok) {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { pinFailCount: { increment: 1 } },
      select: { pinFailCount: true },
    });
    if (updated.pinFailCount >= MAX_PIN_FAILS) {
      await prisma.user.update({ where: { id: user.id }, data: { status: "LOCKED" } });
      return { error: LOCKED_MSG, locked: true };
    }
    return { error: `PIN이 맞지 않습니다. (${updated.pinFailCount}/${MAX_PIN_FAILS}회 틀림, ${MAX_PIN_FAILS}회 틀리면 잠깁니다)` };
  }

  await prisma.user.update({ where: { id: user.id }, data: { pinFailCount: 0 } });
  await createSession(user);

  // 최초 로그인(동의 전)이면 PIN 변경·동의 화면으로
  if (!user.consentAt) redirect(`/setup?next=${encodeURIComponent(next)}`);
  redirect(next);
}

const SELECT = { id: true, role: true, pinHash: true, status: true, consentAt: true } as const;

/**
 * 로그인 시도 횟수 제한 (계정별 5회 잠금과 별도로, 여러 계정을 돌아가며 찍어 보는 것을 막는다)
 * 같은 IP 에서 10분에 30회. 공장 와이파이처럼 여러 명이 IP 하나를 쓰는 경우를 고려해 넉넉히 둔다.
 */
async function tooManyAttempts(): Promise<LoginState | null> {
  const r = rateLimit(`login:${await clientIp()}`, 30, 10 * 60_000);
  return r.ok ? null : { error: `로그인 시도가 너무 많습니다. ${Math.ceil(r.retryAfterSec / 60)}분 뒤에 다시 해 주세요.` };
}

export async function loginDirect(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const limited = await tooManyAttempts();
  if (limited) return limited;
  const employeeNo = String(formData.get("employeeNo") ?? "").trim();
  const pin = String(formData.get("pin") ?? "");
  const next = safeNext(formData.get("next"));

  if (!/^\d{4,10}$/.test(employeeNo)) return { error: "사번을 숫자로 입력하세요." };
  if (!isPinFormat(pin)) return { error: "PIN 4자리를 입력하세요." };

  const user = await prisma.user.findFirst({ where: { employeeNo, company: null }, select: SELECT });
  return finishLogin(user, pin, next, "사번 또는 PIN이 맞지 않습니다.");
}

export async function loginPartner(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const limited = await tooManyAttempts();
  if (limited) return limited;
  const company = String(formData.get("company") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const phoneLast4 = String(formData.get("phoneLast4") ?? "").trim();
  const pin = String(formData.get("pin") ?? "");
  const next = safeNext(formData.get("next"));

  if (!company) return { error: "업체를 선택하세요." };
  if (!name) return { error: "이름을 입력하세요." };
  if (!/^\d{4}$/.test(phoneLast4)) return { error: "휴대폰 뒷자리 4자리를 숫자로 입력하세요." };
  if (!isPinFormat(pin)) return { error: "PIN 4자리를 입력하세요." };

  const user = await prisma.user.findFirst({ where: { company, name, phoneLast4 }, select: SELECT });
  return finishLogin(user, pin, next, "입력한 정보 또는 PIN이 맞지 않습니다.");
}
