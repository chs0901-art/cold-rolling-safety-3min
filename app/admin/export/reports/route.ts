import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/api";
import { getScope, reportWhere } from "@/lib/scope";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { periodKST, ymdKST } from "@/lib/admin/filters";
import { formatKST } from "@/lib/date";
import { userNames } from "@/lib/admin/names";
import { REPORT_STATUS_LABEL, REPORT_TYPE_LABEL, parseJsonArray, type ReportStatus, type ReportType } from "@/lib/types";

/**
 * 제보 CSV. ?from=&to= (기본 최근 30일). 관리감독자는 자기 공정만.
 * 제보자는 이름 대신 "기명/익명" 만 적는다 (제보를 꺼리지 않도록).
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req, "export:download");
  if (auth.res) return auth.res;
  const p = req.nextUrl.searchParams;
  const scope = getScope(auth.user, { process: p.get("process"), team: p.get("team") });
  const range = periodKST(p.get("from"), p.get("to") ?? p.get("date"));

  const reports = await prisma.report.findMany({
    where: { ...reportWhere(scope), createdAt: { gte: range.start, lt: range.end } },
    orderBy: { createdAt: "asc" },
    take: 20_000,
  });
  const names = await userNames(reports.map((r) => r.handledBy));

  const csv = toCsv(
    ["접수 일시", "유형", "공정", "위치", "내용", "사진 수", "제보자", "상태", "조치 내용", "처리자", "처리 일시"],
    reports.map((r) => [
      formatKST(r.createdAt),
      REPORT_TYPE_LABEL[r.type as ReportType] ?? r.type,
      r.process,
      r.location,
      r.content,
      parseJsonArray(r.photos).length,
      r.userId ? "기명" : "익명",
      REPORT_STATUS_LABEL[r.status as ReportStatus] ?? r.status,
      r.actionNote,
      r.handledBy ? (names.get(r.handledBy) ?? "") : "",
      r.handledAt ? formatKST(r.handledAt) : "",
    ]),
  );
  return csvResponse(`제보_${ymdKST(range.start)}_${ymdKST(new Date(range.end.getTime() - 1))}.csv`, csv);
}
