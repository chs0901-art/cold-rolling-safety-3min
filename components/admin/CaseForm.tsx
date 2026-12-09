"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CASE_TYPES } from "@/lib/types";
import { saveCase, type FormState } from "@/app/admin/content/actions";
import { PhotoUpload } from "./PhotoUpload";
import { SubmitButton } from "./SubmitButton";
import { Notice } from "./ui";

type Case = { id: string; occurredAt: string; type: string; what: string; cause: string; action: string; photoUrl: string };

/** 사고 사례 추가·수정 (사진은 선택) */
export function CaseForm({ taskId, value }: { taskId: string; value?: Case }) {
  const [state, action] = useActionState<FormState, FormData>(saveCase, {});
  const [photo, setPhoto] = useState(value?.photoUrl ?? "");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !value) {
      ref.current?.reset();
      setPhoto("");
    }
  }, [state, value]);

  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="taskId" value={taskId} />
      {value && <input type="hidden" name="id" value={value.id} />}
      <input type="hidden" name="photoUrl" value={photo} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">발생일</span>
          <input type="date" name="occurredAt" required defaultValue={value?.occurredAt} className="field" />
        </label>
        <label className="block">
          <span className="field-label">유형</span>
          <select name="type" required defaultValue={value?.type ?? CASE_TYPES[0]} className="field">
            {CASE_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      {(
        [
          ["what", "무슨 일이 있었나", value?.what],
          ["cause", "원인", value?.cause],
          ["action", "재발 방지 조치", value?.action],
        ] as const
      ).map(([name, label, def]) => (
        <label key={name} className="block">
          <span className="field-label">{label}</span>
          <textarea name={name} required maxLength={300} rows={2} defaultValue={def} className="field py-3" />
        </label>
      ))}
      <div>
        <span className="field-label">사진 (선택, 사람 얼굴이 나오지 않게)</span>
        <PhotoUpload kind="cases" value={photo} onChange={setPhoto} />
      </div>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="btn-primary sm:w-auto">{value ? "사례 저장" : "사례 추가"}</SubmitButton>
    </form>
  );
}
