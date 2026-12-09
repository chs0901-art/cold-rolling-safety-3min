"use client";

import { useActionState } from "react";
import { RISK_LEVELS, RISK_LABEL } from "@/lib/types";
import { saveTask, type FormState } from "@/app/admin/content/actions";
import { SubmitButton } from "./SubmitButton";
import { Notice } from "./ui";

type Task = { id: string; name: string; process: string; equipment: string; riskLevel: string; published: boolean };

export function TaskForm({ task, processes }: { task?: Task; processes: string[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveTask, {});
  return (
    <form action={action} className="card max-w-2xl space-y-4 p-5">
      {task && <input type="hidden" name="id" value={task.id} />}
      <label className="block">
        <span className="field-label">작업 이름</span>
        <input name="name" required maxLength={60} defaultValue={task?.name} className="field" placeholder="예) 산세 탱크 점검" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">공정</span>
          <input name="process" required maxLength={40} defaultValue={task?.process} list="process-list" className="field" />
          <datalist id="process-list">
            {processes.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
        <label className="block">
          <span className="field-label">설비</span>
          <input name="equipment" required maxLength={60} defaultValue={task?.equipment} className="field" />
        </label>
      </div>
      <fieldset>
        <legend className="field-label">위험도</legend>
        <div className="flex flex-wrap gap-2">
          {RISK_LEVELS.map((r) => (
            <label key={r} className="flex min-h-touch cursor-pointer items-center gap-2 rounded-md border-2 border-border-soft px-4 has-[:checked]:border-primary has-[:checked]:bg-bg">
              <input type="radio" name="riskLevel" value={r} required defaultChecked={(task?.riskLevel ?? "MID") === r} className="h-5 w-5" />
              {RISK_LABEL[r]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-touch items-center gap-3">
        <input type="checkbox" name="published" defaultChecked={task?.published ?? false} className="h-6 w-6" />
        <span>
          작업자에게 보이기
          <span className="block text-caption text-text-sub">게시된 안전카드가 있어야 실제로 QR 로 열립니다.</span>
        </span>
      </label>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="btn-primary sm:w-auto">{task ? "저장" : "작업 만들기"}</SubmitButton>
    </form>
  );
}
