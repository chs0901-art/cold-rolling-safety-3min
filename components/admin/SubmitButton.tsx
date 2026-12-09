"use client";

import { useFormStatus } from "react-dom";

/** 처리 중에는 다시 눌리지 않는 제출 버튼. confirm 을 주면 한 번 더 묻는다. */
export function SubmitButton({
  children,
  className,
  name,
  value,
  confirm,
}: {
  children: React.ReactNode;
  className?: string;
  name?: string;
  value?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={className ?? "btn-primary"}
      onClick={
        confirm
          ? (e) => {
              if (!window.confirm(confirm)) e.preventDefault();
            }
          : undefined
      }
    >
      {pending ? "처리 중…" : children}
    </button>
  );
}
