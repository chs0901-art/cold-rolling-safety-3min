import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/current-user";
import { getTaskByToken } from "@/lib/tasks";
import { readAttempt, sameAttempt } from "@/lib/attempt";
import { pickQuiz, shuffleOptions } from "@/lib/quiz";
import { parseJsonArray } from "@/lib/types";
import InvalidQr from "@/components/InvalidQr";
import QuizClient from "./QuizClient";

export const metadata = { title: "확인 문제 · 냉연 안전 3분" };

type Props = { params: Promise<{ qrToken: string }>; searchParams: Promise<{ retry?: string }> };

/** W-04 확인 문제 — 문제 1개를 무작위로, 보기 3개는 섞어서 */
export default async function QuizPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const { qrToken } = await params;
  const retry = (await searchParams).retry === "1";
  const data = await getTaskByToken(qrToken);
  if (!data) return <InvalidQr />;

  const quizzes = await prisma.quiz.findMany({
    where: { taskId: data.task.id },
    select: { id: true, question: true, options: true },
    orderBy: { id: "asc" },
  });

  // 다시 풀 때는 이번 진입에서 아직 안 낸 문제를 우선 낸다
  const attempt = await readAttempt();
  const tried = retry && sameAttempt(attempt, user.id, data.task.id, data.card.version) ? attempt.tried : [];
  const quiz = pickQuiz(quizzes, tried);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-4 pb-10 pt-3">
      <Link href={`/t/${qrToken}${retry ? "?retry=1" : ""}`} className="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">
        ← 안전카드
      </Link>
      <p className="text-label text-text-sub">{data.task.name}</p>
      <h1 className="text-title">확인 문제</h1>
      {quiz ? (
        <QuizClient
          key={quiz.id}
          token={qrToken}
          quizId={quiz.id}
          question={quiz.question}
          options={shuffleOptions(parseJsonArray<string>(quiz.options))}
          retry={retry}
          userName={user.name}
        />
      ) : (
        <p role="alert" className="rounded-md border-2 border-danger bg-danger-bg p-4 text-body font-semibold text-danger-text">
          ⚠ 이 작업에 등록된 확인 문제가 없어 서명할 수 없습니다. 관리감독자에게 알려 주세요.
        </p>
      )}
    </main>
  );
}
