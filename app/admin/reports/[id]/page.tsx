import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { getScope, reportWhere } from "@/lib/scope";
import { formatKST } from "@/lib/date";
import { parseJsonArray, REPORT_TYPE_LABEL, type ReportType } from "@/lib/types";
import { PHOTO_URL_RE } from "@/lib/uploads";
import { isOverdue } from "@/lib/admin/filters";
import { userNames } from "@/lib/admin/names";
import { Notice, OverdueMark, PageTitle, ReportStatusPill } from "@/components/admin/ui";
import { ReportForm } from "./ReportForm";

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("report:handle");
  if (!user) return <Notice tone="error">제보를 처리할 권한이 없습니다.</Notice>;
  const { id } = await params;
  const r = await prisma.report.findFirst({
    where: { id: id.slice(0, 64), ...reportWhere(getScope(user)) },
    include: { user: { select: { name: true, team: true, company: true } } },
  });
  if (!r) {
    return (
      <div className="space-y-4">
        <Notice tone="error">제보를 찾을 수 없거나 볼 권한이 없습니다.</Notice>
        <Link href="/admin/reports" className="text-mandatory underline">
          목록으로
        </Link>
      </div>
    );
  }
  const photos = parseJsonArray<string>(r.photos).filter((p) => PHOTO_URL_RE.test(p));
  const names = await userNames([r.handledBy]);

  return (
    <div className="max-w-3xl">
      <Link href="/admin/reports" className="mb-3 inline-block text-caption text-mandatory underline">
        ← 제보 목록
      </Link>
      <PageTitle sub={`${formatKST(r.createdAt)} 접수`}>{REPORT_TYPE_LABEL[r.type as ReportType] ?? r.type} 제보</PageTitle>

      <section className="card mb-6 space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <ReportStatusPill status={r.status} />
          {isOverdue(r.createdAt, r.status) && <OverdueMark />}
        </div>
        <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 text-body">
          <dt className="text-text-sub">위치</dt>
          <dd>{r.location}</dd>
          <dt className="text-text-sub">제보자</dt>
          <dd>{r.user ? [r.user.name, r.user.team, r.user.company].filter(Boolean).join(" · ") : "익명"}</dd>
          {r.handledBy && r.handledAt && (
            <>
              <dt className="text-text-sub">최근 처리</dt>
              <dd>
                {names.get(r.handledBy) ?? "-"} · {formatKST(r.handledAt)}
              </dd>
            </>
          )}
        </dl>
        <p className="whitespace-pre-wrap rounded-md bg-bg p-4 text-body">{r.content}</p>
        {photos.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((src) => (
              <li key={src}>
                <a href={src} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="제보 사진" className="aspect-square w-full rounded-md border border-border-soft object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-heading">조치 기록</h2>
        <ReportForm id={r.id} status={r.status} actionNote={r.actionNote ?? ""} />
      </section>
    </div>
  );
}
