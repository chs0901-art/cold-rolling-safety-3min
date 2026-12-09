import { test, expect, type Page } from "@playwright/test";
import { loginDirect, prisma } from "./helpers";

/**
 * 360px 화면 점검: 작업자 화면의 글자·버튼 크기 기준
 * - 읽는 글자(본문·목록·버튼 글자) 18px 이상. 보조 글자(.text-caption: 날짜·도움말)는 16px 허용
 * - 누르는 것(버튼·링크·입력칸·선택 상자) 높이 56px 이상
 */
async function audit(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = [];
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[aria-hidden='true'], .sr-only");
    };
    const label = (el: Element) => `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 30)}"`;

    // 글자 크기: 글자를 직접 가진 요소만 본다
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      if (!visible(el)) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0);
      if (!own) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      const caption = !!el.closest(".text-caption");
      const min = caption ? 16 : 18;
      if (size < min - 0.1) bad.push(`글자 ${size}px < ${min}px: ${label(el)}`);
    }

    // 누르는 곳 높이
    const targets = document.querySelectorAll("button, a[href], input:not([type=hidden]):not([type=checkbox]):not([type=file]), select, [role=radio], [role=tab]");
    for (const el of Array.from(targets)) {
      if (!visible(el)) continue;
      const h = el.getBoundingClientRect().height;
      if (h < 55.5) bad.push(`버튼 높이 ${Math.round(h)}px < 56px: ${label(el)}`);
    }
    return bad;
  });
}

test("360px 작업자 화면 — 글자 18px · 버튼 56px", async ({ page }) => {
  const task = await prisma.task.findFirstOrThrow({ where: { name: "롤 교체" } });
  const kase = await prisma.case.findFirstOrThrow();
  const problems: Record<string, string[]> = {};

  await page.goto("/login");
  problems["/login"] = await audit(page);

  await loginDirect(page, "100006");
  for (const path of ["/", "/report", "/report?tab=mine", "/cases", `/cases/${kase.id}`, "/me", "/scan", `/t/${task.qrToken}`, `/t/${task.qrToken}/quiz`, "/offline"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    problems[path] = await audit(page);
  }

  const failed = Object.entries(problems).filter(([, v]) => v.length > 0);
  for (const [p, v] of failed) console.log(`\n[${p}]\n  ${v.join("\n  ")}`);
  expect(failed.map(([p, v]) => `${p}: ${v.length}건`)).toEqual([]);
});
