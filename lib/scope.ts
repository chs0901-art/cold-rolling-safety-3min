import "server-only";
import type { Prisma } from "@prisma/client";
import type { CurrentUser } from "./current-user";

/**
 * 관리 화면의 데이터 범위.
 * - SAFETY_ADMIN: 전체 (화면 필터로 좁힐 수 있음)
 * - SUPERVISOR: 자기 공정(dept)·조(team)만. 화면에서 다른 값을 보내도 무시한다.
 */
export type Scope = { all: true; process?: string; team?: string } | { all: false; process: string; team: string | null };

export function getScope(user: CurrentUser, filter: { process?: string | null; team?: string | null } = {}): Scope {
  if (user.role === "SAFETY_ADMIN") {
    return { all: true, process: filter.process || undefined, team: filter.team || undefined };
  }
  return { all: false, process: user.dept, team: user.team };
}

/** 이 범위 안의 사용자 */
export function userWhere(s: Scope): Prisma.UserWhereInput {
  return {
    ...(s.process ? { dept: s.process } : {}),
    ...(s.team ? { team: s.team } : {}),
  };
}

/** 이 범위 안의 작업 (작업에는 조가 없으므로 공정만 본다) */
export function taskWhere(s: Scope): Prisma.TaskWhereInput {
  return s.process ? { process: s.process } : {};
}

/** 이 범위 안의 확인 기록 (작업 공정 + 서명한 사람의 조) */
export function checkLogWhere(s: Scope): Prisma.CheckLogWhereInput {
  return {
    ...(s.process ? { task: { process: s.process } } : {}),
    ...(s.team ? { user: { team: s.team } } : {}),
  };
}

/** 이 범위 안의 제보 (제보는 익명일 수 있어 조 대신 공정으로만 나눈다) */
export function reportWhere(s: Scope): Prisma.ReportWhereInput {
  return s.process ? { process: s.process } : {};
}

/** 이 범위 안의 카드 의견 */
export function feedbackWhere(s: Scope): Prisma.CardFeedbackWhereInput {
  return s.process ? { task: { process: s.process } } : {};
}
