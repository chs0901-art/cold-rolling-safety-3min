"use client";

import { useActionState, useState } from "react";
import { saveCard, type FormState } from "@/app/admin/content/actions";
import { DEFAULT_STEP_PHOTO } from "@/lib/admin/content";
import type { CardStep } from "@/lib/types";
import { PhotoUpload } from "./PhotoUpload";
import { SubmitButton } from "./SubmitButton";
import { Notice } from "./ui";

type Initial = { keyRisks: string[]; ppe: string[]; preActions: string[]; steps: CardStep[]; prohibited: string[] };

const toText = (a: string[]) => a.join("\n");
const toList = (s: string) =>
  s
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

/** 임시저장 카드 편집기. 목록 항목은 한 줄에 하나씩, 작업 순서는 사진 + 설명 */
export function CardEditor({ cardId, version, initial }: { cardId: string; version: number; initial: Initial }) {
  const [state, action] = useActionState<FormState, FormData>(saveCard, {});
  const [keyRisks, setKeyRisks] = useState(toText(initial.keyRisks));
  const [ppe, setPpe] = useState(toText(initial.ppe));
  const [pre, setPre] = useState(toText(initial.preActions));
  const [prohibited, setProhibited] = useState(toText(initial.prohibited));
  const [steps, setSteps] = useState<CardStep[]>(initial.steps.length ? initial.steps : [{ photoUrl: DEFAULT_STEP_PHOTO, text: "" }]);

  const payload = JSON.stringify({
    keyRisks: toList(keyRisks),
    ppe: toList(ppe),
    preActions: toList(pre),
    steps: steps.filter((s) => s.text.trim()).map((s) => ({ photoUrl: s.photoUrl || DEFAULT_STEP_PHOTO, text: s.text.trim() })),
    prohibited: toList(prohibited),
  });
  const riskCount = toList(keyRisks).length;

  const setStep = (i: number, patch: Partial<CardStep>) => setSteps((arr) => arr.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) =>
    setSteps((arr) => {
      const j = i + d;
      if (j < 0 || j >= arr.length) return arr;
      const next = [...arr];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="cardId" value={cardId} />
      <input type="hidden" name="payload" value={payload} />
      <p className="text-caption text-text-sub">v{version} 임시저장본을 고치고 있습니다. 목록 항목은 한 줄에 하나씩 적어 주세요.</p>

      <ListField label="핵심 위험 (3개)" hint={`${riskCount}/3`} warn={riskCount !== 3} value={keyRisks} onChange={setKeyRisks} rows={3} />
      <ListField label="보호구" value={ppe} onChange={setPpe} rows={3} />
      <ListField label="작업 전 조치" value={pre} onChange={setPre} rows={4} />

      <fieldset className="space-y-3">
        <legend className="field-label">작업 순서 (5~8단계, 설명이 빈 단계는 저장하지 않음)</legend>
        {steps.map((s, i) => (
          <div key={i} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-label">{i + 1}단계</span>
              <span className="flex gap-2">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="min-h-11 rounded-md border border-border-soft px-3 disabled:opacity-40" aria-label={`${i + 1}단계 위로`}>
                  ↑
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === steps.length - 1} className="min-h-11 rounded-md border border-border-soft px-3 disabled:opacity-40" aria-label={`${i + 1}단계 아래로`}>
                  ↓
                </button>
                <button type="button" onClick={() => setSteps((arr) => arr.filter((_, j) => j !== i))} disabled={steps.length === 1} className="min-h-11 rounded-md border border-danger px-3 text-danger-text disabled:opacity-40">
                  삭제
                </button>
              </span>
            </div>
            <PhotoUpload kind="cards" value={s.photoUrl === DEFAULT_STEP_PHOTO ? "" : s.photoUrl} onChange={(url) => setStep(i, { photoUrl: url || DEFAULT_STEP_PHOTO })} label={`${i + 1}단계 사진`} />
            <label className="block">
              <span className="sr-only">{i + 1}단계 설명</span>
              <textarea value={s.text} onChange={(e) => setStep(i, { text: e.target.value })} maxLength={200} rows={2} className="field py-3" placeholder="이 단계에서 할 일" />
            </label>
            <LongWarning lines={[s.text]} />
          </div>
        ))}
        {steps.length < 8 && (
          <button type="button" onClick={() => setSteps((arr) => [...arr, { photoUrl: DEFAULT_STEP_PHOTO, text: "" }])} className="btn-secondary sm:w-auto">
            + 단계 추가
          </button>
        )}
      </fieldset>

      <ListField label="금지 행동" value={prohibited} onChange={setProhibited} rows={3} />

      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="intent" value="save" className="btn-secondary sm:w-auto">
          임시저장
        </SubmitButton>
        <SubmitButton name="intent" value="review" className="btn-primary sm:w-auto" confirm="저장하고 검수를 요청할까요? 검수 중에는 고칠 수 없습니다.">
          저장하고 검수 요청
        </SubmitButton>
      </div>
    </form>
  );
}

/** 현장에서 한눈에 읽히도록 한 문장 20자 기준 (넘어도 저장은 된다) */
const MAX_CHARS = 20;

function LongWarning({ lines }: { lines: string[] }) {
  const long = lines.map((l) => l.trim()).filter((l) => l.length > MAX_CHARS);
  if (long.length === 0) return null;
  return (
    <p role="status" className="mt-2 rounded-md border-2 border-caution bg-caution-bg px-3 py-2 text-body font-semibold text-caution-text">
      <span aria-hidden="true">⚠ </span>
      20자를 넘었습니다 — 현장에서 읽기 어렵습니다: {long.map((l) => `“${l}” (${l.length}자)`).join(", ")}
    </p>
  );
}

function ListField({ label, value, onChange, rows, hint, warn }: { label: string; value: string; onChange: (v: string) => void; rows: number; hint?: string; warn?: boolean }) {
  return (
    <div>
      <label className="block">
        <span className="field-label flex justify-between">
          {label}
          {hint && (
            <span className={warn ? "text-danger-text" : "text-text-sub"}>
              {warn && <span aria-hidden="true">⚠ </span>}
              {hint}
              {warn && " — 정확히 3개여야 저장됩니다"}
            </span>
          )}
        </span>
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className="field py-3" />
      </label>
      <LongWarning lines={value.split("\n")} />
    </div>
  );
}
