import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { feedbackWhere, getScope, reportWhere } from "@/lib/scope";
import { formatKST } from "@/lib/date";
import { REPORT_TYPE_LABEL, type ReportType } from "@/lib/types";
import { isOverdue, OVERDUE_DAYS, sp } from "@/lib/admin/filters";
import { userNames } from "@/lib/admin/names";
import { Notice, OverdueMark, PageTitle, ReportStatusPill, smallBtn, tableCls, tdCls, thCls } from "@/components/admin/ui";
import { updateFeedback } from "./actions";

type SP = Promise<Record<string, string | string[] | undefined>>;

const TABS = [
  { key: "open", label: "미처리" },
  { key: "RECEIVED", label: "접수" },
  { key: "IN_PROGRESS", label: "조치중" },
  { key: "DONE", label: "완료" },
  { key: "all", label: "전체" },
  { key: "FEEDBACK", label: "카드 의견" },
] as const;

const FB_LABEL: Record<string, string> = { RECEIVED: "접수", REFLECTED: "반영", DISMISSED: "보류" };

/** A-02 제보 관리 */
export default async function ReportsPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePermission("report:handle");
  if (!user) return <Notice tone="error">제보를 처리할 권한이 없습니다.</Notice>;
  const q = await searchParams;
  const tabKey = sp(q.tab, 20);
  const tab = TABS.find((t) => t.key === tabKey)?.key ?? "open";
  const scope = getScope(user);

  return (
    <div>
      <PageTitle sub={`접수 후 ${OVERDUE_DAYS}일이 지나도 완료되지 않은 제보는 빨간 표시가 붙습니다.${scope.all ? "" : ` · ${scope.process} 공정만 표시`}`}>
        제보 관리
      </PageTitle>
      <nav aria-label="제보 상태" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/reports?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 text-caption font-bold ${tab === t.key ? "border-primary bg-primary text-white" : "border-border-soft bg-surface text-text"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "FEEDBACK" ? <FeedbackList scopeWhere={feedbackWhere(scope)} /> : <ReportList where={{ ...reportWhere(scope), ...statusWhere(tab) }} />}
    </div>
  );
}

function statusWhere(tab: string): Prisma.ReportWhereInput {
  if (tab === "open") return { status: { not: "DONE" } };
  if (tab === "all") return {};
  return { status: tab };
}

async function ReportList({ where }: { where: Prisma.ReportWhereInput }) {
  const rows = await prisma.report.findMany({ where, orderBy: { createdAt: "asc" }, take: 300 });
  const now = Date.now();
  if (rows.length === 0) return <p className="card p-6 text-body text-text-sub">해당하는 제보가 없습니다.</p>;
  return (
    <div className="card overflow-x-auto p-2">
      <table className={tableCls}>
        <thead>
          <tr>
            <th className={thCls}>접수</th>
            <th className={thCls}>유형</th>
            <th className={thCls}>위치</th>
            <th className={thCls}>내용</th>
            <th className={thCls}>상태</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const overdue = isOverdue(r.createdAt, r.status, now);
            return (
              <tr key={r.id} data-testid="report-row" className={overdue ? "bg-danger-bg" : undefined}>
                <td className={`${tdCls} whitespace-nowrap`}>{formatKST(r.createdAt)}</td>
                <td className={`${tdCls} whitespace-nowrap`}>{REPORT_TYPE_LABEL[r.type as ReportType] ?? r.type}</td>
                <td className={tdCls}>{r.location}</td>
                <td className={`${tdCls} max-w-md`}>
                  <Link href={`/admin/reports/${r.id}`} className="line-clamp-2 text-mandatory underline">
                    {r.content}
                  </Link>
                </td>
                <td className={tdCls}>
                  <span className="flex flex-wrap items-center gap-1">
                    <ReportStatusPill status={r.status} />
                    {overdue && <OverdueMark />}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

async function FeedbackList({ scopeWhere }: { scopeWhere: Prisma.CardFeedbackWhereInput }) {
  const rows = await prisma.cardFeedback.findMany({
    where: scopeWhere,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 300,
    include: { task: { select: { id: true, name: true, process: true } } },
  });
  const names = await userNames(rows.map((r) => r.handledBy));
  if (rows.length === 0) return <p className="card p-6 text-body text-text-sub">작업자가 남긴 카드 의견이 없습니다.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((f) => (
        <li key={f.id} className="card p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-caption text-text-sub">
            <Link href={`/admin/content/${f.task.id}/card`} className="font-bold text-mandatory underline">
              {f.task.name}
            </Link>
            <span>카드 v{f.cardVersion}</span>
            <span>{formatKST(f.createdAt)}</span>
            <span className={`rounded-full px-2 py-0.5 font-bold ${f.status === "REFLECTED" ? "bg-safe text-white" : f.status === "DISMISSED" ? "bg-disabled text-text" : "bg-caution text-text"}`}>
              {FB_LABEL[f.status] ?? f.status}
            </span>
            {f.handledBy && f.handledAt && (
              <span>
                처리: {names.get(f.handledBy) ?? "-"} · {formatKST(f.handledAt)}
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap text-body">{f.content}</p>
          <form action={updateFeedback} className="mt-3 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={f.id} />
            {f.status !== "REFLECTED" && (
              <button name="status" value="REFLECTED" className={smallBtn}>
                카드에 반영함
              </button>
            )}
            {f.status !== "DISMISSED" && (
              <button name="status" value="DISMISSED" className={smallBtn}>
                반영 안 함
              </button>
            )}
            {f.status !== "RECEIVED" && (
              <button name="status" value="RECEIVED" className={smallBtn}>
                다시 접수로
              </button>
            )}
          </form>
        </li>
      ))}
    </ul>
  );
}
