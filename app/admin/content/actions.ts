"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getScope, taskWhere } from "@/lib/scope";
import { actionUser, NO_PERMISSION } from "@/lib/admin/guard";
import { parseJsonArray } from "@/lib/types";
import { caseSchema, cardReadySchema, cardSchema, MIN_QUIZ, quizSchema, taskSchema } from "@/lib/admin/content";

export type FormState = { error?: string; ok?: string };

const idSchema = z.string().min(1).max(64);

function firstIssue(e: z.ZodError): string {
  const i = e.issues[0];
  return i?.message ?? "입력값을 확인해 주세요.";
}

function parsePayload(fd: FormData): unknown {
  try {
    return JSON.parse(String(fd.get("payload") ?? ""));
  } catch {
    return undefined;
  }
}

function revalidateTask(taskId: string) {
  revalidatePath("/admin/content");
  revalidatePath(`/admin/content/${taskId}`, "layout");
  revalidatePath("/", "layout"); // 작업자 화면의 카드·홈도 새로 그린다
}

/* ───────────── 작업 ───────────── */

/** 작업 만들기·고치기 (안전관리자) */
export async function saveTask(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("content:edit");
  if (!user) return { error: NO_PERMISSION };
  const parsed = taskSchema.safeParse({
    name: fd.get("name"),
    process: fd.get("process"),
    equipment: fd.get("equipment"),
    riskLevel: fd.get("riskLevel"),
    published: fd.get("published") === "on",
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const rawId = fd.get("id");

  if (rawId) {
    const id = idSchema.safeParse(rawId);
    if (!id.success) return { error: "잘못된 요청입니다." };
    const before = await prisma.task.findUnique({ where: { id: id.data } });
    if (!before) return { error: "작업을 찾을 수 없습니다." };
    await prisma.$transaction(async (tx) => {
      await tx.task.update({ where: { id: id.data }, data: parsed.data });
      await audit(
        user,
        "task.update",
        "Task",
        id.data,
        { before: { name: before.name, process: before.process, equipment: before.equipment, riskLevel: before.riskLevel, published: before.published }, after: parsed.data },
        tx,
      );
    });
    revalidateTask(id.data);
    return { ok: "저장했습니다." };
  }

  const task = await prisma.$transaction(async (tx) => {
    const t = await tx.task.create({ data: { ...parsed.data, qrToken: randomBytes(24).toString("base64url") } });
    await audit(user, "task.create", "Task", t.id, parsed.data, tx);
    return t;
  });
  revalidatePath("/admin/content");
  redirect(`/admin/content/${task.id}/card`);
}

/* ───────────── 안전카드 ─────────────
 * 흐름: 임시저장(DRAFT) → 검수 요청(REVIEW) → 승인·게시(APPROVED, 이전 게시본은 ARCHIVED)
 * 작업마다 작성 중(DRAFT/REVIEW) 카드는 하나만 둔다.
 */

async function workingCard(taskId: string) {
  return prisma.safetyCard.findFirst({ where: { taskId, status: { in: ["DRAFT", "REVIEW"] } }, orderBy: { version: "desc" } });
}

/** 새 개정판 만들기: 현재 게시본(없으면 빈 카드)을 복사해 다음 버전 임시저장본을 만든다 */
export async function startRevision(fd: FormData): Promise<void> {
  const user = await actionUser("content:edit");
  const taskId = idSchema.safeParse(fd.get("taskId"));
  if (!user || !taskId.success) return;
  const task = await prisma.task.findUnique({ where: { id: taskId.data }, select: { id: true } });
  if (!task || (await workingCard(task.id))) return;

  await prisma.$transaction(async (tx) => {
    const latest = await tx.safetyCard.findFirst({ where: { taskId: task.id }, orderBy: { version: "desc" } });
    const published = await tx.safetyCard.findFirst({ where: { taskId: task.id, status: "APPROVED" }, orderBy: { version: "desc" } });
    const version = (latest?.version ?? 0) + 1;
    const card = await tx.safetyCard.create({
      data: {
        taskId: task.id,
        version,
        keyRisks: published?.keyRisks ?? "[]",
        ppe: published?.ppe ?? "[]",
        preActions: published?.preActions ?? "[]",
        steps: published?.steps ?? "[]",
        prohibited: published?.prohibited ?? "[]",
        status: "DRAFT",
      },
    });
    await audit(user, "card.draft", "SafetyCard", card.id, { taskId: task.id, version, from: published?.version ?? null, kind: "new-revision" }, tx);
  });
  revalidateTask(task.id);
}

/** 임시저장 (intent=review 면 저장 후 검수 요청까지) */
export async function saveCard(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("content:edit");
  if (!user) return { error: NO_PERMISSION };
  const cardId = idSchema.safeParse(fd.get("cardId"));
  if (!cardId.success) return { error: "잘못된 요청입니다." };
  const parsed = cardSchema.safeParse(parsePayload(fd));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const intent = fd.get("intent") === "review" ? "review" : "save";
  if (intent === "review") {
    const ready = cardReadySchema.safeParse(parsed.data);
    if (!ready.success) return { error: `검수 요청 전 확인: ${firstIssue(ready.error)}` };
  }

  const card = await prisma.safetyCard.findUnique({ where: { id: cardId.data } });
  if (!card || card.status !== "DRAFT") return { error: "임시저장 상태의 카드만 고칠 수 있습니다. 화면을 새로고침해 주세요." };

  const d = parsed.data;
  try {
  await prisma.$transaction(async (tx) => {
    const res = await tx.safetyCard.updateMany({
      where: { id: card.id, status: "DRAFT" },
      data: {
        keyRisks: JSON.stringify(d.keyRisks),
        ppe: JSON.stringify(d.ppe),
        preActions: JSON.stringify(d.preActions),
        steps: JSON.stringify(d.steps),
        prohibited: JSON.stringify(d.prohibited),
        ...(intent === "review" ? { status: "REVIEW" } : {}),
      },
    });
    if (res.count !== 1) throw new Error("conflict");
    await audit(user, "card.draft", "SafetyCard", card.id, { taskId: card.taskId, version: card.version, content: d }, tx);
    if (intent === "review") await audit(user, "card.review", "SafetyCard", card.id, { taskId: card.taskId, version: card.version }, tx);
  });
  } catch {
    return { error: "다른 사람이 먼저 상태를 바꿨습니다. 화면을 새로고침해 주세요." };
  }
  revalidateTask(card.taskId);
  return { ok: intent === "review" ? "검수를 요청했습니다." : "임시저장했습니다." };
}

/** 검수 중인 카드를 다시 임시저장으로 (고칠 내용이 있을 때) */
export async function returnToDraft(fd: FormData): Promise<void> {
  const user = await actionUser("content:edit");
  const cardId = idSchema.safeParse(fd.get("cardId"));
  if (!user || !cardId.success) return;
  const card = await prisma.safetyCard.findUnique({ where: { id: cardId.data } });
  if (!card || card.status !== "REVIEW") return;
  await prisma.$transaction(async (tx) => {
    const res = await tx.safetyCard.updateMany({ where: { id: card.id, status: "REVIEW" }, data: { status: "DRAFT" } });
    if (res.count !== 1) return;
    await audit(user, "card.draft", "SafetyCard", card.id, { taskId: card.taskId, version: card.version, kind: "returned-to-draft" }, tx);
  });
  revalidateTask(card.taskId);
}

/** 승인·게시: 검수 중 카드를 게시하고, 같은 작업의 이전 게시본은 보관(ARCHIVED)한다 */
export async function approveCard(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("card:approve");
  if (!user) return { error: NO_PERMISSION };
  const cardId = idSchema.safeParse(fd.get("cardId"));
  if (!cardId.success) return { error: "잘못된 요청입니다." };
  const card = await prisma.safetyCard.findUnique({ where: { id: cardId.data } });
  if (!card || card.status !== "REVIEW") return { error: "검수 요청된 카드만 승인할 수 있습니다." };

  const check = cardReadySchema.safeParse({
    keyRisks: parseJsonArray(card.keyRisks),
    ppe: parseJsonArray(card.ppe),
    preActions: parseJsonArray(card.preActions),
    steps: parseJsonArray(card.steps),
    prohibited: parseJsonArray(card.prohibited),
  });
  if (!check.success) return { error: `카드 내용이 덜 채워졌습니다: ${firstIssue(check.error)}` };
  const quizCount = await prisma.quiz.count({ where: { taskId: card.taskId } });
  if (quizCount < MIN_QUIZ) return { error: `확인 문제를 ${MIN_QUIZ}개 이상 만든 뒤 승인해 주세요. (현재 ${quizCount}개)` };

  try {
    await prisma.$transaction(async (tx) => {
      const res = await tx.safetyCard.updateMany({
        where: { id: card.id, status: "REVIEW" },
        data: { status: "APPROVED", approvedBy: user.id, revisedAt: new Date() },
      });
      if (res.count !== 1) throw new Error("conflict");
      const archived = await tx.safetyCard.updateMany({
        where: { taskId: card.taskId, status: "APPROVED", id: { not: card.id } },
        data: { status: "ARCHIVED" },
      });
      await audit(user, "card.approve", "SafetyCard", card.id, { taskId: card.taskId, version: card.version, archivedCount: archived.count }, tx);
    });
  } catch {
    return { error: "다른 사람이 먼저 상태를 바꿨습니다. 화면을 새로고침해 주세요." };
  }
  revalidateTask(card.taskId);
  return { ok: `v${card.version} 을 게시했습니다. 작업자 화면에 바로 반영됩니다.` };
}

const commentSchema = z.object({ cardId: idSchema, content: z.string().trim().min(2, "의견을 2자 이상 적어 주세요.").max(500) });

/** 검수 의견 (관리감독자·안전관리자). 관리감독자는 자기 공정 작업에만 */
export async function addCardComment(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("card:comment");
  if (!user) return { error: NO_PERMISSION };
  const parsed = commentSchema.safeParse({ cardId: fd.get("cardId"), content: fd.get("content") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const card = await prisma.safetyCard.findFirst({
    where: { id: parsed.data.cardId, task: taskWhere(getScope(user)) },
    select: { id: true, taskId: true, version: true },
  });
  if (!card) return { error: "카드를 찾을 수 없거나 권한이 없습니다." };
  await prisma.$transaction(async (tx) => {
    const c = await tx.cardComment.create({ data: { cardId: card.id, userId: user.id, content: parsed.data.content } });
    await audit(user, "card.comment", "SafetyCard", card.id, { commentId: c.id, version: card.version, content: parsed.data.content }, tx);
  });
  revalidatePath(`/admin/content/${card.taskId}/card`);
  return { ok: "의견을 남겼습니다." };
}

/* ───────────── 확인 문제 ───────────── */

/** 확인 문제 2~3개를 한 번에 저장 (기존 문제를 바꿔 끼운다) */
export async function saveQuizzes(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("content:edit");
  if (!user) return { error: NO_PERMISSION };
  const taskId = idSchema.safeParse(fd.get("taskId"));
  if (!taskId.success) return { error: "잘못된 요청입니다." };
  const parsed = quizSchema.safeParse(parsePayload(fd));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const task = await prisma.task.findUnique({ where: { id: taskId.data }, select: { id: true } });
  if (!task) return { error: "작업을 찾을 수 없습니다." };

  await prisma.$transaction(async (tx) => {
    const before = await tx.quiz.findMany({ where: { taskId: task.id }, select: { question: true, options: true, answerIndex: true } });
    await tx.quiz.deleteMany({ where: { taskId: task.id } });
    for (const q of parsed.data) {
      await tx.quiz.create({
        data: { taskId: task.id, question: q.question, options: JSON.stringify(q.options), answerIndex: q.answerIndex, explanation: q.explanation },
      });
    }
    await audit(user, "quiz.update", "Task", task.id, { before, after: parsed.data }, tx);
  });
  revalidateTask(task.id);
  return { ok: "확인 문제를 저장했습니다." };
}

/* ───────────── 사고 사례 ───────────── */

function caseFrom(fd: FormData) {
  return caseSchema.safeParse({
    occurredAt: fd.get("occurredAt"),
    type: fd.get("type"),
    what: fd.get("what"),
    cause: fd.get("cause"),
    action: fd.get("action"),
    photoUrl: fd.get("photoUrl") ?? "",
  });
}

export async function saveCase(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await actionUser("content:edit");
  if (!user) return { error: NO_PERMISSION };
  const taskId = idSchema.safeParse(fd.get("taskId"));
  if (!taskId.success) return { error: "잘못된 요청입니다." };
  const parsed = caseFrom(fd);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { occurredAt, photoUrl, ...rest } = parsed.data;
  const data = { ...rest, occurredAt: new Date(`${occurredAt}T09:00:00+09:00`), photoUrl: photoUrl || null };
  if (data.occurredAt.getTime() > Date.now()) return { error: "발생일이 오늘보다 뒤입니다." };

  const rawId = fd.get("id");
  if (rawId) {
    const id = idSchema.safeParse(rawId);
    if (!id.success) return { error: "잘못된 요청입니다." };
    const before = await prisma.case.findFirst({ where: { id: id.data, taskId: taskId.data } });
    if (!before) return { error: "사례를 찾을 수 없습니다." };
    await prisma.$transaction(async (tx) => {
      await tx.case.update({ where: { id: before.id }, data });
      await audit(user, "case.update", "Case", before.id, { taskId: taskId.data, before: { ...before, occurredAt: before.occurredAt.toISOString() }, after: parsed.data }, tx);
    });
    revalidateTask(taskId.data);
    return { ok: "사례를 고쳤습니다." };
  }

  const task = await prisma.task.findUnique({ where: { id: taskId.data }, select: { id: true } });
  if (!task) return { error: "작업을 찾을 수 없습니다." };
  await prisma.$transaction(async (tx) => {
    const c = await tx.case.create({ data: { ...data, taskId: task.id } });
    await audit(user, "case.create", "Case", c.id, { taskId: task.id, ...parsed.data }, tx);
  });
  revalidateTask(task.id);
  return { ok: "사례를 추가했습니다." };
}

export async function deleteCase(fd: FormData): Promise<void> {
  const user = await actionUser("content:edit");
  const id = idSchema.safeParse(fd.get("id"));
  if (!user || !id.success) return;
  const before = await prisma.case.findUnique({ where: { id: id.data } });
  if (!before) return;
  await prisma.$transaction(async (tx) => {
    await tx.case.delete({ where: { id: before.id } });
    await audit(user, "case.delete", "Case", before.id, { taskId: before.taskId, before: { ...before, occurredAt: before.occurredAt.toISOString() } }, tx);
  });
  revalidateTask(before.taskId);
}
