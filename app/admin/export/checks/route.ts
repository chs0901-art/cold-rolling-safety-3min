import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/api";
import { checkLogWhere, getScope } from "@/lib/scope";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { dayRangeKST, periodKST, ymdKST } from "@/lib/admin/filters";
import { formatKST } from "@/lib/date";

/**
 * 확인 기록 CSV. ?date=YYYY-MM-DD (하루) 또는 ?from=&to= (기간, 최대 92일)
 * 관리감독자는 자기 공정·조만 내려받는다. 개인별 정답 여부는 넣지 않는다.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req, "export:download");
  if (auth.res) return auth.res;
  const p = req.nextUrl.searchParams;
  const scope = getScope(auth.user, { process: p.get("process"), team: p.get("team") });

  let range: { start: Date; end: Date };
  if (p.get("from") || p.get("to")) {
    range = periodKST(p.get("from"), p.get("to"));
    const max = 92 * 86400_000;
    if (range.end.getTime() - range.start.getTime() > max) range.start = new Date(range.end.getTime() - max);
  } else {
    range = dayRangeKST(p.get("date"));
  }

  const logs = await prisma.checkLog.findMany({
    where: { ...checkLogWhere(scope), checkedAt: { gte: range.start, lt: range.end } },
    orderBy: { checkedAt: "asc" },
    take: 50_000,
    select: {
      checkedAt: true,
      cardVersion: true,
      device: true,
      task: { select: { process: true, name: true, equipment: true } },
      user: { select: { name: true, employeeNo: true, dept: true, team: true, company: true } },
    },
  });

  const csv = toCsv(
    ["확인 일시", "공정", "설비", "작업", "카드 버전", "이름", "사번", "소속", "조", "협력사", "기기"],
    logs.map((l) => [
      formatKST(l.checkedAt),
      l.task.process,
      l.task.equipment,
      l.task.name,
      `v${l.cardVersion}`,
      l.user.name,
      l.user.employeeNo,
      l.user.dept,
      l.user.team,
      l.user.company,
      l.device,
    ]),
  );
  const label = ymdKST(range.start) === ymdKST(new Date(range.end.getTime() - 1)) ? ymdKST(range.start) : `${ymdKST(range.start)}_${ymdKST(new Date(range.end.getTime() - 1))}`;
  return csvResponse(`확인기록_${label}.csv`, csv);
}
