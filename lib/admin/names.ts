import "server-only";
import { prisma } from "@/lib/db";

/** 처리자·승인자처럼 User.id 로 저장된 값을 이름으로 바꾼다 */
export async function userNames(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const uniq = [...new Set(ids.filter((v): v is string => !!v))];
  if (uniq.length === 0) return new Map();
  const rows = await prisma.user.findMany({ where: { id: { in: uniq } }, select: { id: true, name: true } });
  return new Map(rows.map((r) => [r.id, r.name]));
}
