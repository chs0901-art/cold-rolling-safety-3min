"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { feedbackWhere, getScope, reportWhere } from "@/lib/scope";
import { REPORT_STATUSES } from "@/lib/types";
import { actionUser, NO_PERMISSION } from "@/lib/admin/guard";

export type FormState = { error?: string; ok?: string };

const reportSchema = z
  .object({
    id: z.string().min(1).max(64),
    status: z.enum(REPORT_STATUSES),
    actionNote: z.string().trim().max(1000),
  })
  .refine((v) => v.status !== "DONE" || v.actionNote.length >= 2, { message: "완료로 바꾸려면 조치 내용을 적어 주세요.", path: ["actionNote"] });

/** 제보 상태·조치 내용 변경 (관리감독자는 자기 공정 제보만) */
export async function updateReport(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("report:handle");
  if (!user) return { error: NO_PERMISSION };
  const parsed = reportSchema.safeParse({ id: fd.get("id"), status: fd.get("status"), actionNote: fd.get("actionNote") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." };
  const { id, status, actionNote } = parsed.data;

  const report = await prisma.report.findFirst({ where: { id, ...reportWhere(getScope(user)) } });
  if (!report) return { error: "제보를 찾을 수 없거나 처리 권한이 없습니다." };
  if (report.status === status && (report.actionNote ?? "") === actionNote) return { ok: "바뀐 내용이 없습니다." };

  await prisma.$transaction(async (tx) => {
    await tx.report.update({
      where: { id },
      data: { status, actionNote: actionNote || null, handledBy: user.id, handledAt: new Date() },
    });
    await audit(user, "report.update", "Report", id, { from: report.status, to: status, actionNote }, tx);
  });
  revalidatePath("/admin/reports");
  revalidatePath("/admin");
  return { ok: "저장했습니다." };
}

const feedbackSchema = z.object({ id: z.string().min(1).max(64), status: z.enum(["RECEIVED", "REFLECTED", "DISMISSED"]) });

/** 카드 의견 처리: 반영 / 보류(반영 안 함) / 다시 접수 */
export async function updateFeedback(fd: FormData): Promise<void> {
  const user = await actionUser("report:handle");
  if (!user) return;
  const parsed = feedbackSchema.safeParse({ id: fd.get("id"), status: fd.get("status") });
  if (!parsed.success) return;
  const { id, status } = parsed.data;
  const fb = await prisma.cardFeedback.findFirst({ where: { id, ...feedbackWhere(getScope(user)) } });
  if (!fb || fb.status === status) return;
  await prisma.$transaction(async (tx) => {
    await tx.cardFeedback.update({ where: { id }, data: { status, handledBy: user.id, handledAt: new Date() } });
    await audit(user, "feedback.update", "CardFeedback", id, { from: fb.status, to: status }, tx);
  });
  revalidatePath("/admin/reports");
}
