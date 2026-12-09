"use client";

import { useEffect, useRef, useState } from "react";
import type { CardStep } from "@/lib/types";

/** ④ 작업 순서 — 좌우로 넘기는 슬라이드 (스크롤 스냅) + "3/6" 진행 표시 */
export default function StepSlider({ steps }: { steps: CardStep[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const n = Math.max(0, Math.min(steps.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div>
      <ol
        ref={ref}
        aria-label="작업 순서 사진"
        className="flex snap-x snap-mandatory overflow-x-auto rounded-md border border-border-soft bg-surface [scrollbar-width:none]"
      >
        {steps.map((s, i) => (
          <li key={i} className="w-full shrink-0 snap-center" aria-label={`${steps.length}단계 중 ${i + 1}단계`}>
            {/* 사진은 화면에 들어올 때 불러온다 */}
            <img
              src={s.photoUrl}
              alt={`${i + 1}단계 작업 사진`}
              loading="lazy"
              decoding="async"
              width={640}
              height={400}
              className="aspect-[8/5] w-full bg-disabled object-cover"
            />
            <p className="flex min-h-[84px] gap-2 p-4 text-body font-semibold">
              <span className="shrink-0 tabular-nums text-mandatory-text">{i + 1}.</span>
              <span>{s.text}</span>
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          className="min-h-touch flex-1 rounded-md border-2 border-primary bg-surface text-label text-primary disabled:border-border-soft disabled:text-text-sub"
        >
          ← 이전
        </button>
        <span className="min-w-[72px] text-center text-heading tabular-nums" aria-live="polite">
          {index + 1}/{steps.length}
        </span>
        <button
          type="button"
          onClick={() => go(index + 1)}
          disabled={index >= steps.length - 1}
          className="min-h-touch flex-1 rounded-md border-2 border-primary bg-surface text-label text-primary disabled:border-border-soft disabled:text-text-sub"
        >
          다음 →
        </button>
      </div>
    </div>
  );
}
