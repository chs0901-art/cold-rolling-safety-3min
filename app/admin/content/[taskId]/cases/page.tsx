import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { formatDateKST } from "@/lib/date";
import { ymdKST } from "@/lib/admin/filters";
import { dangerBtn, Notice } from "@/components/admin/ui";
import { TaskHeader } from "@/components/admin/TaskTabs";
import { CaseForm } from "@/components/admin/CaseForm";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { deleteCase } from "../../actions";

export default async function CasesPage({ params }: { params: Promise<{ taskId: string }> }) {
  const user = await requirePermission("content:edit");
  if (!user) return <Notice tone="error">사고 사례를 고칠 권한이 없습니다.</Notice>;
  const { taskId } = await params;
  const task = await prisma.task.findUnique({ where: { id: taskId.slice(0, 64) }, include: { cases: { orderBy: { occurredAt: "desc" } } } });
  if (!task) return <Notice tone="error">작업을 찾을 수 없습니다.</Notice>;

  return (
    <div className="max-w-3xl">
      <TaskHeader task={task} current="cases" canEdit />
      <section className="card mb-6 p-5">
        <h2 className="mb-3 text-heading">사례 추가</h2>
        <CaseForm taskId={task.id} />
      </section>
      <h2 className="mb-3 text-heading">등록된 사례 ({task.cases.length})</h2>
      {task.cases.length === 0 && <p className="card p-5 text-text-sub">등록된 사례가 없습니다.</p>}
      <ul className="space-y-3">
        {task.cases.map((c) => (
          <li key={c.id} className="card p-4">
            <details>
              <summary className="cursor-pointer">
                <b>{c.type}</b> · {formatDateKST(c.occurredAt)} — <span className="text-text-sub">{c.what.slice(0, 60)}</span>
              </summary>
              <div className="mt-4 space-y-4">
                <CaseForm
                  taskId={task.id}
                  value={{ id: c.id, occurredAt: ymdKST(c.occurredAt), type: c.type, what: c.what, cause: c.cause, action: c.action, photoUrl: c.photoUrl ?? "" }}
                />
                <form action={deleteCase} className="border-t border-border-soft pt-3">
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton className={dangerBtn} confirm="이 사례를 삭제할까요? 삭제 기록은 감사 기록에 남습니다.">
                    사례 삭제
                  </SubmitButton>
                </form>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
