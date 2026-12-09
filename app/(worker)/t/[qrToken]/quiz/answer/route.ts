import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { getTaskByToken } from "@/lib/tasks";
import { readAttempt, sameAttempt, writeAttempt } from "@/lib/attempt";

/**
 * 확인 문제 채점 (정답 판정은 서버에서만).
 * 서버 액션 대신 라우트 핸들러를 쓰는 이유: 서버 액션에서 쿠키를 바꾸면 화면이 다시 그려지며
 * 다른 문제가 뽑히기 때문. 여기서는 JSON 만 돌려주고 화면은 그대로 둔다.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ qrToken: string }> }) {
  // 다른 사이트에서 보낸 요청 차단
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user || !user.consentAt) return NextResponse.json({ error: "다시 로그인해 주세요." }, { status: 401 });

  const { qrToken } = await params;
  const data = await getTaskByToken(qrToken);
  if (!data) return NextResponse.json({ error: "등록되지 않은 작업입니다." }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { quizId?: unknown; choice?: unknown; retry?: unknown } | null;
  const quizId = typeof body?.quizId === "string" ? body.quizId : "";
  const choice = body?.choice;
  const quiz = await prisma.quiz.findFirst({ where: { id: quizId, taskId: data.task.id } });
  if (!quiz || typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 2) {
    return NextResponse.json({ error: "문제를 다시 불러와 주세요." }, { status: 400 });
  }

  // 같은 진입(오답 → 카드 다시 보기 → 재도전)이면 이어 쓰고, 아니면 새 진입으로 시작
  const prev = await readAttempt();
  const attempt =
    body?.retry === true && sameAttempt(prev, user.id, data.task.id, data.card.version) && !prev.passed
      ? prev
      : { uid: user.id, taskId: data.task.id, cardVersion: data.card.version, tried: [] as string[], first: null, passed: false };

  const correct = choice === quiz.answerIndex;
  await writeAttempt({
    ...attempt,
    tried: [...attempt.tried.filter((id) => id !== quiz.id), quiz.id],
    first: attempt.first ?? correct,
    passed: correct,
  });
  return NextResponse.json({ correct, explanation: quiz.explanation });
}
