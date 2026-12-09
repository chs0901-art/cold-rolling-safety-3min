"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { createReport, DEVICE_RE } from "@/lib/reports";
import { parseJsonArray } from "@/lib/types";

export type SubmitResult = { ok: true } | { error: string };

export async function submitReport(formData: FormData): Promise<SubmitResult> {
  const user = await getCurrentUser();
  if (!user || !user.consentAt) return { error: "다시 로그인해 주세요." };
  const res = await createReport(user, formData);
  return "error" in res ? res : { ok: true };
}

export type MyReport = {
  id: string;
  type: string;
  location: string;
  content: string;
  photos: string[];
  status: string;
  actionNote: string | null;
  anonymous: boolean;
  createdAt: string;
  handledAt: string | null;
};

/** 내 제보: 내 계정으로 낸 것 + 이 기기에서 익명으로 낸 것 */
export async function getMyReports(deviceId: string): Promise<MyReport[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  const rows = await prisma.report.findMany({
    where: {
      OR: [{ userId: user.id }, ...(DEVICE_RE.test(deviceId) ? [{ deviceId, userId: null }] : [])],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    location: r.location,
    content: r.content,
    photos: parseJsonArray<string>(r.photos),
    status: r.status,
    actionNote: r.actionNote,
    anonymous: r.userId === null,
    createdAt: r.createdAt.toISOString(),
    handledAt: r.handledAt?.toISOString() ?? null,
  }));
}
