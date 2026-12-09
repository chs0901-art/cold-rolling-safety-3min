import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { canAccessAdmin } from "@/lib/auth";
import { startOfTodayKST, formatKST } from "@/lib/date";
import { DoneBadge, RiskBadge } from "@/components/badges";
import { getPublishedVersions } from "@/lib/tasks";

export const metadata = { title: "홈 · 냉연 안전 3분" };

type Search = { q?: string; denied?: string };

export default async function HomePage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const { q: rawQ, denied } = await searchParams;
  const q = (rawQ ?? "").trim().slice(0, 50);

  const [tasks, logs] = await Promise.all([
    prisma.task.findMany({
      where: { published: true, ...(q ? { name: { contains: q } } : {}) },
      select: { id: true, name: true, process: true, equipment: true, riskLevel: true, qrToken: true },
      orderBy: [{ process: "asc" }, { name: "asc" }],
    }),
    prisma.checkLog.findMany({
      where: { userId: user.id, task: { published: true } },
      orderBy: { checkedAt: "desc" },
      take: 30,
      select: {
        taskId: true,
        checkedAt: true,
        cardVersion: true,
        task: { select: { id: true, name: true, equipment: true, riskLevel: true, qrToken: true } },
      },
    }),
  ]);

  // "오늘 완료"는 현재 게시된 카드 버전으로 오늘 서명했을 때만 (카드가 개정되면 다시 서명)
  const todayStart = startOfTodayKST();
  const versions = await getPublishedVersions([...new Set([...tasks.map((t) => t.id), ...logs.map((l) => l.taskId)])]);
  const doneToday = new Set(
    logs.filter((l) => l.checkedAt >= todayStart && l.cardVersion === versions.get(l.taskId)).map((l) => l.taskId),
  );

  // 최근 확인한 작업 3개 (같은 작업은 한 번만)
  const seen = new Set<string>();
  const recent = logs.filter((l) => (seen.has(l.taskId) ? false : (seen.add(l.taskId), true))).slice(0, 3);

  // 공정별 묶기
  const byProcess = new Map<string, typeof tasks>();
  for (const t of tasks) byProcess.set(t.process, [...(byProcess.get(t.process) ?? []), t]);

  return (
    <main className="flex flex-col gap-6 px-4 pt-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-label text-text-sub">
            {user.company ? `${user.company} · ` : ""}
            {user.dept}
            {user.team ? ` ${user.team}` : ""}
          </p>
          <h1 className="text-title">{user.name}님, 안전 작업하세요</h1>
        </div>
        {canAccessAdmin(user.role) && (
          <Link href="/admin" className="flex min-h-touch shrink-0 items-center rounded-md border-2 border-primary px-3 text-label text-primary">
            관리자
          </Link>
        )}
      </header>

      {denied === "admin" && (
        <p role="alert" className="flex gap-2 rounded-md border-2 border-danger bg-danger-bg p-4 text-body font-semibold text-danger-text">
          <span aria-hidden="true">⚠</span>관리자 화면은 관리감독자·안전관리자만 열 수 있습니다.
        </p>
      )}

      {/* QR 스캔 */}
      <div>
        <Link
          href="/scan"
          aria-describedby="qr-note"
          className="flex min-h-[96px] w-full items-center justify-center gap-4 rounded-lg bg-primary text-white active:bg-primary-pressed"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
            <path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3" />
          </svg>
          <span className="text-[1.75rem] font-extrabold">QR 스캔</span>
        </Link>
        <p id="qr-note" className="mt-2 text-caption text-text-sub">
          작업 장소의 QR을 찍으면 안전카드가 열립니다. 휴대폰 기본 카메라로 찍어도 됩니다.
        </p>
      </div>

      {/* 검색 — 자바스크립트 없이도 동작하는 GET 폼 */}
      <form role="search" action="/" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          작업명 검색
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="작업명 검색 (예: 롤)" className="field flex-1" />
        <button type="submit" className="min-h-touch shrink-0 rounded-md bg-primary px-5 text-label text-white">
          검색
        </button>
      </form>

      {!q && recent.length > 0 && (
        <section aria-labelledby="recent-h" className="flex flex-col gap-3">
          <h2 id="recent-h" className="text-heading">
            최근 확인한 작업
          </h2>
          <ul className="flex flex-col gap-2">
            {recent.map((l) => (
              <li key={l.taskId}>
                <TaskRow
                  token={l.task.qrToken}
                  name={l.task.name}
                  sub={`${formatKST(l.checkedAt)} 확인`}
                  risk={l.task.riskLevel}
                  done={doneToday.has(l.taskId)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="all-h" className="flex flex-col gap-3">
        <h2 id="all-h" className="text-heading">
          {q ? `"${q}" 검색 결과 ${tasks.length}건` : "공정별 작업"}
        </h2>
        {q && (
          <Link href="/" className="text-label text-mandatory underline underline-offset-4">
            검색 지우기
          </Link>
        )}
        {tasks.length === 0 && <p className="card p-4 text-body text-text-sub">찾는 작업이 없습니다. 다른 낱말로 찾아보세요.</p>}
        {[...byProcess.entries()].map(([process, list]) => (
          <div key={process} className="flex flex-col gap-2">
            <h3 className="text-label text-text-sub">
              {process} 공정 · {list.length}개
            </h3>
            <ul className="flex flex-col gap-2">
              {list.map((t) => (
                <li key={t.id}>
                  <TaskRow token={t.qrToken} name={t.name} sub={t.equipment} risk={t.riskLevel} done={doneToday.has(t.id)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}

function TaskRow({ token, name, sub, risk, done }: { token: string; name: string; sub: string; risk: string; done: boolean }) {
  return (
    <Link
      href={`/t/${token}`}
      className={`card flex min-h-[72px] items-center gap-3 px-4 py-3 active:bg-bg ${done ? "border-2 border-safe" : ""}`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-label">{name}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-caption text-text-sub">
          <RiskBadge level={risk} />
          <span>{sub}</span>
        </p>
      </div>
      {done ? (
        <DoneBadge />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-text-sub" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M9 6l6 6-6 6" />
        </svg>
      )}
    </Link>
  );
}
