import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./db";

type Db = PrismaClient | Prisma.TransactionClient;

export type AuditAction =
  | "check.sign" // 서명 (온라인)
  | "check.sync" // 서명 (오프라인 대기열 전송)
  | "task.create"
  | "task.update"
  | "card.draft" // 임시저장·새 개정판 만들기
  | "card.review" // 검수 요청
  | "card.approve" // 승인·게시 (이전 버전 보관)
  | "card.comment"
  | "quiz.update"
  | "case.create"
  | "case.update"
  | "case.delete"
  | "report.update" // 제보 상태·조치 변경
  | "feedback.update"
  | "user.import"
  | "user.resetPin"
  | "user.unlock"
  | "user.status"
  | "user.role";

/**
 * 감사 기록 추가. 기록은 추가만 가능하다 (DB 트리거가 수정·삭제를 막는다).
 * 트랜잭션 안에서 부르면 본 작업과 함께 저장·취소된다.
 */
export async function audit(
  actor: { id: string; name: string } | null,
  action: AuditAction,
  targetType: string,
  targetId: string | null,
  detail: Record<string, unknown> = {},
  db: Db = prisma,
) {
  await db.auditLog.create({
    data: {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? null,
      action,
      targetType,
      targetId,
      detail: JSON.stringify(detail).slice(0, 4000),
    },
  });
}
