"use client";

import { useActionState, useState } from "react";
import { sendCardFeedback, type FeedbackState } from "./actions";

/** 보조 버튼: "내용이 현장과 다릅니다" → 한 줄 의견 */
export default function FeedbackForm({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FeedbackState, FormData>(sendCardFeedback.bind(null, token), {});

  if (state.ok) {
    return (
      <p role="status" className="rounded-md border-2 border-safe bg-safe-bg p-4 text-body font-semibold text-safe-text">
        ✓ 의견을 보냈습니다. 안전관리자가 카드 개정 때 반영합니다.
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary">
        내용이 현장과 다릅니다
      </button>
    );
  }

  return (
    <form action={action} className="card flex flex-col gap-3 p-4">
      <label htmlFor="fb" className="text-label">
        현장과 다른 점을 한 줄로 적어 주세요
      </label>
      <input id="fb" name="content" maxLength={200} required autoFocus className="field" placeholder="예: 3단계 밸브 위치가 바뀌었습니다" />
      {state.error && (
        <p role="alert" className="text-body font-semibold text-danger-text">
          ⚠ {state.error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
          취소
        </button>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "보내는 중…" : "보내기"}
        </button>
      </div>
    </form>
  );
}
