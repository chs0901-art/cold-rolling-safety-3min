"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { getTaskByToken } from "@/lib/tasks";
import { clearAttempt, readAttempt, sameAttempt } from "@/lib/attempt";
import { recordCheck, summarizeDevice } from "@/lib/checks";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

async function loadUserAndTask(token: string) {
  const t = tokenSchema.safeParse(token);
  const user = await getCurrentUser();
  if (!user || !user.consentAt) redirect(`/login?next=${encodeURIComponent(t.success ? `/t/${token}` : "/")}`);
  const data = t.success ? await getTaskByToken(token) : null;
  return { user, data };
}

// ───────── "내용이 현장과 다릅니다" ─────────
export type FeedbackState = { ok?: boolean; error?: string };
const feedbackSchema = z.string().trim().min(2, "어떤 점이 다른지 한 줄로 적어 주세요.").max(200, "200자 안으로 적어 주세요.");

export async function sendCardFeedback(token: string, _prev: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const { user, data } = await loadUserAndTask(token);
  if (!data) return { error: "등록되지 않은 작업입니다." };
  const content = feedbackSchema.safeParse(formData.get("content") ?? "");
  if (!content.success) return { error: content.error.issues[0].message };
  await prisma.cardFeedback.create({
    data: { taskId: data.task.id, cardVersion: data.card.version, userId: user.id, content: content.data },
  });
  return { ok: true };
}

// 확인 문제 채점은 quiz/answer/route.ts (라우트 핸들러) 에 있다.

// ───────── 서명 (정답 확인된 진행 상태가 있어야만 CheckLog 저장) ─────────
export type SignState = { error?: string };

export async function signCheck(token: string, _prev: SignState, _formData: FormData): Promise<SignState> {
  const { user, data } = await loadUserAndTask(token);
  if (!data) return { error: "등록되지 않은 작업입니다." };

  const attempt = await readAttempt();
  if (!sameAttempt(attempt, user.id, data.task.id, data.card.version) || !attempt.passed) {
    return { error: "확인 문제를 맞혀야 서명할 수 있습니다. 안전카드부터 다시 확인하세요." };
  }

  const ua = (await headers()).get("user-agent") ?? "";
  const result = await recordCheck({
    user,
    taskId: data.task.id,
    cardVersion: data.card.version,
    firstTryCorrect: attempt.first === true,
    device: summarizeDevice(ua),
    via: "online",
  });
  await clearAttempt();
  redirect(`/t/${token}/done?id=${result.id}${result.duplicate ? "&dup=1" : ""}`);
}
