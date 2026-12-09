"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, destroySession } from "@/lib/current-user";

/** 처음 설정 도중 다른 계정으로 바꿔 로그인할 때 */
export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
import { safeNext } from "@/lib/auth";
import { isPinFormat, isWeakPin } from "@/lib/pin";

export type SetupState = { error?: string; step?: "pin" };

export async function completeSetup(_prev: SetupState, formData: FormData): Promise<SetupState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const next = safeNext(formData.get("next"));
  if (user.consentAt) redirect(next);

  if (formData.get("consent") !== "yes") return { error: "개인정보 수집·이용에 동의해야 앱을 쓸 수 있습니다." };

  const pin = String(formData.get("pin") ?? "");
  const pinConfirm = String(formData.get("pinConfirm") ?? "");
  if (!isPinFormat(pin)) return { error: "새 PIN 4자리를 입력하세요.", step: "pin" };
  if (pin !== pinConfirm) return { error: "두 번 입력한 PIN이 서로 다릅니다. 다시 입력하세요.", step: "pin" };
  if (isWeakPin(pin)) return { error: "1111, 1234처럼 쉬운 PIN은 쓸 수 없습니다.", step: "pin" };

  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { pinHash: true } });
  if (current && (await bcrypt.compare(pin, current.pinHash))) {
    return { error: "처음 받은 PIN과 다른 번호로 정하세요.", step: "pin" };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { pinHash: await bcrypt.hash(pin, 10), consentAt: new Date(), pinFailCount: 0 },
  });
  redirect(next);
}
