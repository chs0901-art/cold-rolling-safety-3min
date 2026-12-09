import { RISK_LABEL, type RiskLevel } from "@/lib/types";

/** 오늘 서명 완료 — 초록 + 체크 아이콘 + 문구 (색만으로 뜻을 전하지 않는다) */
export function DoneBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-safe px-3 py-1 text-[1.125rem] font-bold text-white">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12l5 5L20 7" />
      </svg>
      오늘 완료
    </span>
  );
}

/** 위험도 — 고위험은 빨강 + 경고 아이콘 */
export function RiskBadge({ level }: { level: string }) {
  const lv = (["HIGH", "MID", "LOW"].includes(level) ? level : "LOW") as RiskLevel;
  const style =
    lv === "HIGH"
      ? "border-danger bg-danger-bg text-danger-text"
      : lv === "MID"
        ? "border-caution bg-caution-bg text-caution-text"
        : "border-border-soft bg-bg text-text-sub";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2 py-0.5 text-[1.125rem] font-bold ${style}`}>
      {lv === "HIGH" && <span aria-hidden="true">⚠</span>}
      {RISK_LABEL[lv]}
    </span>
  );
}
