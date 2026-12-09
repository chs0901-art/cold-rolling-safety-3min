import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { formatDateKST } from "@/lib/date";
import { CASE_TYPES } from "@/lib/types";

export const metadata = { title: "사고사례 · 냉연 안전 3분" };

type Search = { process?: string; type?: string };

/** W-07 사고사례 목록 — 공정·사고 유형 필터. 개인 식별 정보는 저장도 표시도 하지 않는다. */
export default async function CasesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireUser();
  const sp = await searchParams;

  const processRows = await prisma.task.findMany({ where: { published: true }, select: { process: true }, distinct: ["process"], orderBy: { process: "asc" } });
  const processes = processRows.map((r) => r.process);
  const process = sp.process && processes.includes(sp.process) ? sp.process : undefined;
  const type = sp.type && (CASE_TYPES as readonly string[]).includes(sp.type) ? sp.type : undefined;

  const cases = await prisma.case.findMany({
    where: { task: { published: true, ...(process ? { process } : {}) }, ...(type ? { type } : {}) },
    orderBy: { occurredAt: "desc" },
    take: 50,
    select: { id: true, occurredAt: true, type: true, what: true, cause: true, action: true, photoUrl: true, task: { select: { name: true, process: true } } },
  });

  const href = (p?: string, t?: string) => {
    const q = new URLSearchParams();
    if (p) q.set("process", p);
    if (t) q.set("type", t);
    const s = q.toString();
    return s ? `/cases?${s}` : "/cases";
  };

  return (
    <main className="flex flex-col gap-5 px-4 pt-6">
      <h1 className="text-title">사고사례</h1>

      <nav aria-label="공정 필터" className="flex flex-col gap-2">
        <p className="text-label text-text-sub">공정</p>
        <ul className="flex flex-wrap gap-2">
          <Chip href={href(undefined, type)} active={!process} label="전체" />
          {processes.map((p) => (
            <Chip key={p} href={href(p, type)} active={process === p} label={p} />
          ))}
        </ul>
      </nav>
      <nav aria-label="사고 유형 필터" className="flex flex-col gap-2">
        <p className="text-label text-text-sub">사고 유형</p>
        <ul className="flex flex-wrap gap-2">
          <Chip href={href(process, undefined)} active={!type} label="전체" />
          {CASE_TYPES.map((t) => (
            <Chip key={t} href={href(process, t)} active={type === t} label={t} />
          ))}
        </ul>
      </nav>

      <p className="text-label tabular-nums" aria-live="polite">
        {cases.length}건
      </p>
      {cases.length === 0 ? (
        <p className="card p-4 text-body text-text-sub">조건에 맞는 사고사례가 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {cases.map((c) => (
            <li key={c.id}>
              <Link href={`/cases/${c.id}`} className="card block overflow-hidden active:bg-bg">
                {c.photoUrl && <img src={c.photoUrl} alt="사고 현장 사진" loading="lazy" decoding="async" width={640} height={240} className="aspect-[8/3] w-full bg-disabled object-cover" />}
                <div className="flex flex-col gap-1 p-4 text-body">
                  <p className="flex flex-wrap items-center gap-2 text-caption font-bold text-text-sub">
                    <span className="rounded-full border-2 border-danger px-2 text-danger-text">
                      <span aria-hidden="true">⚠ </span>
                      {c.type}
                    </span>
                    {formatDateKST(c.occurredAt)} · {c.task.name}
                  </p>
                  <p className="text-label">{c.what}</p>
                  <p>
                    <b>원인</b> {c.cause}
                  </p>
                  <p>
                    <b>대책</b> {c.action}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Chip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "true" : undefined}
        scroll={false}
        className={`flex min-h-touch items-center rounded-full border-2 px-4 text-label ${active ? "border-primary bg-primary text-white" : "border-border bg-surface text-text"}`}
      >
        {active && <span aria-hidden="true">✓ </span>}
        {label}
      </Link>
    </li>
  );
}
