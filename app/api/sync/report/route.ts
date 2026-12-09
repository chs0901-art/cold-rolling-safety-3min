import type { NextRequest } from "next/server";
import { apiError, requireApiUser } from "@/lib/api";
import { createReport } from "@/lib/reports";

/** 오프라인 대기열의 위험 제보 전송 (multipart). createdAt 은 기기에서 실제 작성한 시각. */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, "report:create");
  if (auth.res) return auth.res;
  const fd = await req.formData().catch(() => null);
  if (!fd) return apiError(400, "잘못된 요청입니다.");
  if (String(fd.get("userId") ?? "") !== auth.user.id) {
    return apiError(409, "다른 사람이 이 휴대폰에서 남긴 제보입니다. 그 사람이 로그인하면 전송됩니다.");
  }
  if (!fd.get("clientId")) return apiError(400, "잘못된 요청입니다.");

  const raw = new Date(String(fd.get("createdAt") ?? ""));
  const now = Date.now();
  // 시계가 이상하면 받은 시각으로 대신한다
  const createdAt = Number.isNaN(raw.getTime()) || raw.getTime() > now + 5 * 60_000 || raw.getTime() < now - 30 * 86400_000 ? undefined : raw;

  const res = await createReport(auth.user, fd, { createdAt });
  if ("error" in res) return apiError(422, res.error);
  return Response.json({ ok: true, id: res.id, duplicate: res.duplicate });
}
