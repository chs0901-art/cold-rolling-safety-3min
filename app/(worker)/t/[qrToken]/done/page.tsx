import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { formatLongDateKST, formatTimeKST } from "@/lib/date";

export const metadata = { title: "서명 완료 · 냉연 안전 3분" };

type Props = { params: Promise<{ qrToken: string }>; searchParams: Promise<{ id?: string; dup?: string }> };

/** W-05 서명 완료 — 관리감독자가 화면만 보고도 확인할 수 있게 크게 */
export default async function DonePage({ params, searchParams }: Props) {
  const user = await requireUser();
  const { qrToken } = await params;
  const { id, dup } = await searchParams;
  if (!id) notFound();

  // 본인 기록만 보여준다
  const log = await prisma.checkLog.findFirst({
    where: { id, userId: user.id, task: { qrToken } },
    select: { checkedAt: true, cardVersion: true, task: { select: { name: true, process: true, equipment: true } } },
  });
  if (!log) notFound();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center gap-5 px-4 pb-10 pt-8 text-center">
      <div className="flex h-36 w-36 items-center justify-center rounded-full bg-safe" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-24 w-24 text-white" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </div>
      <h1 className="text-display text-safe-text">안전 확인 완료</h1>

      <dl className="w-full rounded-lg border-2 border-safe bg-surface p-5">
        <dt className="sr-only">작업</dt>
        <dd className="text-[1.75rem] font-extrabold leading-9">{log.task.name}</dd>
        <dd className="mt-1 text-body text-text-sub">
          {log.task.process} · {log.task.equipment} · 카드 {log.cardVersion}판
        </dd>
        <dt className="sr-only">확인 일시</dt>
        <dd className="mt-4 text-heading">{formatLongDateKST(log.checkedAt)}</dd>
        <dd className="text-[2.5rem] font-extrabold leading-tight tabular-nums">{formatTimeKST(log.checkedAt)}</dd>
        <dt className="sr-only">확인자</dt>
        <dd className="mt-3 border-t border-border-soft pt-3 text-[2rem] font-extrabold">{user.name}</dd>
        {user.company && <dd className="text-body text-text-sub">{user.company}</dd>}
      </dl>

      {dup === "1" && (
        <p role="status" className="w-full rounded-md border-2 border-mandatory bg-mandatory-bg p-3 text-body font-semibold text-mandatory-text">
          오늘 이미 이 카드로 확인한 기록이 있어 기록을 새로 남기지 않았습니다. 위 시각은 처음 확인한 시각입니다.
        </p>
      )}

      <p className="text-body text-text-sub">이 화면을 관리감독자에게 보여 주세요.</p>
      <Link href="/" className="btn-primary flex items-center justify-center">
        홈으로
      </Link>
    </main>
  );
}
