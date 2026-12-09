import { startOfTodayKST } from "@/lib/date";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-09" (한국 시간) */
export function ymdKST(d: Date): string {
  return new Date(d.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 화면의 날짜 값(YYYY-MM-DD, 한국 시간)을 하루 구간으로. 잘못된 값이면 오늘. */
export function dayRangeKST(value: string | null | undefined): { ymd: string; start: Date; end: Date } {
  let start = startOfTodayKST();
  if (value && DATE_RE.test(value)) {
    const t = Date.parse(`${value}T00:00:00+09:00`);
    if (!Number.isNaN(t)) start = new Date(t);
  }
  return { ymd: ymdKST(start), start, end: new Date(start.getTime() + 86400_000) };
}

/** 기간 (from~to, 포함). 잘못되면 최근 30일 */
export function periodKST(from: string | null | undefined, to: string | null | undefined) {
  const end = dayRangeKST(to).end;
  const fromDefault = new Date(end.getTime() - 30 * 86400_000);
  const start = from && DATE_RE.test(from) ? dayRangeKST(from).start : fromDefault;
  return { start: start < end ? start : fromDefault, end };
}

/** searchParams 의 값 하나를 문자열로 (짧게 자른다) */
export function sp(v: string | string[] | undefined, max = 60): string {
  const s = Array.isArray(v) ? v[0] : v;
  return (s ?? "").trim().slice(0, max);
}

/** 여러 줄 입력을 배열로 (빈 줄 제거) */
export function lines(text: string, maxItems = 20, maxLen = 200): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((s) => s.slice(0, maxLen));
}

export const OVERDUE_DAYS = 14;
export function isOverdue(createdAt: Date, status: string, now = Date.now()): boolean {
  return status !== "DONE" && now - createdAt.getTime() > OVERDUE_DAYS * 86400_000;
}
