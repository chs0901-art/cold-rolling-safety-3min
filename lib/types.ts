// DB 에는 문자열로 저장되는 상태·역할 값의 허용 목록 (schema.prisma 주석 참고)

export const ROLES = ["WORKER", "SUPERVISOR", "SAFETY_ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["ACTIVE", "LOCKED", "INACTIVE"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const RISK_LEVELS = ["HIGH", "MID", "LOW"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const CARD_STATUSES = ["DRAFT", "REVIEW", "APPROVED", "ARCHIVED"] as const;
export const CARD_STATUS_LABEL: Record<(typeof CARD_STATUSES)[number], string> = {
  DRAFT: "임시저장",
  REVIEW: "검수 요청",
  APPROVED: "게시 중",
  ARCHIVED: "이전 버전",
};
export type CardStatus = (typeof CARD_STATUSES)[number];

export const CASE_TYPES = ["끼임", "충돌", "추락", "화상", "약품", "기타"] as const;
export type CaseType = (typeof CASE_TYPES)[number];

export const REPORT_TYPES = ["HAZARD", "NEAR_MISS"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_STATUSES = ["RECEIVED", "IN_PROGRESS", "DONE"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export type CardStep = { photoUrl: string; text: string };

/** 제보 위치에서 특정 설비가 아닐 때 고르는 값 */
export const OTHER_EQUIPMENT = "기타·공용 구역";

export const REPORT_TYPE_LABEL: Record<ReportType, string> = {
  HAZARD: "위험 상태",
  NEAR_MISS: "아차사고",
};

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  RECEIVED: "접수",
  IN_PROGRESS: "조치중",
  DONE: "완료",
};

export const ROLE_LABEL: Record<Role, string> = {
  WORKER: "작업자",
  SUPERVISOR: "관리감독자",
  SAFETY_ADMIN: "안전관리자",
};

export const RISK_LABEL: Record<RiskLevel, string> = {
  HIGH: "고위험",
  MID: "중위험",
  LOW: "저위험",
};

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/** JSON 문자열 필드를 안전하게 배열로 읽는다. */
export function parseJsonArray<T = string>(value: string | null | undefined): T[] {
  if (!value) return [];
  try {
    const v = JSON.parse(value);
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}
