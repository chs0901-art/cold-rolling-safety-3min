import { parseJsonArray, type CardStep } from "@/lib/types";

type Card = { keyRisks: string; ppe: string; preActions: string; steps: string; prohibited: string };

/** 카드 내용 읽기 전용 보기 (검수·이력용) */
export function CardPreview({ card }: { card: Card }) {
  const keyRisks = parseJsonArray<string>(card.keyRisks);
  const ppe = parseJsonArray<string>(card.ppe);
  const pre = parseJsonArray<string>(card.preActions);
  const steps = parseJsonArray<CardStep>(card.steps);
  const prohibited = parseJsonArray<string>(card.prohibited);
  return (
    <div className="space-y-4 text-body">
      <Block title="핵심 위험" tone="border-danger bg-danger-bg text-danger-text" items={keyRisks} />
      <Block title="보호구" tone="border-mandatory bg-mandatory-bg text-mandatory-text" items={ppe} />
      <Block title="작업 전 조치" tone="border-border-soft bg-bg text-text" items={pre} />
      <section>
        <h3 className="mb-2 text-label">작업 순서</h3>
        {steps.length === 0 ? (
          <p className="text-text-sub">없음</p>
        ) : (
          <ol className="grid gap-3 sm:grid-cols-2">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 rounded-md border border-border-soft p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.photoUrl} alt="" className="h-16 w-24 shrink-0 rounded bg-disabled object-cover" />
                <span>
                  <b>{i + 1}.</b> {s.text}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <Block title="금지 행동" tone="border-danger bg-surface text-danger-text" items={prohibited} />
    </div>
  );
}

function Block({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  return (
    <section>
      <h3 className="mb-2 text-label">{title}</h3>
      {items.length === 0 ? (
        <p className="text-text-sub">없음</p>
      ) : (
        <ul className={`space-y-1 rounded-md border-2 p-3 ${tone}`}>
          {items.map((t, i) => (
            <li key={i}>• {t}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
