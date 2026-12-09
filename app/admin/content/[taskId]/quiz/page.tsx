import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { parseJsonArray } from "@/lib/types";
import { Notice } from "@/components/admin/ui";
import { TaskHeader } from "@/components/admin/TaskTabs";
import { QuizEditor } from "@/components/admin/QuizEditor";

export default async function QuizPage({ params }: { params: Promise<{ taskId: string }> }) {
  const user = await requirePermission("content:edit");
  if (!user) return <Notice tone="error">확인 문제를 고칠 권한이 없습니다.</Notice>;
  const { taskId } = await params;
  const task = await prisma.task.findUnique({ where: { id: taskId.slice(0, 64) }, include: { quizzes: { orderBy: { id: "asc" } } } });
  if (!task) return <Notice tone="error">작업을 찾을 수 없습니다.</Notice>;
  const initial = task.quizzes.map((q) => ({
    question: q.question,
    options: parseJsonArray<string>(q.options),
    answerIndex: q.answerIndex,
    explanation: q.explanation,
  }));
  return (
    <div className="max-w-3xl">
      <TaskHeader task={task} current="quiz" canEdit />
      <p className="mb-4 text-caption text-text-sub">
        작업자는 카드를 본 뒤 이 중 한 문제를 풉니다. 맞혀야 서명할 수 있습니다. 저장하면 바로 작업자 화면에 반영됩니다.
      </p>
      <QuizEditor taskId={task.id} initial={initial} />
    </div>
  );
}
