"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RiskBadge } from "@/components/badges";
import StepSlider from "../t/[qrToken]/StepSlider";
import ReportClient, { REPORT_CTX_KEY } from "../(tabs)/report/ReportClient";
import {
  enqueue,
  getCard,
  getLastUser,
  listCards,
  listQueue,
  newClientId,
  QUEUE_EVENT,
  removeQueue,
  type OfflineCard,
  type QueueItem,
} from "@/lib/offline/store";
import { flushQueue } from "@/lib/offline/sync";

type View = { kind: "home" } | { kind: "card"; token: string } | { kind: "report" };

function readView(): View {
  const p = new URLSearchParams(window.location.search);
  const t = p.get("t");
  if (t && /^[A-Za-z0-9_-]{16,64}$/.test(t)) return { kind: "card", token: t };
  if (p.get("view") === "report") return { kind: "report" };
  return { kind: "home" };
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("ko-KR");

export default function OfflineClient() {
  const [view, setView] = useState<View | null>(null);
  useEffect(() => setView(readView()), []);

  if (!view) return <main className="px-4 pt-6 text-body">불러오는 중…</main>;
  if (view.kind === "card") return <OfflineCardView token={view.token} />;
  if (view.kind === "report") return <OfflineReport />;
  return <OfflineHome />;
}

// ───────── 첫 화면: 저장된 카드 + 보낼 기록 ─────────
function OfflineHome() {
  const [cards, setCards] = useState<OfflineCard[] | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);

  const load = useCallback(async () => {
    try {
      setCards(await listCards());
      setQueue(await listQueue());
    } catch {
      setCards([]);
    }
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(QUEUE_EVENT, load);
    return () => window.removeEventListener(QUEUE_EVENT, load);
  }, [load]);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-10 pt-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-title">휴대폰에 저장된 안전카드</h1>
        <p className="text-body text-text-sub">최근에 연 카드 20개까지는 전파가 없어도 열고 확인할 수 있습니다.</p>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <a href="/" className="btn-secondary flex items-center justify-center">
          다시 연결 시도
        </a>
        <a href="/offline?view=report" className="btn-secondary flex items-center justify-center">
          위험 제보
        </a>
      </div>

      {queue.length > 0 && (
        <section aria-labelledby="q-h" className="flex flex-col gap-3">
          <h2 id="q-h" className="text-heading">
            보낼 기록 {queue.length}건
          </h2>
          <ul className="flex flex-col gap-2">
            {queue.map((q) => (
              <li key={q.clientId} className={`card flex flex-col gap-1 p-4 ${q.status === "failed" ? "border-2 border-danger" : ""}`}>
                <p className="text-label">
                  {q.kind === "check" ? "서명" : "제보"} · {q.label}
                </p>
                <p className="text-caption text-text-sub">{fmtTime(q.createdAt)} 저장</p>
                {q.status === "failed" ? (
                  <>
                    <p className="text-body font-semibold text-danger-text">
                      <span aria-hidden="true">⚠ </span>
                      {q.error ?? "보내지 못했습니다."}
                    </p>
                    <button type="button" onClick={() => removeQueue(q.clientId)} className="btn-secondary mt-1">
                      이 기록 지우기
                    </button>
                  </>
                ) : (
                  <p className="text-body text-text-sub">연결되면 자동으로 보냅니다</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="c-h" className="flex flex-col gap-3">
        <h2 id="c-h" className="text-heading">
          안전카드
        </h2>
        {cards === null ? (
          <p className="text-body text-text-sub">불러오는 중…</p>
        ) : cards.length === 0 ? (
          <p className="card p-4 text-body text-text-sub">저장된 카드가 없습니다. 전파가 있을 때 카드를 한 번 열면 저장됩니다.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cards.map((c) => (
              <li key={c.token}>
                <a href={`/offline?t=${c.token}`} className="card flex min-h-touch flex-col gap-1 p-4 active:bg-bg">
                  <span className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={c.task.riskLevel} />
                    <span className="text-label">{c.task.name}</span>
                  </span>
                  <span className="text-caption text-text-sub">
                    {c.task.process} · {c.task.equipment} · 카드 {c.card.version}판
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

// ───────── 오프라인 제보 ─────────
function OfflineReport() {
  const [ctx, setCtx] = useState<{ userId: string; places: Record<string, string[]> } | null | undefined>(undefined);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REPORT_CTX_KEY) ?? "null");
      const me = getLastUser();
      setCtx(saved && me && saved.userId === me.id ? saved : null);
    } catch {
      setCtx(null);
    }
  }, []);
  if (ctx === undefined) return null;
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-10 pt-6">
      <a href="/offline" className="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">
        ← 저장된 카드
      </a>
      <h1 className="text-title">위험 제보 (오프라인)</h1>
      {ctx ? (
        <ReportClient places={ctx.places} userId={ctx.userId} initialTab="new" offlineOnly />
      ) : (
        <p className="card p-4 text-body">전파가 있을 때 &lsquo;위험 제보&rsquo; 화면을 한 번 열어 두어야 오프라인으로 제보할 수 있습니다.</p>
      )}
    </main>
  );
}

// ───────── 오프라인 안전카드 → 확인 문제 → 서명 ─────────
type Phase = "card" | "quiz" | "wrong" | "correct" | "done";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function OfflineCardView({ token }: { token: string }) {
  const [data, setData] = useState<OfflineCard | null | undefined>(undefined);
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);
  const [phase, setPhase] = useState<Phase>("card");
  const [answers, setAnswers] = useState<{ quizId: string; picked: number }[]>([]);
  const [quizId, setQuizId] = useState<string | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    getCard(token)
      .then((c) => setData(c ?? null))
      .catch(() => setData(null));
    setMe(getLastUser());
  }, [token]);

  const quiz = data?.quizzes.find((q) => q.id === quizId) ?? null;
  const options = useMemo(() => (quiz ? shuffle(quiz.options.map((text, idx) => ({ idx, text }))) : []), [quiz]);

  if (data === undefined) return <main className="px-4 pt-6 text-body">불러오는 중…</main>;
  if (data === null) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-6">
        <h1 className="text-title">이 카드는 휴대폰에 저장되어 있지 않습니다</h1>
        <p className="text-body">전파가 있는 곳에서 QR을 다시 찍어 주세요. 한 번 연 카드는 저장되어 다음부터 전파 없이도 열립니다.</p>
        <a href="/offline" className="btn-primary flex items-center justify-center">
          저장된 카드 보기
        </a>
      </main>
    );
  }

  const { task, card } = data;
  const allChecked = checked.every(Boolean);

  const startQuiz = () => {
    const tried = answers.map((a) => a.quizId);
    const fresh = data.quizzes.filter((q) => !tried.includes(q.id));
    const last = tried[tried.length - 1];
    const pool = fresh.length ? fresh : data.quizzes.length > 1 ? data.quizzes.filter((q) => q.id !== last) : data.quizzes;
    setQuizId(pool[Math.floor(Math.random() * pool.length)]?.id ?? null);
    setChoice(null);
    setPhase("quiz");
    window.scrollTo(0, 0);
  };

  const grade = () => {
    if (!quiz || choice === null) return;
    setAnswers((a) => [...a, { quizId: quiz.id, picked: choice }]);
    setPhase(choice === quiz.answerIndex ? "correct" : "wrong");
  };

  const sign = async () => {
    if (!me) return;
    const now = new Date().toISOString(); // 실제 서명 시각 (전송이 늦어도 이 시각으로 저장)
    await enqueue({
      kind: "check",
      clientId: newClientId(),
      userId: me.id,
      createdAt: now,
      status: "pending",
      label: task.name,
      payload: { token, cardVersion: card.version, answers },
    });
    setSavedAt(now);
    setPhase("done");
    flushQueue().catch(() => undefined);
  };

  const backToCard = () => {
    setChecked([false, false, false]);
    setPhase("card");
    window.scrollTo(0, 0);
  };

  if (phase === "done") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 pt-8">
        <div role="status" className="flex flex-col items-center gap-3 rounded-md border-2 border-safe bg-safe-bg p-6 text-center text-safe-text">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5L20 7" />
          </svg>
          <p className="text-title">확인 서명을 저장했습니다</p>
          <p className="text-body">
            {task.name} · {savedAt && fmtTime(savedAt)}
          </p>
        </div>
        <p className="rounded-md border-2 border-caution bg-caution-bg p-4 text-body font-semibold text-caution-text">
          전파가 없어 휴대폰에 저장해 두었습니다. 연결되면 자동으로 보내고, 서명 시각은 지금 시각으로 남습니다.
        </p>
        <a href="/offline" className="btn-primary flex items-center justify-center">
          저장된 카드 목록
        </a>
      </main>
    );
  }

  if (phase !== "card") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 pb-10 pt-6">
        <p className="text-caption font-bold text-text-sub">{task.name} · 확인 문제 (오프라인)</p>
        {!quiz ? (
          <p className="card p-4 text-body">이 작업에 저장된 확인 문제가 없습니다. 전파가 있을 때 다시 해 주세요.</p>
        ) : (
          <>
            <p className="text-[1.375rem] font-bold leading-8">{quiz.question}</p>
            <div role="radiogroup" aria-label="보기" className="flex flex-col gap-3">
              {options.map((o, i) => (
                <button
                  key={o.idx}
                  type="button"
                  role="radio"
                  aria-checked={choice === o.idx}
                  disabled={phase !== "quiz"}
                  onClick={() => setChoice(o.idx)}
                  className={`flex min-h-touch items-center gap-3 rounded-md border-2 px-4 py-3 text-left text-label ${
                    choice === o.idx ? "border-primary bg-primary text-white" : "border-border bg-surface"
                  }`}
                >
                  <span aria-hidden="true">{["①", "②", "③"][i]}</span>
                  {o.text}
                </button>
              ))}
            </div>
            {phase === "quiz" && (
              <button type="button" onClick={grade} disabled={choice === null} className="btn-primary">
                {choice === null ? "보기를 하나 고르세요" : "답 확인"}
              </button>
            )}
            {phase === "wrong" && (
              <div role="alert" className="flex flex-col gap-3">
                <div className="rounded-md border-2 border-danger bg-danger-bg p-4 text-danger-text">
                  <p className="text-heading">
                    <span aria-hidden="true">✕ </span>틀렸습니다
                  </p>
                  <p className="mt-2 text-body">{quiz.explanation}</p>
                </div>
                <button type="button" onClick={backToCard} className="btn-primary">
                  카드 다시 보기
                </button>
              </div>
            )}
            {phase === "correct" && (
              <div className="flex flex-col gap-3">
                <div role="status" className="rounded-md border-2 border-safe bg-safe-bg p-4 text-safe-text">
                  <p className="text-heading">
                    <span aria-hidden="true">✓ </span>정답입니다
                  </p>
                  <p className="mt-2 text-body">{quiz.explanation}</p>
                </div>
                {me ? (
                  <>
                    <button
                      type="button"
                      onClick={sign}
                      className="flex min-h-[64px] w-full items-center justify-center rounded-md bg-safe px-5 text-[1.25rem] font-extrabold text-white active:bg-safe-text"
                    >
                      확인했습니다
                    </button>
                    <p className="text-center text-caption text-text-sub">누르면 {me.name}님 이름으로 휴대폰에 저장되고, 연결되면 자동 전송됩니다.</p>
                  </>
                ) : (
                  <p className="card p-4 text-body">로그인 정보가 없어 서명할 수 없습니다. 전파가 있을 때 로그인해 주세요.</p>
                )}
              </div>
            )}
          </>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-7 px-4 pb-44 pt-3">
      <header className="flex flex-col gap-2">
        <a href="/offline" className="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">
          ← 저장된 카드
        </a>
        {answers.length > 0 && (
          <p role="status" className="rounded-md border-2 border-caution bg-caution-bg p-3 text-body font-semibold text-caution-text">
            카드를 다시 읽고 확인 문제에 다시 도전하세요.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={task.riskLevel} />
          <span className="rounded-full bg-text px-2 py-0.5 text-[1.125rem] font-bold text-white">오프라인 저장본</span>
        </div>
        <h1 className="text-title">{task.name}</h1>
        <p className="text-body text-text-sub">
          {task.process} 공정 · {task.equipment}
        </p>
        <p className="text-caption text-text-sub tabular-nums">
          카드 {card.version}판 · {fmtTime(data.savedAt)} 저장
        </p>
      </header>

      <section aria-labelledby="risk-h" className="flex flex-col gap-3">
        <h2 id="risk-h" className="text-heading text-danger-text">
          <span aria-hidden="true">⚠</span> 핵심 위험 {card.keyRisks.length}가지
        </h2>
        <ol className="flex flex-col gap-3">
          {card.keyRisks.map((r, i) => (
            <li key={i} className="rounded-md border-2 border-danger bg-danger-bg p-4">
              <p className="mb-3 text-[1.25rem] font-bold leading-7 text-danger-text">
                {i + 1}. {r}
              </p>
              <button
                type="button"
                aria-pressed={checked[i]}
                onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
                className={`min-h-touch w-full rounded-md border-2 text-label ${
                  checked[i] ? "border-safe bg-safe text-white" : "border-danger bg-surface text-danger-text"
                }`}
              >
                {checked[i] ? "✓ 확인했습니다" : "이 위험을 확인했습니다"}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <Section title="필수 보호구" tone="text-mandatory-text" items={card.ppe} />
      <Section title="작업 전 조치" items={card.preActions} numbered />
      <section className="flex flex-col gap-3">
        <h2 className="text-heading">작업 순서</h2>
        <StepSlider steps={card.steps} />
      </section>
      <Section title="금지 행동" tone="text-danger-text" items={card.prohibited} />
      {data.cases.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-heading">이 작업의 사고사례</h2>
          {data.cases.map((c, i) => (
            <div key={i} className="card flex flex-col gap-1 p-4 text-body">
              <p className="text-caption font-bold text-text-sub">
                {fmtDate(c.occurredAt)} · {c.type}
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
          ))}
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-border bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
        <div className="mx-auto max-w-md">
          {!allChecked && (
            <p className="mb-2 text-center text-caption font-bold text-danger-text">
              <span aria-hidden="true">⚠ </span>핵심 위험을 먼저 확인하세요 ({checked.filter(Boolean).length}/3)
            </p>
          )}
          <button type="button" onClick={startQuiz} disabled={!allChecked} className="btn-primary">
            확인 문제 풀기 →
          </button>
        </div>
      </div>
    </main>
  );
}

function Section({ title, items, tone = "", numbered = false }: { title: string; items: string[]; tone?: string; numbered?: boolean }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className={`text-heading ${tone}`}>{title}</h2>
      <ul className="card divide-y divide-border-soft">
        {items.map((t, i) => (
          <li key={i} className="flex min-h-touch items-center gap-3 px-4 py-2 text-body font-semibold">
            {numbered && <span className="tabular-nums">{i + 1}.</span>}
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}
