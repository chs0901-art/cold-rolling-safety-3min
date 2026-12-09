import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { can } from "@/lib/auth";
import { getScope, taskWhere } from "@/lib/scope";
import { CARD_STATUS_LABEL, parseJsonArray, type CardStatus, type CardStep } from "@/lib/types";
import { formatKST } from "@/lib/date";
import { userNames } from "@/lib/admin/names";
import { Notice, smallBtn } from "@/components/admin/ui";
import { TaskHeader } from "@/components/admin/TaskTabs";
import { CardPreview } from "@/components/admin/CardPreview";
import { CardEditor } from "@/components/admin/CardEditor";
import { ApproveForm, CommentForm } from "@/components/admin/CardReviewForms";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { returnToDraft, startRevision } from "../../actions";

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-disabled text-text",
  REVIEW: "bg-caution text-text",
  APPROVED: "bg-safe text-white",
  ARCHIVED: "bg-bg text-text-sub border border-border-soft",
};

/** 안전카드 편집·검수·승인·이력 */
export default async function CardPage({ params }: { params: Promise<{ taskId: string }> }) {
  const user = await requirePermission("content:view");
  if (!user) return <Notice tone="error">안전카드를 볼 권한이 없습니다.</Notice>;
  const { taskId } = await params;
  const task = await prisma.task.findFirst({ where: { id: taskId.slice(0, 64), ...taskWhere(getScope(user)) } });
  if (!task) return <Notice tone="error">작업을 찾을 수 없거나 볼 권한이 없습니다.</Notice>;

  const canEdit = can(user.role, "content:edit");
  const canApprove = can(user.role, "card:approve");
  const canComment = can(user.role, "card:comment");

  const cards = await prisma.safetyCard.findMany({
    where: { taskId: task.id },
    orderBy: { version: "desc" },
    include: { comments: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } } },
  });
  const working = cards.find((c) => c.status === "DRAFT" || c.status === "REVIEW");
  const published = cards.find((c) => c.status === "APPROVED");
  const focus = working ?? published ?? cards[0];
  const approvers = await userNames(cards.map((c) => c.approvedBy));
  const quizCount = await prisma.quiz.count({ where: { taskId: task.id } });

  return (
    <div>
      <TaskHeader task={task} current="card" canEdit={canEdit} />

      <div className="grid gap-6 2xl:grid-cols-3">
        <div className="space-y-6 2xl:col-span-2">
          {/* 현재 상태 */}
          <section className="card space-y-3 p-5">
            <h2 className="text-heading">현재 상태</h2>
            <p className="text-body">
              게시 중: {published ? <b>v{published.version}</b> : <span className="font-bold text-danger-text">없음 (작업자에게 보이지 않음)</span>}
              {published && <span className="text-text-sub"> · {formatKST(published.revisedAt)} 게시</span>}
            </p>
            {working && (
              <p className="text-body">
                작성 중: <b>v{working.version}</b>{" "}
                <span className={`rounded-full px-2 py-0.5 text-caption font-bold ${STATUS_STYLE[working.status]}`}>{CARD_STATUS_LABEL[working.status as CardStatus]}</span>
              </p>
            )}
            {quizCount < 2 && <Notice tone="error">확인 문제가 {quizCount}개입니다. 2개 이상이어야 승인할 수 있습니다.</Notice>}
            {canEdit && !working && (
              <form action={startRevision}>
                <input type="hidden" name="taskId" value={task.id} />
                <SubmitButton className="btn-primary sm:w-auto">{published ? `새 개정판 만들기 (v${published.version} 복사)` : "카드 작성 시작"}</SubmitButton>
              </form>
            )}
          </section>

          {/* 편집 또는 검수 */}
          {working?.status === "DRAFT" && canEdit ? (
            <section className="card p-5">
              <h2 className="mb-4 text-heading">v{working.version} 편집</h2>
              <CardEditor
                cardId={working.id}
                version={working.version}
                initial={{
                  keyRisks: parseJsonArray<string>(working.keyRisks),
                  ppe: parseJsonArray<string>(working.ppe),
                  preActions: parseJsonArray<string>(working.preActions),
                  steps: parseJsonArray<CardStep>(working.steps),
                  prohibited: parseJsonArray<string>(working.prohibited),
                }}
              />
            </section>
          ) : focus ? (
            <section className="card p-5">
              <h2 className="mb-4 text-heading">
                v{focus.version} 내용 <span className="text-caption text-text-sub">({CARD_STATUS_LABEL[focus.status as CardStatus]})</span>
              </h2>
              <CardPreview card={focus} />
              {focus.status === "REVIEW" && (canApprove || canEdit) && (
                <div className="mt-6 flex flex-wrap items-start gap-4 border-t border-border-soft pt-4">
                  {canApprove && <ApproveForm cardId={focus.id} version={focus.version} />}
                  {canEdit && (
                    <form action={returnToDraft}>
                      <input type="hidden" name="cardId" value={focus.id} />
                      <SubmitButton className={smallBtn}>다시 고치기 (임시저장으로)</SubmitButton>
                    </form>
                  )}
                </div>
              )}
            </section>
          ) : (
            <p className="card p-5 text-text-sub">아직 카드가 없습니다.</p>
          )}
        </div>

        <aside className="space-y-6">
          {/* 검수 의견 */}
          {focus && (
            <section className="card space-y-3 p-5">
              <h2 className="text-heading">v{focus.version} 검수 의견</h2>
              {focus.comments.length === 0 ? (
                <p className="text-caption text-text-sub">아직 의견이 없습니다.</p>
              ) : (
                <ul className="space-y-2">
                  {focus.comments.map((c) => (
                    <li key={c.id} className="rounded-md bg-bg p-3">
                      <p className="text-caption text-text-sub">
                        {c.user.name} · {formatKST(c.createdAt)}
                      </p>
                      <p className="whitespace-pre-wrap text-body">{c.content}</p>
                    </li>
                  ))}
                </ul>
              )}
              {canComment && focus.status !== "ARCHIVED" && <CommentForm cardId={focus.id} />}
            </section>
          )}

          {/* 이력 */}
          <section className="card p-5">
            <h2 className="mb-3 text-heading">버전 이력</h2>
            {cards.length === 0 ? (
              <p className="text-caption text-text-sub">없음</p>
            ) : (
              <ul className="space-y-2">
                {cards.map((c) => (
                  <li key={c.id}>
                    <details className="rounded-md border border-border-soft p-3">
                      <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                        <b>v{c.version}</b>
                        <span className={`rounded-full px-2 py-0.5 text-caption font-bold ${STATUS_STYLE[c.status]}`}>{CARD_STATUS_LABEL[c.status as CardStatus] ?? c.status}</span>
                        <span className="text-caption text-text-sub">
                          {formatKST(c.revisedAt)}
                          {c.approvedBy && ` · 승인 ${approvers.get(c.approvedBy) ?? "-"}`}
                        </span>
                      </summary>
                      <div className="mt-3">
                        <CardPreview card={c} />
                        {c.comments.length > 0 && <p className="mt-2 text-caption text-text-sub">검수 의견 {c.comments.length}건</p>}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
