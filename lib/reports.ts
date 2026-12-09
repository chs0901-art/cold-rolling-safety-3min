import "server-only";
import { z } from "zod";
import { prisma } from "./db";
import { saveUpload } from "./uploads";
import { OTHER_EQUIPMENT } from "./types";
import type { CurrentUser } from "./current-user";

export const DEVICE_RE = /^[A-Za-z0-9-]{16,64}$/;
export const CLIENT_ID_RE = /^[A-Za-z0-9-]{16,64}$/;

const reportSchema = z.object({
  deviceId: z.string().regex(DEVICE_RE, "기기 정보를 읽지 못했습니다. 화면을 새로 고쳐 주세요."),
  type: z.enum(["HAZARD", "NEAR_MISS"], { errorMap: () => ({ message: "유형을 고르세요." }) }),
  process: z.string().trim().min(1, "위치(공정·설비)를 다시 골라 주세요.").max(50),
  equipment: z.string().trim().min(1, "위치(공정·설비)를 다시 골라 주세요.").max(80),
  content: z.string().trim().min(2, "내용을 한 줄 적어 주세요.").max(100, "내용은 100자 안으로 적어 주세요."),
  anonymous: z.boolean(),
  clientId: z.string().regex(CLIENT_ID_RE).optional(),
  createdAt: z.date().optional(),
});

/**
 * 위험 제보 저장 — 온라인 제출(서버 액션)과 오프라인 대기열 전송(/api/sync/report)이 함께 쓴다.
 * 같은 clientId 로 이미 저장됐으면 다시 저장하지 않는다.
 */
export async function createReport(
  user: CurrentUser,
  formData: FormData,
  opts: { createdAt?: Date } = {},
): Promise<{ ok: true; id: string; duplicate: boolean } | { error: string }> {
  const parsed = reportSchema.safeParse({
    deviceId: String(formData.get("deviceId") ?? ""),
    type: String(formData.get("type") ?? ""),
    process: String(formData.get("process") ?? ""),
    equipment: String(formData.get("equipment") ?? ""),
    content: String(formData.get("content") ?? ""),
    anonymous: formData.get("anonymous") === "1",
    clientId: formData.get("clientId") ? String(formData.get("clientId")) : undefined,
    createdAt: opts.createdAt,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  if (d.clientId) {
    const same = await prisma.report.findUnique({ where: { clientId: d.clientId }, select: { id: true } });
    if (same) return { ok: true, id: same.id, duplicate: true };
  }

  const photos = formData.getAll("photos").filter((f): f is File => f instanceof File);
  if (photos.length < 1 || photos.length > 3) return { error: "사진을 1~3장 넣어 주세요." };

  // 위치는 실제 등록된 공정·설비(또는 기타)만 허용
  const known = await prisma.task.findFirst({
    where: { process: d.process, published: true, ...(d.equipment === OTHER_EQUIPMENT ? {} : { equipment: d.equipment }) },
  });
  if (!known) return { error: "위치(공정·설비)를 다시 골라 주세요." };

  const urls: string[] = [];
  try {
    for (const p of photos) urls.push(await saveUpload("reports", p));
  } catch (e) {
    return { error: (e as Error).message };
  }

  const r = await prisma.report.create({
    data: {
      userId: d.anonymous ? null : user.id, // 익명이면 사람과 연결하지 않는다
      deviceId: d.deviceId,
      type: d.type,
      process: d.process,
      location: `${d.process} · ${d.equipment}`,
      content: d.content,
      photos: JSON.stringify(urls),
      clientId: d.clientId ?? null,
      ...(d.createdAt ? { createdAt: d.createdAt } : {}),
    },
  });
  return { ok: true, id: r.id, duplicate: false };
}
