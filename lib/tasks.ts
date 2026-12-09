import "server-only";
import { prisma } from "./db";
import { parseJsonArray, type CardStep } from "./types";
import { startOfTodayKST } from "./date";

export const NEW_BADGE_DAYS = 14;

/** QR 토큰 형식 검사 (시드는 base64url 32자) — 이상한 값은 DB 조회 전에 거른다 */
export function isTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(token);
}

/** 작업의 현재 게시(APPROVED) 카드 — 여러 개면 가장 높은 버전 하나만 유효 */
export function getPublishedCard(taskId: string) {
  return prisma.safetyCard.findFirst({
    where: { taskId, status: "APPROVED" },
    orderBy: { version: "desc" },
  });
}

/** QR 토큰으로 게시된 작업과 현재 카드를 읽는다. 없거나 미게시면 null. */
export async function getTaskByToken(token: string) {
  if (!isTokenFormat(token)) return null;
  const task = await prisma.task.findUnique({
    where: { qrToken: token },
    select: { id: true, name: true, process: true, equipment: true, riskLevel: true, qrToken: true, published: true },
  });
  if (!task || !task.published) return null;
  const card = await getPublishedCard(task.id);
  if (!card) return null;
  return {
    task,
    card: {
      id: card.id,
      version: card.version,
      revisedAt: card.revisedAt,
      isNew: Date.now() - card.revisedAt.getTime() < NEW_BADGE_DAYS * 86400_000,
      keyRisks: parseJsonArray<string>(card.keyRisks).slice(0, 3),
      ppe: parseJsonArray<string>(card.ppe),
      preActions: parseJsonArray<string>(card.preActions),
      steps: parseJsonArray<CardStep>(card.steps),
      prohibited: parseJsonArray<string>(card.prohibited),
    },
  };
}

/** 오늘(한국 시간) 같은 작업·같은 카드 버전으로 남긴 확인 기록 */
export function findTodayCheck(userId: string, taskId: string, cardVersion: number) {
  return prisma.checkLog.findFirst({
    where: { userId, taskId, cardVersion, checkedAt: { gte: startOfTodayKST() } },
    orderBy: { checkedAt: "asc" },
  });
}

/** 여러 작업의 현재 게시 카드 버전 (홈 "오늘 완료" 판정용) */
export async function getPublishedVersions(taskIds: string[]): Promise<Map<string, number>> {
  const rows = await prisma.safetyCard.groupBy({
    by: ["taskId"],
    where: { taskId: { in: taskIds }, status: "APPROVED" },
    _max: { version: true },
  });
  return new Map(rows.map((r) => [r.taskId, r._max.version ?? 0]));
}
