"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * ① 핵심 위험 3개 (각각 "확인" 체크) + 맨 아래 고정 "확인 문제 풀기" 버튼.
 * 나머지 카드 내용(②~⑥)은 children 으로 받아 사이에 그린다.
 */
export default function CardChecks({
  risks,
  quizHref,
  children,
}: {
  risks: string[];
  quizHref: string;
  children: React.ReactNode;
}) {
  const [checked, setChecked] = useState<boolean[]>(() => risks.map(() => false));
  const done = checked.filter(Boolean).length;
  const all = done === risks.length && risks.length > 0;

  return (
    <>
      <section aria-labelledby="risk-h" className="flex flex-col gap-3">
        <h2 id="risk-h" className="flex items-center gap-2 text-heading text-danger-text">
          <span aria-hidden="true">⚠</span> 핵심 위험 {risks.length}가지
          <span className="ml-auto text-caption font-bold text-text-sub tabular-nums">
            {done}/{risks.length} 확인
          </span>
        </h2>
        <ol className="flex flex-col gap-3">
          {risks.map((r, i) => (
            <li key={i} className="rounded-md border-2 border-danger bg-danger-bg p-4">
              <p className="mb-3 flex gap-2 text-[1.25rem] font-bold leading-7 text-danger-text">
                <span className="shrink-0 tabular-nums">{i + 1}.</span>
                <span>{r}</span>
              </p>
              <button
                type="button"
                aria-pressed={checked[i]}
                onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
                className={`flex min-h-touch w-full items-center justify-center gap-2 rounded-md border-2 text-label ${
                  checked[i] ? "border-safe bg-safe text-white" : "border-danger bg-surface text-danger-text"
                }`}
              >
                {checked[i] ? (
                  <>
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l5 5L20 7" />
                    </svg>
                    확인했습니다
                  </>
                ) : (
                  "이 위험을 확인했습니다"
                )}
              </button>
            </li>
          ))}
        </ol>
      </section>

      {children}

      {/* 맨 아래 고정 버튼 */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-border bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
        <div className="mx-auto max-w-md">
          {!all && (
            <p id="quiz-hint" className="mb-2 text-center text-caption font-bold text-danger-text">
              <span aria-hidden="true">⚠ </span>핵심 위험을 먼저 확인하세요 ({done}/{risks.length})
            </p>
          )}
          {all ? (
            <Link href={quizHref} className="btn-primary flex items-center justify-center">
              확인 문제 풀기 →
            </Link>
          ) : (
            <button type="button" disabled aria-describedby="quiz-hint" className="btn-primary">
              확인 문제 풀기
            </button>
          )}
        </div>
      </div>
    </>
  );
}
