import Link from "next/link";
import { requirePermission } from "@/lib/current-user";
import { can } from "@/lib/auth";
import { getScope } from "@/lib/scope";
import { RiskBadge } from "@/components/badges";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { Notice, PageTitle, tableCls, tdCls, thCls } from "@/components/admin/ui";
import { CARD_IMPROVE_RATE, getDashboard, getFilterOptions } from "@/lib/admin/dashboard";
import { dayRangeKST, sp } from "@/lib/admin/filters";
import { formatLongDateKST } from "@/lib/date";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** A-01 현황판 — 확인 현황만 보여 준다. 개인 순위·점수는 만들지 않는다. */
export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePermission("dashboard:view");
  if (!user) return <Notice tone="error">현황판을 볼 권한이 없습니다.</Notice>;

  const q = await searchParams;
  const day = dayRangeKST(sp(q.date, 10));
  const scope = getScope(user, { process: sp(q.process), team: sp(q.team) });
  const [data, opts] = await Promise.all([getDashboard(scope, day.start, day.end), getFilterOptions()]);
  const canExport = can(user.role, "export:download");
  const exportQs = new URLSearchParams({ date: day.ymd, ...(scope.process ? { process: scope.process } : {}), ...(scope.team ? { team: scope.team } : {}) }).toString();

  return (
    <div>
      <PageTitle
        sub={
          <>
            {formatLongDateKST(day.start)}
            {!scope.all && ` · ${scope.process}${scope.team ? ` ${scope.team}` : ""} 범위만 표시`}
          </>
        }
        actions={
          canExport && (
            <>
              <a href={`/admin/export/checks?${exportQs}`} className="btn-secondary inline-flex w-auto items-center">
                확인 기록 CSV
              </a>
              <a href={`/admin/export/reports?${exportQs}`} className="btn-secondary inline-flex w-auto items-center">
                제보 CSV
              </a>
            </>
          )
        }
      >
        현황판
      </PageTitle>

      <form method="get" className="card mb-6 flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-40">
          <span className="field-label">날짜</span>
          <input type="date" name="date" defaultValue={day.ymd} className="field" />
        </label>
        {scope.all ? (
          <>
            <label className="min-w-40">
              <span className="field-label">공정</span>
              <select name="process" defaultValue={scope.process ?? ""} className="field">
                <option value="">전체</option>
                {opts.processes.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="min-w-32">
              <span className="field-label">조</span>
              <select name="team" defaultValue={scope.team ?? ""} className="field">
                <option value="">전체</option>
                {opts.teams.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </>
        ) : null}
        <button type="submit" className="btn-primary w-auto">
          보기
        </button>
        <div className="ml-auto">
          <AutoRefresh seconds={30} />
        </div>
      </form>

      <section aria-label="요약" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="확인 인원" testId="sum-people" value={data.people} unit="명" sub={`작업자 ${data.targetPeople}명 중 ${data.checkedTargets}명 확인`} />
        <Stat label="확인 건수" testId="sum-checks" value={data.checks} unit="건" />
        <Stat label="첫 시도 정답률" testId="sum-rate" value={data.rate} unit="%" warn={data.rate !== null && data.rate < 80} />
        <Stat label="미처리 제보" testId="sum-open-reports" value={data.openReports} unit="건" href={can(user.role, "report:handle") ? "/admin/reports" : undefined} />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="card p-4 xl:col-span-1" aria-labelledby="unchecked-h">
          <h2 id="unchecked-h" className="mb-1 text-heading">
            아직 확인하지 않은 사람 <span className="text-text-sub">({data.unchecked.length}명)</span>
          </h2>
          <p className="mb-3 text-caption text-text-sub">작업 전 확인을 챙겨 주세요. 비교·평가용이 아닙니다.</p>
          {data.unchecked.length === 0 ? (
            <p className="text-body text-safe-text">모두 확인했습니다.</p>
          ) : (
            <ul data-testid="unchecked-list" className="flex flex-wrap gap-2">
              {data.unchecked.map((p) => (
                <li key={p.id} data-testid="unchecked-person" className="rounded-full border border-border-soft bg-bg px-3 py-1 text-body">
                  {p.name}
                  {(p.team || p.company) && <span className="ml-1 text-caption text-text-sub">{[p.team, p.company].filter(Boolean).join(" · ")}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-x-auto p-4 xl:col-span-2" aria-labelledby="tasks-h">
          <h2 id="tasks-h" className="mb-1 text-heading">
            작업별 확인 현황
          </h2>
          <p className="mb-3 text-caption text-text-sub">
            첫 시도 정답률이 {CARD_IMPROVE_RATE}% 미만이면 카드 내용이 어렵거나 헷갈릴 수 있습니다.
          </p>
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={thCls}>작업</th>
                <th className={thCls}>위험도</th>
                <th className={`${thCls} text-right`}>확인 건수</th>
                <th className={`${thCls} text-right`}>첫 시도 정답률</th>
                <th className={thCls}>비고</th>
              </tr>
            </thead>
            <tbody>
              {data.taskRows.length === 0 && (
                <tr>
                  <td colSpan={5} className={`${tdCls} text-text-sub`}>
                    게시된 작업이 없습니다.
                  </td>
                </tr>
              )}
              {data.taskRows.map((t) => (
                <tr key={t.id} data-testid="task-row" data-task-name={t.name}>
                  <td className={tdCls}>
                    <span className="font-semibold">{t.name}</span>
                    <span className="block text-caption text-text-sub">{t.equipment}</span>
                  </td>
                  <td className={tdCls}>
                    <RiskBadge level={t.riskLevel} />
                  </td>
                  <td className={`${tdCls} text-right tabular-nums`}>
                    <span data-testid="task-count">{t.count}</span>
                  </td>
                  <td className={`${tdCls} text-right tabular-nums`}>
                    <span data-testid="task-rate">{t.rate === null ? "-" : `${t.rate}%`}</span>
                  </td>
                  <td className={tdCls}>
                    {t.needsImprove && (
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-caution bg-caution-bg px-2 py-0.5 text-caption font-bold text-caution-text">
                        <span aria-hidden="true">⚠</span>카드 개선 필요
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  unit,
  testId,
  href,
  sub,
  warn = false,
}: {
  label: string;
  value: number | null;
  unit: string;
  testId: string;
  href?: string;
  sub?: string;
  warn?: boolean;
}) {
  const body = (
    <>
      <p className="text-caption text-text-sub">{label}</p>
      <p className={`mt-1 text-display ${warn ? "text-danger-text" : ""}`}>
        {warn && <span aria-hidden="true">⚠ </span>}
        <span data-testid={testId}>{value === null ? "-" : value}</span>
        {value !== null && <span className="ml-1 text-heading text-text-sub">{unit}</span>}
      </p>
      {sub && <p className="mt-1 text-caption text-text-sub">{sub}</p>}
      {warn && <p className="mt-1 text-caption font-bold text-danger-text">80% 미만 — 카드 개선 필요</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 hover:border-primary">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}
