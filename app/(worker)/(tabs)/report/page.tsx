import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { OTHER_EQUIPMENT } from "@/lib/types";
import ReportClient from "./ReportClient";

export const metadata = { title: "위험 제보 · 냉연 안전 3분" };

/** W-06 위험·아차사고 제보 */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab } = await searchParams;

  // 위치 선택지: 공정 → 설비 (게시된 작업의 설비 + 기타)
  const tasks = await prisma.task.findMany({
    where: { published: true },
    select: { process: true, equipment: true },
    orderBy: [{ process: "asc" }, { equipment: "asc" }],
  });
  const places: Record<string, string[]> = {};
  for (const t of tasks) {
    places[t.process] ??= [];
    if (!places[t.process].includes(t.equipment)) places[t.process].push(t.equipment);
  }
  for (const p of Object.keys(places)) places[p].push(OTHER_EQUIPMENT);

  return (
    <main className="flex flex-col gap-4 px-4 pt-6">
      <h1 className="text-title">위험 제보</h1>
      <ReportClient places={places} userId={user.id} initialTab={tab === "mine" ? "mine" : "new"} />
    </main>
  );
}
