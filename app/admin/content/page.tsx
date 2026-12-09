import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { can } from "@/lib/auth";
import { getScope, taskWhere } from "@/lib/scope";
import { CARD_STATUS_LABEL, type CardStatus } from "@/lib/types";
import { formatDateKST } from "@/lib/date";
import { sp } from "@/lib/admin/filters";
import { getFilterOptions } from "@/lib/admin/dashboard";
import { RiskBadge } from "@/components/badges";
import { Notice, PageTitle, smallPrimaryBtn, tableCls, tdCls, thCls } from "@/components/admin/ui";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** A-03 콘텐츠 관리 — 작업 목록 (QR 라벨 고르기) */
export default async function ContentPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePermission("content:view");
  if (!user) return <Notice tone="error">콘텐츠 관리 화면을 볼 권한이 없습니다.</Notice>;
  const q = await searchParams;
  const scope = getScope(user, { process: sp(q.process) });
  const canEdit = can(user.role, "content:edit");
  const canPrint = can(user.role, "qr:print");

  const [tasks, opts] = await Promise.all([
    prisma.task.findMany({
      where: taskWhere(scope),
      orderBy: [{ process: "asc" }, { name: "asc" }],
      include: {
        cards: { where: { status: { not: "ARCHIVED" } }, select: { version: true, status: true, revisedAt: true }, orderBy: { version: "desc" } },
        _count: { select: { quizzes: true, cases: true } },
      },
    }),
    getFilterOptions(),
  ]);

  return (
    <div>
      <PageTitle
        sub={scope.all ? "작업·안전카드·확인 문제·사고 사례를 관리합니다." : `${scope.process} 공정 작업만 보입니다. 카드 검수 의견을 남길 수 있습니다.`}
        actions={
          canEdit && (
            <Link href="/admin/content/new" className="btn-primary inline-flex w-auto items-center">
              + 작업 추가
            </Link>
          )
        }
      >
        콘텐츠 관리
      </PageTitle>

      {scope.all && (
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <label className="min-w-48">
            <span className="field-label">공정</span>
            <select name="process" defaultValue={scope.process ?? ""} className="field">
              <option value="">전체</option>
              {opts.processes.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <button className="btn-secondary w-auto">보기</button>
        </form>
      )}

      <form method="get" action="/admin/qr" target="_blank">
        <div className="card overflow-x-auto p-2">
          <table className={tableCls}>
            <thead>
              <tr>
                {canPrint && (
                  <th className={thCls}>
                    <span className="sr-only">QR 출력 선택</span>
                  </th>
                )}
                <th className={thCls}>작업</th>
                <th className={thCls}>위험도</th>
                <th className={thCls}>게시 카드</th>
                <th className={thCls}>작성 중</th>
                <th className={`${thCls} text-right`}>문제</th>
                <th className={`${thCls} text-right`}>사례</th>
                <th className={thCls}>상태</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 && (
                <tr>
                  <td colSpan={8} className={`${tdCls} text-text-sub`}>
                    작업이 없습니다.
                  </td>
                </tr>
              )}
              {tasks.map((t) => {
                const pub = t.cards.find((c) => c.status === "APPROVED");
                const work = t.cards.find((c) => c.status === "DRAFT" || c.status === "REVIEW");
                return (
                  <tr key={t.id} data-testid="content-task-row" data-task-name={t.name}>
                    {canPrint && (
                      <td className={tdCls}>
                        <input type="checkbox" name="id" value={t.id} aria-label={`${t.name} QR 출력`} className="h-6 w-6" />
                      </td>
                    )}
                    <td className={tdCls}>
                      <Link href={canEdit ? `/admin/content/${t.id}` : `/admin/content/${t.id}/card`} className="font-semibold text-mandatory underline">
                        {t.name}
                      </Link>
                      <span className="block text-caption text-text-sub">
                        {t.process} · {t.equipment}
                      </span>
                    </td>
                    <td className={tdCls}>
                      <RiskBadge level={t.riskLevel} />
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {pub ? (
                        <>
                          v{pub.version}
                          <span className="block text-caption text-text-sub">{formatDateKST(pub.revisedAt)}</span>
                        </>
                      ) : (
                        <span className="text-danger-text">없음</span>
                      )}
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {work ? (
                        <span className={`rounded-full px-2 py-0.5 text-caption font-bold ${work.status === "REVIEW" ? "bg-caution text-text" : "bg-disabled text-text"}`}>
                          v{work.version} {CARD_STATUS_LABEL[work.status as CardStatus]}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className={`${tdCls} text-right tabular-nums ${t._count.quizzes < 2 ? "font-bold text-danger-text" : ""}`}>{t._count.quizzes}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{t._count.cases}</td>
                    <td className={tdCls}>{t.published ? "사용 중" : <span className="text-text-sub">숨김</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {canPrint && tasks.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" className={smallPrimaryBtn}>
              고른 작업 QR 라벨 출력
            </button>
            <span className="text-caption text-text-sub">새 창에서 A6 크기로 인쇄합니다. 아무것도 안 고르면 사용 중인 작업 전체를 출력합니다.</span>
          </div>
        )}
      </form>
    </div>
  );
}
