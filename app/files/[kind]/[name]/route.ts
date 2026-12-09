import { getCurrentUser } from "@/lib/current-user";
import { readUpload } from "@/lib/uploads";

// 업로드 사진 (제보·카드 작업 순서·사고사례) — 로그인한 사용자만
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; name: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("로그인이 필요합니다", { status: 401 });
  const { kind, name } = await params;
  const file = await readUpload(kind, name);
  if (!file) return new Response("없는 파일입니다", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      // 파일 이름이 내용마다 달라 바뀌지 않으므로 오래 캐시 (오프라인 카드 사진용)
      "Cache-Control": "private, max-age=2592000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
