// 체험판 HTML 한 파일 만들기: node demo/build.mjs
// - 작업 데이터는 prisma/seed.ts 의 TASKS 를 그대로 가져온다 (가상 데이터)
// - CSS 는 앱과 같은 tailwind 설정으로 만든다
// - QR 생성기(qrcode, MIT)를 함께 묶는다. 외부 스크립트는 넣지 않는다.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const p = (...a) => join(decodeURIComponent(root), ...a);
const tmp = mkdtempSync(join(tmpdir(), "ns3demo-"));

// 1) 시드 작업 데이터
const seed = readFileSync(p("prisma/seed.ts"), "utf8");
const from = seed.indexOf("const TASKS: TaskSeed[] = ");
const to = seed.indexOf("\n];\n", from);
const tasks = new Function("return " + seed.slice(from + "const TASKS: TaskSeed[] = ".length, to + 2))();

// 2) 이미지 (placeholder SVG → data URI)
const uri = (f) => "data:image/svg+xml;base64," + readFileSync(p("public/images/placeholder", f)).toString("base64");
const images = { step: uri("step.svg"), case: uri("case.svg") };
const icon = "data:image/png;base64," + readFileSync(p("public/icons/icon-192.png")).toString("base64");

// 3) CSS
const cfg = join(tmp, "tw.config.cjs");
const base = readFileSync(p("tailwind.config.ts"), "utf8").replace(/^import.*$/m, "").replace("const config: Config =", "module.exports =").replace(/export default config;?/, "");
writeFileSync(cfg, base.replace(/content:\s*\[[^\]]*\]/, `content: [${JSON.stringify(p("demo/app.js"))}]`));
execSync(`npx tailwindcss -c "${cfg}" -i "${p("demo/input.css")}" -o "${join(tmp, "out.css")}" --minify`, { stdio: "inherit", cwd: p(".") });
const css = readFileSync(join(tmp, "out.css"), "utf8");

// 4) QR 생성기
writeFileSync(join(tmp, "qr.js"), `import QRCode from ${JSON.stringify(p("node_modules/qrcode/lib/browser.js").split("\\").join("/"))}; window.QRCode = QRCode;`);
execSync(`npx esbuild "${join(tmp, "qr.js")}" --bundle --minify --format=iife --platform=browser --outfile="${join(tmp, "qr.min.js")}"`, { stdio: "inherit", cwd: p(".") });
const qr = readFileSync(join(tmp, "qr.min.js"), "utf8");

const app = readFileSync(p("demo/app.js"), "utf8");
const safe = (s) => s.replace(/<\/script/gi, "<\\/script");

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1F2A44">
<title>냉연 안전 3분 — 체험판</title>
<link rel="icon" href="${icon}">
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<div id="toast" class="no-print fixed inset-x-0 top-12 z-50 mx-auto hidden max-w-md px-4"></div>
<noscript><p style="padding:24px;font-size:18px">이 체험판은 자바스크립트를 켜야 동작합니다.</p></noscript>
<script>/*! qrcode (MIT) Copyright (c) 2012 Ryan Day */${safe(qr)}</script>
<script>window.__SEED_TASKS__=${safe(JSON.stringify(tasks))};window.__IMAGES__=${JSON.stringify(images)};</script>
<script>${safe(app)}</script>
</body>
</html>
`;
const out = p("냉연안전3분_체험판.html");
writeFileSync(out, html);
console.log(`완료: ${out} (${Math.round(html.length / 1024)}KB, 작업 ${tasks.length}개)`);
