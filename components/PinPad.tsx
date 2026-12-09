"use client";

import { useEffect } from "react";
import { PIN_LENGTH } from "@/lib/pin";

type Props = {
  value: string;
  onChange: (v: string) => void;
  label: string;
  /** 다른 입력칸에 커서가 있을 때는 키보드 숫자를 PIN으로 받지 않는다 */
  captureKeyboard?: boolean;
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"] as const;

/** 장갑 낀 손으로 누를 수 있는 큰 숫자 키패드 (버튼 높이 64px) */
export default function PinPad({ value, onChange, label, captureKeyboard = true }: Props) {
  const press = (k: (typeof KEYS)[number]) => {
    if (k === "clear") return onChange("");
    if (k === "back") return onChange(value.slice(0, -1));
    if (value.length < PIN_LENGTH) onChange(value + k);
  };

  // PC 에서 시험할 때 키보드 숫자도 받는다
  useEffect(() => {
    if (!captureKeyboard) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        if (value.length < PIN_LENGTH) onChange(value + e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        onChange(value.slice(0, -1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [value, onChange, captureKeyboard]);

  return (
    <div>
      <p className="field-label" id="pin-label">
        {label}
      </p>
      <div className="mb-4 flex justify-center gap-4" aria-labelledby="pin-label" role="status">
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`h-6 w-6 rounded-full border-[3px] border-primary ${i < value.length ? "bg-primary" : "bg-surface"}`}
          />
        ))}
        <span className="sr-only">
          {PIN_LENGTH}자리 중 {value.length}자리 입력됨
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            className={`h-16 rounded-md border-2 font-bold active:bg-disabled ${
              k === "clear" || k === "back"
                ? "border-border-soft bg-bg text-[1.125rem] text-text-sub"
                : "border-border bg-surface text-[1.75rem] text-text"
            }`}
            aria-label={k === "clear" ? "전체 지우기" : k === "back" ? "한 자리 지우기" : `숫자 ${k}`}
          >
            {k === "clear" ? "전체 지움" : k === "back" ? "← 지움" : k}
          </button>
        ))}
      </div>
    </div>
  );
}
