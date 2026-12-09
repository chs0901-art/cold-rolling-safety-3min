import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "./lib/session";
import { canAccessAdmin } from "./lib/auth";

// 로그인 없이 열리는 경로
const PUBLIC_PATHS = ["/login"];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const nextPath = pathname + search;

  // 서버 컴포넌트가 "원래 가려던 주소"를 알 수 있도록 헤더로 넘긴다
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-next-path", nextPath);
  const pass = () => NextResponse.next({ request: { headers: requestHeaders } });

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return pass();

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    // API 는 화면 이동 대신 401 (오프라인 대기열이 "다시 로그인 필요"로 알아듣게)
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "다시 로그인해 주세요." }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(nextPath)}`;
    return NextResponse.redirect(url);
  }

  // /admin 은 관리감독자·안전관리자만
  if ((pathname === "/admin" || pathname.startsWith("/admin/")) && !canAccessAdmin(session.role)) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "?denied=admin";
    return NextResponse.redirect(url);
  }

  return pass();
}

export const config = {
  // 정적 파일·이미지·PWA 파일(서비스워커, manifest, 아이콘)은 제외
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|icons/|sw.js|manifest.webmanifest).*)"],
};
