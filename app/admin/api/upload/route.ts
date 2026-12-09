import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { apiError, requireApiUser } from "@/lib/api";
import { MAX_PHOTO_BYTES, saveUpload } from "@/lib/uploads";

/**
 * 카드 단계·사고 사례 사진 올리기 (안전관리자).
 * multipart: kind=cards|cases, file=<이미지>. 실제 형식은 파일 앞부분으로 확인한다.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, "content:edit");
  if (auth.res) return auth.res;
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_PHOTO_BYTES + 64 * 1024) return apiError(413, "사진 용량이 너무 큽니다. (400KB 이하)");

  const form = await req.formData().catch(() => null);
  const kind = form?.get("kind");
  const file = form?.get("file");
  if (kind !== "cards" && kind !== "cases") return apiError(400, "잘못된 요청입니다.");
  if (!(file instanceof File)) return apiError(400, "사진을 골라 주세요.");
  try {
    const url = await saveUpload(kind, file);
    return NextResponse.json({ url });
  } catch (e) {
    return apiError(400, e instanceof Error ? e.message : "사진을 저장하지 못했습니다.");
  }
}
