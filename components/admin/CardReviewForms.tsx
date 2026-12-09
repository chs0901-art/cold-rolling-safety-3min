"use client";

import { useActionState, useEffect, useRef } from "react";
import { addCardComment, approveCard, type FormState } from "@/app/admin/content/actions";
import { SubmitButton } from "./SubmitButton";
import { Notice } from "./ui";

export function ApproveForm({ cardId, version }: { cardId: string; version: number }) {
  const [state, action] = useActionState<FormState, FormData>(approveCard, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="cardId" value={cardId} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="btn-primary sm:w-auto" confirm={`v${version} 을 승인하고 게시할까요? 지금 게시 중인 카드는 이전 버전으로 보관됩니다.`}>
        승인하고 게시
      </SubmitButton>
    </form>
  );
}

export function CommentForm({ cardId }: { cardId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addCardComment, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="cardId" value={cardId} />
      <label className="block">
        <span className="field-label">검수 의견</span>
        <textarea name="content" required minLength={2} maxLength={500} rows={3} className="field py-3" placeholder="예) 2단계 사진이 실제 설비와 다릅니다." />
      </label>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="btn-secondary sm:w-auto">의견 남기기</SubmitButton>
    </form>
  );
}
