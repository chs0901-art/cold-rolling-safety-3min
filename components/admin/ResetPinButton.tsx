"use client";

import { useActionState } from "react";
import { resetPin, type ResetState } from "@/app/admin/users/actions";
import { SubmitButton } from "./SubmitButton";
import { smallBtn } from "./ui";

/** PIN 초기화 — 임시 PIN 은 이 자리에서 한 번만 보인다 (새로고침하면 사라짐) */
export function ResetPinButton({ id, name }: { id: string; name: string }) {
  const [state, action] = useActionState<ResetState, FormData>(resetPin, {});
  return (
    <form action={action} className="inline-flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <SubmitButton className={smallBtn} confirm={`${name}님의 PIN 을 초기화할까요? 다음 로그인 때 새 PIN 을 정하게 됩니다.`}>
        PIN 초기화
      </SubmitButton>
      {state.pin && (
        <span role="status" className="rounded-md border-2 border-mandatory bg-mandatory-bg px-2 py-1 text-caption text-mandatory-text">
          임시 PIN <b className="font-mono text-heading tracking-widest" data-testid="temp-pin">{state.pin}</b> — 본인에게만 전달하세요. 다시 볼 수 없습니다.
        </span>
      )}
      {state.error && (
        <span role="alert" className="text-caption font-semibold text-danger-text">
          {state.error}
        </span>
      )}
    </form>
  );
}
