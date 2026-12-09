"use client";

import { useActionState } from "react";
import { REPORT_STATUSES, REPORT_STATUS_LABEL } from "@/lib/types";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Notice } from "@/components/admin/ui";
import { updateReport, type FormState } from "../actions";

export function ReportForm({ id, status, actionNote }: { id: string; status: string; actionNote: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateReport, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <fieldset>
        <legend className="field-label">상태</legend>
        <div className="flex flex-wrap gap-2">
          {REPORT_STATUSES.map((s) => (
            <label key={s} className="flex min-h-touch cursor-pointer items-center gap-2 rounded-md border-2 border-border-soft px-4 has-[:checked]:border-primary has-[:checked]:bg-bg">
              <input type="radio" name="status" value={s} defaultChecked={status === s} className="h-5 w-5" />
              {REPORT_STATUS_LABEL[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="field-label">조치 내용</span>
        <textarea name="actionNote" defaultValue={actionNote} maxLength={1000} rows={4} className="field py-3" placeholder="예) 덮개 고정 볼트 교체, 12/10 완료" />
        <span className="mt-1 block text-caption text-text-sub">완료로 바꿀 때는 꼭 적어 주세요.</span>
      </label>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="btn-primary sm:w-auto">저장</SubmitButton>
    </form>
  );
}
