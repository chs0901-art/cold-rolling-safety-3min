import type { NextRequest } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, parseJson, requireApiUser } from "@/lib/api";
import { recordCheck, summarizeDevice } from "@/lib/checks";
import { isTokenFormat } from "@/lib/tasks";
import { CLIENT_ID_RE } from "@/lib/reports";

const schema = z.object({
  clientId: z.string().regex(CLIENT_ID_RE),
  userId: z.string().min(1).max(64),
  token: z.string().refine(isTokenFormat),
  cardVersion: z.number().int().min(1).max(10000),
  // 기기에서 낸 답을 순서대로 (오답 → 재시도 → 정답)
  answers: z.array(z.object({ quizId: z.string().min(1).max(64), picked: z.number().int().min(0).max(9) })).min(1).max(20),
  checkedAt: z.string().datetime(),
});

const MAX_AGE_MS = 7 * 86400_000; // 일주일 넘게 묵은 서명은 받지 않는다
const FUTURE_SLACK_MS = 5 * 60_000; // 기기 시계 오차 허용

/**
 * 오프라인 대기열의 서명 전송.
 * 온라인 서명과 같은 규칙: 마지막 답이 정답이어야만 CheckLog 를 남긴다 (서버가 다시 채점).
 * 응답: 200 저장/중복, 401 로그인 필요(대기 유지), 409 다른 사람 기록(대기 유지), 422 저장 불가(실패 표시)
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, "check:create");
  if (auth.res) return auth.res;
  const body = await parseJson(req, schema);
  if (body.res) return body.res;
  const d = body.data;
  const user = auth.user;

  if (d.userId !== user.id) return apiError(409, "다른 사람이 이 휴대폰에서 남긴 기록입니다. 그 사람이 로그인하면 전송됩니다.");

  const checkedAt = new Date(d.checkedAt);
  const now = Date.now();
  if (checkedAt.getTime() > now + FUTURE_SLACK_MS) return apiError(422, "서명 시각이 올바르지 않습니다. 휴대폰 시계를 확인하세요.");
  if (checkedAt.getTime() < now - MAX_AGE_MS) return apiError(422, "7일이 지난 서명이라 저장할 수 없습니다.");

  const task = await prisma.task.findUnique({ where: { qrToken: d.token }, select: { id: true } });
  if (!task) return apiError(422, "등록되지 않은 작업입니다.");
  // 서명 당시 보고 있던 게시본(현재 게시본 또는 그 사이 보관된 이전 버전)만 인정
  const card = await prisma.safetyCard.findFirst({
    where: { taskId: task.id, version: d.cardVersion, status: { in: ["APPROVED", "ARCHIVED"] } },
    select: { id: true },
  });
  if (!card) return apiError(422, "게시된 적 없는 카드 버전입니다.");

  const quizzes = await prisma.quiz.findMany({ where: { taskId: task.id, id: { in: d.answers.map((a) => a.quizId) } } });
  const byId = new Map(quizzes.map((q) => [q.id, q]));
  if (d.answers.some((a) => !byId.has(a.quizId))) return apiError(422, "확인 문제가 바뀌어 저장할 수 없습니다. 카드를 다시 확인해 주세요.");
  const correct = d.answers.map((a) => byId.get(a.quizId)!.answerIndex === a.picked);
  if (!correct[correct.length - 1]) return apiError(422, "확인 문제를 맞히지 않은 서명은 저장할 수 없습니다.");

  const ua = (await headers()).get("user-agent") ?? "";
  const result = await recordCheck({
    user,
    taskId: task.id,
    cardVersion: d.cardVersion,
    firstTryCorrect: correct[0],
    device: `${summarizeDevice(ua)} (오프라인)`.slice(0, 80),
    checkedAt,
    clientId: d.clientId,
    via: "offline",
  });
  return Response.json({ ok: true, id: result.id, duplicate: result.duplicate });
}
