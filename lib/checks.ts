import "server-only";
import { prisma } from "./db";
import { audit } from "./audit";
import { startOfTodayKST } from "./date";
import type { CurrentUser } from "./current-user";

/**
 * 확인 기록(CheckLog) 저장 — 온라인 서명과 오프라인 대기열 전송이 함께 쓴다.
 * - 같은 clientId 가 이미 있으면 그 기록을 돌려준다 (중복 전송 방지)
 * - 같은 사람·작업·카드 버전으로 "그 날(한국 시간)" 이미 서명했으면 새로 남기지 않는다
 * - 새로 남길 때만 감사 기록을 함께 남긴다
 */
export async function recordCheck(input: {
  user: CurrentUser;
  taskId: string;
  cardVersion: number;
  firstTryCorrect: boolean;
  device: string;
  checkedAt?: Date;
  clientId?: string;
  via: "online" | "offline";
}): Promise<{ id: string; duplicate: boolean }> {
  const checkedAt = input.checkedAt ?? new Date();

  if (input.clientId) {
    const same = await prisma.checkLog.findUnique({ where: { clientId: input.clientId }, select: { id: true, userId: true } });
    if (same) return { id: same.id, duplicate: true };
  }

  const dayStart = startOfTodayKST(checkedAt);
  const dayEnd = new Date(dayStart.getTime() + 86400_000);
  const existing = await prisma.checkLog.findFirst({
    where: { userId: input.user.id, taskId: input.taskId, cardVersion: input.cardVersion, checkedAt: { gte: dayStart, lt: dayEnd } },
    orderBy: { checkedAt: "asc" },
    select: { id: true },
  });
  if (existing) return { id: existing.id, duplicate: true };

  const log = await prisma.$transaction(async (tx) => {
    const created = await tx.checkLog.create({
      data: {
        userId: input.user.id,
        taskId: input.taskId,
        cardVersion: input.cardVersion,
        firstTryCorrect: input.firstTryCorrect,
        device: input.device,
        checkedAt,
        clientId: input.clientId ?? null,
      },
    });
    await audit(
      { id: input.user.id, name: input.user.name },
      input.via === "online" ? "check.sign" : "check.sync",
      "CheckLog",
      created.id,
      { taskId: input.taskId, cardVersion: input.cardVersion, firstTryCorrect: input.firstTryCorrect, checkedAt: checkedAt.toISOString() },
      tx,
    );
    return created;
  });
  return { id: log.id, duplicate: false };
}

/** User-Agent 를 짧게 줄인다 (기종 판별용, 개인 식별 목적 아님) */
export function summarizeDevice(ua: string): string {
  const os =
    /Android [\d.]+/.exec(ua)?.[0] ??
    /iPhone OS [\d_]+/.exec(ua)?.[0]?.replace(/_/g, ".") ??
    (/Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : "기타");
  const browser = /SamsungBrowser\/[\d.]+/.exec(ua)?.[0] ?? /(Edg|Chrome|CriOS|Firefox|Version)\/[\d]+/.exec(ua)?.[0] ?? "";
  return `${os} ${browser}`.trim().slice(0, 80);
}
