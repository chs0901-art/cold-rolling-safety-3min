import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient({ datasourceUrl: "file:./test.db" });

export const NEW_PIN = "2580";

export async function typePin(page: Page, pin: string) {
  for (const d of pin) await page.getByRole("button", { name: `숫자 ${d}`, exact: true }).click();
}

/** 직영 로그인. 첫 로그인이면 동의 + 새 PIN 설정까지 마친다. */
export async function loginDirect(page: Page, employeeNo: string, next?: string) {
  if (!page.url().includes("/login")) await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("사번").fill(employeeNo);
  const user = await prisma.user.findUniqueOrThrow({ where: { employeeNo } });
  await typePin(page, user.consentAt ? NEW_PIN : "1234");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  if (page.url().includes("/setup")) {
    await page.getByText("위 내용을 읽었고 동의합니다").click();
    await page.getByRole("button", { name: "다음: 새 PIN 정하기" }).click();
    await typePin(page, NEW_PIN);
    await page.getByRole("button", { name: "다음: 한 번 더 입력" }).click();
    await typePin(page, NEW_PIN);
    await page.getByRole("button", { name: "저장하고 시작하기" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/setup"));
  }
}

/** 안전카드의 핵심 위험 3개를 모두 확인하고 확인 문제 화면으로 */
export async function checkRisksAndOpenQuiz(page: Page) {
  const buttons = page.getByRole("button", { name: "이 위험을 확인했습니다" });
  await expect(buttons).toHaveCount(3);
  for (let i = 0; i < 3; i++) await buttons.first().click();
  await page.getByRole("link", { name: /확인 문제 풀기/ }).click();
  await page.waitForURL(/\/quiz/);
}

/** 지금 화면에 나온 문제를 DB 에서 찾아 정답·오답 보기 글자를 돌려준다 */
export async function currentQuiz(page: Page, taskId: string) {
  const quizzes = await prisma.quiz.findMany({ where: { taskId } });
  for (const q of quizzes) {
    if (await page.getByText(q.question, { exact: true }).isVisible()) {
      const options: string[] = JSON.parse(q.options);
      return {
        id: q.id,
        correct: options[q.answerIndex],
        wrong: options.find((_, i) => i !== q.answerIndex)!,
      };
    }
  }
  throw new Error("화면의 확인 문제를 DB 에서 찾지 못했습니다");
}
