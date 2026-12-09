/**
 * 역할별 권한 정의 (순수 함수 — 미들웨어·서버·클라이언트 어디서나 import 가능)
 *
 * 서버에서 로그인 사용자를 가져오는 함수는 lib/current-user.ts,
 * 관리감독자의 공정·조 범위는 lib/scope.ts 에 있다.
 */
import type { Role } from "./types";

export type Permission =
  | "card:view" // 안전카드 보기
  | "check:create" // 확인·서명하기
  | "report:create" // 위험 제보하기
  | "case:view" // 사고사례 보기
  | "admin:access" // /admin 진입
  | "dashboard:view" // 현황판 (관리감독자는 자기 공정·조만)
  | "export:download" // 확인 기록·제보 내보내기
  | "report:handle" // 제보·카드 의견 처리
  | "content:view" // 콘텐츠 관리 화면 보기
  | "card:comment" // 안전카드 검수 의견 남기기
  | "content:edit" // 작업·안전카드·확인 문제·사고사례 작성·수정, 검수 요청
  | "card:approve" // 안전카드 승인·게시
  | "qr:print" // QR 라벨 출력
  | "user:manage"; // 사용자 일괄 등록, PIN 초기화, 잠금 해제, 비활성화, 역할 변경

const WORKER_BASE: Permission[] = ["card:view", "check:create", "report:create", "case:view"];
const SUPERVISOR_EXTRA: Permission[] = [
  "admin:access",
  "dashboard:view",
  "export:download",
  "report:handle",
  "content:view",
  "card:comment",
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  WORKER: WORKER_BASE,
  SUPERVISOR: [...WORKER_BASE, ...SUPERVISOR_EXTRA],
  SAFETY_ADMIN: [...WORKER_BASE, ...SUPERVISOR_EXTRA, "content:edit", "card:approve", "qr:print", "user:manage"],
};

/** 이 역할이 해당 권한을 가졌는지 */
export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/** /admin 진입 가능 역할: SUPERVISOR, SAFETY_ADMIN */
export const ADMIN_ROLES: readonly Role[] = ["SUPERVISOR", "SAFETY_ADMIN"];
export function canAccessAdmin(role: Role | null | undefined): boolean {
  return can(role, "admin:access");
}

/**
 * 로그인 후 돌아갈 주소를 검사한다. 같은 사이트 안의 경로("/..."만) 허용하고
 * "//evil.com" 같은 외부 주소나 로그인 화면 자체는 홈으로 바꾼다.
 */
export function safeNext(next: unknown, fallback = "/"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (next.startsWith("/login") || next.startsWith("/setup")) return fallback;
  return next;
}
