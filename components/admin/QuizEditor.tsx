"use client";

import { useActionState, useState } from "react";
import { saveQuizzes, type FormState } from "@/app/admin/content/actions";
import { SubmitButton } from "./SubmitButton";
import { Notice } from "./ui";

type Q = { question: string; options: string[]; answerIndex: number; explanation: string };
const blank = (): Q => ({ question: "", options: ["", "", ""], answerIndex: 0, explanation: "" });

/** 확인 문제 2~3개 편집 (보기 2~4개, 정답 하나) */
export function QuizEditor({ taskId, initial }: { taskId: string; initial: Q[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveQuizzes, {});
  const [qs, setQs] = useState<Q[]>(initial.length >= 2 ? initial : [...initial, ...Array.from({ length: 2 - initial.length }, blank)]);
  const set = (i: number, patch: Partial<Q>) => setQs((arr) => arr.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const payload = JSON.stringify(qs.map((q) => ({ ...q, question: q.question.trim(), explanation: q.explanation.trim(), options: q.options.map((o) => o.trim()) })));

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="payload" value={payload} />
      {qs.map((q, i) => (
        <fieldset key={i} className="card space-y-3 p-5">
          <legend className="sr-only">{i + 1}번 문제</legend>
          <div className="flex items-center justify-between">
            <span className="text-heading">{i + 1}번 문제</span>
            {qs.length > 2 && (
              <button type="button" onClick={() => setQs((arr) => arr.filter((_, j) => j !== i))} className="min-h-11 rounded-md border border-danger px-3 text-caption text-danger-text">
                문제 삭제
              </button>
            )}
          </div>
          <label className="block">
            <span className="field-label">질문</span>
            <input value={q.question} onChange={(e) => set(i, { question: e.target.value })} maxLength={200} required className="field" />
          </label>
          <div className="space-y-2">
            <span className="field-label">보기 (정답에 표시)</span>
            {q.options.map((o, k) => (
              <div key={k} className="flex items-center gap-2">
                <label className="flex min-h-touch items-center gap-2 whitespace-nowrap">
                  <input type="radio" name={`answer-${i}`} checked={q.answerIndex === k} onChange={() => set(i, { answerIndex: k })} className="h-5 w-5" />
                  <span className="text-caption">정답</span>
                </label>
                <input
                  value={o}
                  onChange={(e) => set(i, { options: q.options.map((x, m) => (m === k ? e.target.value : x)) })}
                  maxLength={100}
                  required
                  aria-label={`${i + 1}번 문제 보기 ${k + 1}`}
                  className="field"
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`보기 ${k + 1} 삭제`}
                    onClick={() =>
                      set(i, {
                        options: q.options.filter((_, m) => m !== k),
                        answerIndex: q.answerIndex === k ? 0 : q.answerIndex > k ? q.answerIndex - 1 : q.answerIndex,
                      })
                    }
                    className="min-h-11 rounded-md border border-border-soft px-3"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            {q.options.length < 4 && (
              <button type="button" onClick={() => set(i, { options: [...q.options, ""] })} className="text-caption text-mandatory underline">
                + 보기 추가
              </button>
            )}
          </div>
          <label className="block">
            <span className="field-label">해설 (틀렸을 때 보여 줌)</span>
            <textarea value={q.explanation} onChange={(e) => set(i, { explanation: e.target.value })} maxLength={300} rows={2} required className="field py-3" />
          </label>
        </fieldset>
      ))}
      {qs.length < 3 && (
        <button type="button" onClick={() => setQs((arr) => [...arr, blank()])} className="btn-secondary sm:w-auto">
          + 문제 추가 (최대 3개)
        </button>
      )}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="btn-primary sm:w-auto">확인 문제 저장</SubmitButton>
    </form>
  );
}
