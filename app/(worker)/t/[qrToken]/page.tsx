import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { getTaskByToken, findTodayCheck } from "@/lib/tasks";
import { formatDateKST, formatTimeKST } from "@/lib/date";
import { RiskBadge } from "@/components/badges";
import InvalidQr from "@/components/InvalidQr";
import CardChecks from "./CardChecks";
import StepSlider from "./StepSlider";
import FeedbackForm from "./FeedbackForm";
import SaveForOffline from "./SaveForOffline";

type Props = { params: Promise<{ qrToken: string }>; searchParams: Promise<{ retry?: string }> };

export async function generateMetadata({ params }: Props) {
  const { qrToken } = await params;
  const data = await getTaskByToken(qrToken);
  return { title: data ? `${data.task.name} · 안전카드` : "등록되지 않은 QR" };
}

/** W-03 안전카드 — 표시 순서: ①핵심 위험 ②보호구 ③작업 전 조치 ④작업 순서 ⑤금지 행동 ⑥사고사례 */
export default async function CardPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const { qrToken } = await params;
  const { retry } = await searchParams;
  const data = await getTaskByToken(qrToken);
  if (!data) return <InvalidQr />;
  const { task, card } = data;

  const [today, cases] = await Promise.all([
    findTodayCheck(user.id, task.id, card.version),
    prisma.case.findMany({
      where: { taskId: task.id },
      orderBy: { occurredAt: "desc" },
      take: 3,
      select: { id: true, occurredAt: true, type: true, what: true, cause: true, action: true, photoUrl: true },
    }),
  ]);

  const quizHref = `/t/${qrToken}/quiz${retry === "1" ? "?retry=1" : ""}`;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-7 px-4 pb-44 pt-3">
      <SaveForOffline token={qrToken} />
      <header className="flex flex-col gap-2">
        <Link href="/" className="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">
          ← 작업 목록
        </Link>
        {today && (
          <p role="status" className="flex items-center gap-2 rounded-md bg-safe px-4 py-3 text-label text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12l5 5L20 7" />
            </svg>
            오늘 확인 완료 ({formatTimeKST(today.checkedAt)})
          </p>
        )}
        {retry === "1" && (
          <p role="status" className="rounded-md border-2 border-caution bg-caution-bg p-3 text-body font-semibold text-caution-text">
            카드를 다시 읽고 확인 문제에 다시 도전하세요.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={task.riskLevel} />
          {card.isNew && (
            <span className="rounded-full bg-mandatory px-2 py-0.5 text-[1.125rem] font-extrabold text-white">NEW 개정</span>
          )}
        </div>
        <h1 className="text-title">{task.name}</h1>
        <p className="text-body text-text-sub">
          {task.process} 공정 · {task.equipment}
        </p>
        <p className="text-caption text-text-sub tabular-nums">
          카드 {card.version}판 · {formatDateKST(card.revisedAt)} 개정
        </p>
      </header>

      <CardChecks risks={card.keyRisks} quizHref={quizHref}>
        {/* ② 필수 보호구 */}
        <section aria-labelledby="ppe-h" className="flex flex-col gap-3">
          <h2 id="ppe-h" className="text-heading text-mandatory-text">
            필수 보호구
          </h2>
          <ul className="grid grid-cols-1 gap-2">
            {card.ppe.map((p) => (
              <li key={p} className="flex min-h-touch items-center gap-3 rounded-md border-2 border-mandatory bg-mandatory-bg px-3 py-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mandatory text-white" aria-hidden="true">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
                    <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
                    <path d="M8.5 12l2.5 2.5 4.5-5" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="text-label text-mandatory-text">{p}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* ③ 작업 전 조치 */}
        <section aria-labelledby="pre-h" className="flex flex-col gap-3">
          <h2 id="pre-h" className="text-heading">
            작업 전 조치
          </h2>
          <ol className="card divide-y divide-border-soft">
            {card.preActions.map((a, i) => (
              <li key={a} className="flex min-h-touch items-center gap-3 px-4 py-2 text-body font-semibold">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[1.125rem] font-bold text-white tabular-nums">
                  {i + 1}
                </span>
                {a}
              </li>
            ))}
          </ol>
        </section>

        {/* ④ 작업 순서 */}
        <section aria-labelledby="steps-h" className="flex flex-col gap-3">
          <h2 id="steps-h" className="text-heading">
            작업 순서
          </h2>
          <StepSlider steps={card.steps} />
        </section>

        {/* ⑤ 금지 행동 */}
        <section aria-labelledby="no-h" className="flex flex-col gap-3">
          <h2 id="no-h" className="text-heading text-danger-text">
            금지 행동
          </h2>
          <ul className="flex flex-col gap-2">
            {card.prohibited.map((p) => (
              <li key={p} className="flex min-h-touch items-center gap-3 rounded-md border-2 border-danger bg-surface px-3 py-2">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-8 w-8 shrink-0 text-danger" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M5.6 5.6l12.8 12.8" />
                </svg>
                <span className="text-label">
                  <span className="sr-only">금지: </span>
                  {p}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ⑥ 이 작업의 사고사례 */}
        <section aria-labelledby="case-h" className="flex flex-col gap-3">
          <h2 id="case-h" className="text-heading">
            이 작업의 사고사례
          </h2>
          {cases.length === 0 ? (
            <p className="card p-4 text-body text-text-sub">등록된 사고사례가 없습니다.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {cases.map((c) => (
                <li key={c.id}>
                  <Link href={`/cases/${c.id}`} className="card block overflow-hidden active:bg-bg">
                    {c.photoUrl && (
                      <img src={c.photoUrl} alt="사고 현장 사진" loading="lazy" decoding="async" width={640} height={400} className="aspect-[8/3] w-full bg-disabled object-cover" />
                    )}
                    <div className="flex flex-col gap-1 p-4 text-body">
                      <p className="text-caption font-bold text-text-sub">
                        {formatDateKST(c.occurredAt)} · {c.type}
                      </p>
                      <p>
                        <b>경위</b> {c.what}
                      </p>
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
        </section>

        <FeedbackForm token={qrToken} />
      </CardChecks>
    </main>
  );
}
