import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { can } from "@/lib/auth";
import { getFilterOptions } from "@/lib/admin/dashboard";
import { Notice } from "@/components/admin/ui";
import { TaskForm } from "@/components/admin/TaskForm";
import { TaskHeader } from "@/components/admin/TaskTabs";

export default async function TaskEditPage({ params }: { params: Promise<{ taskId: string }> }) {
  const user = await requirePermission("content:edit");
  if (!user) return <Notice tone="error">작업을 고칠 권한이 없습니다.</Notice>;
  const { taskId } = await params;
  const task = await prisma.task.findUnique({ where: { id: taskId.slice(0, 64) } });
  if (!task) return <Notice tone="error">작업을 찾을 수 없습니다.</Notice>;
  const { processes } = await getFilterOptions();
  return (
    <div>
      <TaskHeader task={task} current="info" canEdit />
      <TaskForm task={task} processes={processes} />
      {can(user.role, "qr:print") && (
        <section className="card mt-6 max-w-2xl p-5">
          <h2 className="mb-2 text-heading">QR 라벨</h2>
          <p className="mb-3 text-caption text-text-sub">QR 주소는 바뀌지 않습니다. 카드를 개정해도 라벨을 다시 붙일 필요가 없습니다.</p>
          <a href={`/admin/qr?id=${task.id}`} target="_blank" rel="noreferrer" className="btn-secondary inline-flex w-auto items-center">
            이 작업 QR 라벨 출력
          </a>
        </section>
      )}
    </div>
  );
}
