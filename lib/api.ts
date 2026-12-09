import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodSchema } from "zod";
import { getCurrentUser, type CurrentUser } from "./current-user";
import { can, type Permission } from "./auth";

/** 라우트 핸들러 공통 오류 응답 */
export function apiError(status: number, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** 다른 사이트에서 보낸 쓰기 요청 차단 (서버 액션은 Next 가 자체 검사한다) */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/**
 * 로그인·최초 설정·권한을 한 번에 확인한다.
 * 실패하면 { res } 에 돌려줄 응답이 들어 있다.
 */
export async function requireApiUser(
  req: NextRequest,
  permission?: Permission,
): Promise<{ user: CurrentUser; res?: undefined } | { user?: undefined; res: NextResponse }> {
  if (req.method !== "GET" && !sameOrigin(req)) return { res: apiError(403, "잘못된 요청입니다.") };
  const user = await getCurrentUser();
  if (!user || !user.consentAt) return { res: apiError(401, "다시 로그인해 주세요.") };
  if (permission && !can(user.role, permission)) return { res: apiError(403, "권한이 없습니다.") };
  return { user };
}

/** JSON 본문을 zod 로 검사 */
export async function parseJson<T>(req: NextRequest, schema: ZodSchema<T>): Promise<{ data: T; res?: undefined } | { data?: undefined; res: NextResponse }> {
  const body = await req.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { res: apiError(400, "입력값이 올바르지 않습니다.", { issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }) };
  }
  return { data: parsed.data };
}
