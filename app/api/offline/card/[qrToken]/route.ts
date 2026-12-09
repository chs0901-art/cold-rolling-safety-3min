import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiError, requireApiUser } from "@/lib/api";
import { getTaskByToken } from "@/lib/tasks";
import { parseJsonArray } from "@/lib/types";

/**
 * 오프라인 보관용 안전카드 묶음 (카드 + 확인 문제 + 사고사례 요약).
 * 전파가 없을 때 확인 문제를 기기에서 채점해야 하므로 정답 번호가 포함된다.
 * 서명은 전송 시 서버가 같은 정답으로 다시 검사한다 (/api/sync/check).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ qrToken: string }> }) {
  const auth = await requireApiUser(req, "card:view");
  if (auth.res) return auth.res;
  const { qrToken } = await params;
  const data = await getTaskByToken(qrToken);
  if (!data) return apiError(404, "등록되지 않은 작업입니다.");

  const [quizzes, cases] = await Promise.all([
    prisma.quiz.findMany({ where: { taskId: data.task.id }, select: { id: true, question: true, options: true, answerIndex: true, explanation: true } }),
    prisma.case.findMany({
      where: { taskId: data.task.id },
      orderBy: { occurredAt: "desc" },
      take: 3,
      select: { occurredAt: true, type: true, what: true, cause: true, action: true, photoUrl: true },
    }),
  ]);

  return Response.json(
    {
      token: qrToken,
      userId: auth.user.id,
      userName: auth.user.name,
      savedAt: new Date().toISOString(),
      task: { name: data.task.name, process: data.task.process, equipment: data.task.equipment, riskLevel: data.task.riskLevel },
      card: { ...data.card, revisedAt: data.card.revisedAt.toISOString() },
      quizzes: quizzes.map((q) => ({ ...q, options: parseJsonArray<string>(q.options) })),
      cases: cases.map((c) => ({ ...c, occurredAt: c.occurredAt.toISOString() })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
