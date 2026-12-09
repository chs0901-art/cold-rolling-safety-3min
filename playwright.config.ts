import { defineConfig, devices } from "@playwright/test";

/**
 * 주요 흐름 테스트. 개발용 DB 를 건드리지 않도록 별도 DB(prisma/test.db)를 만들어 쓴다.
 * 실행: npm run test:e2e   (먼저 npx playwright install chromium 한 번)
 * ※ 같은 폴더에서 npm run dev 가 돌고 있으면 .next 폴더가 겹치므로 끄고 실행한다.
 */
const PORT = 3100;
process.env.DATABASE_URL = "file:./test.db";

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-360",
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } },
    },
  ],
  webServer: {
    // 테스트 DB 를 최신 스키마로 만들고 가상 시드를 넣은 뒤 서버를 켠다
    command: `npx prisma migrate deploy && npx prisma db seed && npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/manifest.webmanifest`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: { DATABASE_URL: "file:./test.db" },
  },
});
