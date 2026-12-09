import { test, expect } from "@playwright/test";
import { checkRisksAndOpenQuiz, currentQuiz, loginDirect, prisma } from "./helpers";

const TASK_NAME = "롤 교체";

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("로그인 → QR 주소 → 위험 체크 → 오답 → 재시도 → 정답 → 서명 → 현황판 반영", async ({ browser }) => {
  const task = await prisma.task.findFirstOrThrow({ where: { name: TASK_NAME } });

  // ── 관리감독자(산세 A조)가 현황판을 열어 둔다 ──
  const supCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
  const sup = await supCtx.newPage();
  await sup.goto("/admin");
  await loginDirect(sup, "100002", "/admin");
  await expect(sup).toHaveURL(/\/admin$/);
  const row = sup.locator(`tr[data-testid="task-row"][data-task-name="${TASK_NAME}"]`);
  const before = Number(await row.getByTestId("task-count").innerText());

  // ── 작업자: QR 주소로 접속 → 로그인(첫 로그인 설정 포함) → 원래 카드로 돌아옴 ──
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
  await page.goto(`/t/${task.qrToken}`);
  await expect(page).toHaveURL(/\/login\?next=/);
  await loginDirect(page, "100001");
  await expect(page).toHaveURL(new RegExp(`/t/${task.qrToken}$`));
  await expect(page.getByRole("heading", { level: 1, name: TASK_NAME })).toBeVisible();

  // 위험 3개를 다 확인하기 전에는 문제로 넘어갈 수 없다
  await expect(page.getByRole("button", { name: "확인 문제 풀기" })).toBeDisabled();
  await checkRisksAndOpenQuiz(page);

  // ── 1차: 오답 ──
  const q1 = await currentQuiz(page, task.id);
  await page.getByRole("radio").filter({ hasText: q1.wrong }).click();
  await page.getByRole("button", { name: "답 확인" }).click();
  await expect(page.getByText("틀렸습니다")).toBeVisible();
  // 오답 상태에서는 서명 버튼이 없다
  await expect(page.getByRole("button", { name: "확인했습니다" })).toHaveCount(0);
  await page.getByRole("link", { name: "카드 다시 보기" }).click();
  await expect(page).toHaveURL(/retry=1/);

  // ── 재시도: 다른 문제 → 정답 → 서명 ──
  await checkRisksAndOpenQuiz(page);
  const q2 = await currentQuiz(page, task.id);
  expect(q2.id).not.toBe(q1.id);
  await page.getByRole("radio").filter({ hasText: q2.correct }).click();
  await page.getByRole("button", { name: "답 확인" }).click();
  await expect(page.getByText("정답입니다")).toBeVisible();
  await page.getByRole("button", { name: "확인했습니다" }).click();
  await expect(page).toHaveURL(/\/done\?id=/);

  // DB: 첫 시도 오답으로 기록, 감사 기록도 남음
  const user = await prisma.user.findUniqueOrThrow({ where: { employeeNo: "100001" } });
  const log = await prisma.checkLog.findFirstOrThrow({ where: { userId: user.id, taskId: task.id }, orderBy: { checkedAt: "desc" } });
  expect(log.firstTryCorrect).toBe(false);
  expect(await prisma.auditLog.count({ where: { action: "check.sign", targetId: log.id } })).toBe(1);

  // ── 현황판: 새로 고치지 않아도 30초 자동 갱신으로 반영 (1분 안) ──
  await expect(row.getByTestId("task-count")).toHaveText(String(before + 1), { timeout: 45_000 });

  await supCtx.close();
});

test("작업자는 /admin 에 들어갈 수 없다 (화면·API 모두)", async ({ page }) => {
  await loginDirect(page, "100005");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/\?denied=admin/);
  await expect(page.getByText("관리자 화면은 관리감독자·안전관리자만 열 수 있습니다")).toBeVisible();

  // 관리 화면 하위 주소와 내보내기도 막힌다
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/\?denied=admin/);
  const exp = await page.request.get("/admin/export/checks", { maxRedirects: 0 });
  expect([302, 303, 307, 401, 403]).toContain(exp.status());
});

test("정답 없이 서명할 수 없고, 로그인 없이 API 를 쓸 수 없다", async ({ page, request }) => {
  // 로그인 없이 오프라인 동기화 API → 401
  const anon = await request.post("/api/sync/check", { data: {}, headers: { origin: "http://localhost:3100" } });
  expect(anon.status()).toBe(401);

  // 로그인 후, 오답만 낸 서명을 보내면 거부 (서버가 다시 채점)
  await loginDirect(page, "100004");
  const me = await prisma.user.findUniqueOrThrow({ where: { employeeNo: "100004" } });
  const task = await prisma.task.findFirstOrThrow({ where: { name: TASK_NAME }, include: { quizzes: true } });
  const card = await prisma.safetyCard.findFirstOrThrow({ where: { taskId: task.id, status: "APPROVED" } });
  const q = task.quizzes[0];
  const res = await page.request.post("/api/sync/check", {
    headers: { origin: "http://localhost:3100" },
    data: {
      clientId: "00000000-0000-4000-8000-000000000001",
      userId: me.id,
      token: task.qrToken,
      cardVersion: card.version,
      answers: [{ quizId: q.id, picked: (q.answerIndex + 1) % 3 }],
      checkedAt: new Date().toISOString(),
    },
  });
  expect(res.status()).toBe(422);
  expect(await prisma.checkLog.count({ where: { userId: me.id } })).toBe(0);

  // 정답으로 보내면 저장되고, 같은 clientId 로 다시 보내도 한 건만 남는다
  const ok = {
    headers: { origin: "http://localhost:3100" },
    data: {
      clientId: "00000000-0000-4000-8000-000000000002",
      userId: me.id,
      token: task.qrToken,
      cardVersion: card.version,
      answers: [{ quizId: q.id, picked: q.answerIndex }],
      checkedAt: new Date(Date.now() - 10 * 60_000).toISOString(), // 10분 전 오프라인 서명
    },
  };
  expect((await page.request.post("/api/sync/check", ok)).status()).toBe(200);
  const again = await page.request.post("/api/sync/check", ok);
  expect((await again.json()).duplicate).toBe(true);
  const logs = await prisma.checkLog.findMany({ where: { userId: me.id } });
  expect(logs).toHaveLength(1);
  expect(Math.abs(logs[0].checkedAt.getTime() - new Date(ok.data.checkedAt).getTime())).toBeLessThan(1000);
});

test("관리감독자는 사용자 관리·콘텐츠 승인 권한이 없다 (API)", async ({ page }) => {
  await loginDirect(page, "100002", "/admin");
  const tpl = await page.request.get("/admin/users/template");
  expect(tpl.status()).toBe(403);
  // 현황판 확인 기록 내보내기는 자기 공정·조 범위로 내려받을 수 있다
  const exp = await page.request.get("/admin/export/checks");
  expect(exp.status()).toBe(200);
  const csv = await exp.text();
  expect(csv).not.toContain("한교대"); // B조 작업자는 범위 밖
});
