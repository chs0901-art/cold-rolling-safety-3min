"use client";

import { useRef, useState } from "react";
import { compressImage } from "@/lib/image-client";

/** 사진 하나 고르기 → 브라우저에서 줄이기 → /admin/api/upload 로 올리고 주소를 돌려준다 */
export function PhotoUpload({
  kind,
  value,
  onChange,
  label = "사진",
  allowClear = true,
}: {
  kind: "cards" | "cases";
  value: string;
  onChange: (url: string) => void;
  label?: string;
  allowClear?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const blob = await compressImage(file);
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", new File([blob], "photo.jpg", { type: "image/jpeg" }));
      const res = await fetch("/admin/api/upload", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "사진을 올리지 못했습니다.");
      onChange(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 올리지 못했습니다.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt={`${label} 미리보기`} className="h-20 w-28 rounded-md border border-border-soft bg-disabled object-cover" />
      ) : (
        <span className="flex h-20 w-28 items-center justify-center rounded-md border-2 border-dashed border-border-soft text-caption text-text-sub">사진 없음</span>
      )}
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border-2 border-primary bg-surface px-3 text-caption font-bold text-primary">
        {busy ? "올리는 중…" : value ? "사진 바꾸기" : "사진 올리기"}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {allowClear && value && (
        <button type="button" onClick={() => onChange("")} className="text-caption text-danger-text underline">
          사진 빼기
        </button>
      )}
      {error && (
        <p role="alert" className="w-full text-caption font-semibold text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
