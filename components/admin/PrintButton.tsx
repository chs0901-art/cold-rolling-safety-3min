"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary w-auto">
      인쇄
    </button>
  );
}
