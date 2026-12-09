import type { ReactNode } from "react";
import { REPORT_STATUS_LABEL, type ReportStatus } from "@/lib/types";

export function PageTitle({ children, sub, actions }: { children: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-title">{children}</h1>
        {sub && <p className="mt-1 text-caption text-text-sub">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** 제보 상태 — 색과 글자를 함께 */
export function ReportStatusPill({ status }: { status: string }) {
  const s = (status in REPORT_STATUS_LABEL ? status : "RECEIVED") as ReportStatus;
  const style = s === "DONE" ? "bg-safe text-white" : s === "IN_PROGRESS" ? "bg-caution text-text" : "bg-disabled text-text";
  return <span className={`inline-flex shrink-0 rounded-full px-3 py-0.5 text-caption font-bold ${style}`}>{REPORT_STATUS_LABEL[s]}</span>;
}

export function OverdueMark() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-danger bg-danger-bg px-2 py-0.5 text-caption font-bold text-danger-text">
      <span aria-hidden="true">⚠</span>14일 경과
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  const style =
    tone === "error"
      ? "border-danger bg-danger-bg text-danger-text"
      : tone === "ok"
        ? "border-safe bg-safe-bg text-safe-text"
        : "border-mandatory bg-mandatory-bg text-mandatory-text";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-md border-2 p-3 text-body font-semibold ${style}`}>
      {children}
    </p>
  );
}

export const tableCls = "w-full border-collapse text-left";
export const thCls = "h-12 whitespace-nowrap border-b-2 border-border-soft px-3 text-caption font-bold text-text-sub";
export const tdCls = "h-12 border-b border-border-soft px-3 align-middle";
export const smallBtn =
  "inline-flex min-h-11 items-center justify-center rounded-md border-2 border-primary bg-surface px-3 text-caption font-bold text-primary hover:bg-bg disabled:opacity-50";
export const smallPrimaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-caption font-bold text-white disabled:bg-disabled disabled:text-text-sub";
export const dangerBtn =
  "inline-flex min-h-11 items-center justify-center rounded-md border-2 border-danger bg-surface px-3 text-caption font-bold text-danger-text hover:bg-danger-bg";
