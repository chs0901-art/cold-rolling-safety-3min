import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { formatDateKST } from "@/lib/date";

export const metadata = { title: "사고사례 · 냉연 안전 3분" };

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const c = await prisma.case.findFirst({
    where: { id, task: { published: true } },
    select: {
      occurredAt: true,
      type: true,
      what: true,
      cause: true,
      action: true,
      photoUrl: true,
      task: { select: { name: true, process: true, equipment: true, qrToken: true } },
    },
  });
  if (!c) notFound();

  return (
    <main className="flex flex-col gap-5 px-4 pt-3">
      <Link href="/cases" className="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">
        ← 사고사례 목록
      </Link>
      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap items-center gap-2 text-caption font-bold text-text-sub">
          <span className="rounded-full border-2 border-danger px-2 text-danger-text">
            <span aria-hidden="true">⚠ </span>
            {c.type}
          </span>
          {formatDateKST(c.occurredAt)}
        </p>
        <h1 className="text-title">{c.task.name} 중 사고</h1>
        <p className="text-body text-text-sub">
          {c.task.process} 공정 · {c.task.equipment}
        </p>
      </div>
      {c.photoUrl && <img src={c.photoUrl} alt="사고 현장 사진" width={640} height={400} className="aspect-[8/5] w-full rounded-md bg-disabled object-cover" />}
      <dl className="card flex flex-col divide-y divide-border-soft">
        {(
          [
            ["경위", c.what],
            ["원인", c.cause],
            ["대책", c.action],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1 p-4">
            <dt className="text-label text-text-sub">{k}</dt>
            <dd className="text-body">{v}</dd>
          </div>
        ))}
      </dl>
      <Link href={`/t/${c.task.qrToken}`} className="btn-primary flex items-center justify-center">
        관련 작업 안전카드 보기
      </Link>
    </main>
  );
}
