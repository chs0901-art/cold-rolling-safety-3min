// Netlify 배포 묶음 만들기: node demo/build-netlify.mjs
// 체험판 HTML 을 다시 만든 뒤, Netlify 에 그대로 올릴 수 있는 폴더(deploy/netlify)와 zip 을 만든다.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";

const root = decodeURIComponent(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const p = (...a) => join(root, ...a);

execSync(`node "${p("demo/build.mjs")}"`, { stdio: "inherit", cwd: root });

const out = p("deploy/netlify");
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "icons"), { recursive: true });

// index.html — 홈 화면 추가용 manifest·아이콘 연결을 더한다
const html = readFileSync(p("냉연안전3분_체험판.html"), "utf8").replace(
  "</title>",
  `</title>
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="robots" content="noindex, nofollow">`,
);
writeFileSync(join(out, "index.html"), html);

for (const f of ["icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png"]) copyFileSync(p("public/icons", f), join(out, "icons", f));

writeFileSync(
  join(out, "manifest.webmanifest"),
  JSON.stringify(
    {
      name: "냉연 안전 3분 (체험판)",
      short_name: "안전 3분",
      lang: "ko",
      start_url: "/",
      display: "standalone",
      background_color: "#F5F6F8",
      theme_color: "#1F2A44",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    null,
    2,
  ),
);

// netlify.toml — 빌드 없이 이 폴더를 그대로 게시. 보안 헤더와 검색 제외.
writeFileSync(
  join(out, "netlify.toml"),
  `# 냉연 안전 3분 — 체험판 (정적 사이트, 빌드 과정 없음)
[build]
  publish = "."
  command = ""

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
    X-Robots-Tag = "noindex, nofollow"
    Content-Security-Policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

[[headers]]
  for = "/index.html"
  [headers.values]
    Cache-Control = "no-cache"

[[headers]]
  for = "/icons/*"
  [headers.values]
    Cache-Control = "public, max-age=604800"
`,
);

writeFileSync(join(out, "robots.txt"), "User-agent: *\nDisallow: /\n");

// zip (Windows PowerShell)
const zip = p("냉연안전3분_netlify.zip");
rmSync(zip, { force: true });
// Compress-Archive(PowerShell 5) 는 폴더 구분자를 "\" 로 넣어 리눅스 서버에서 깨지므로 "/" 로 직접 넣는다
const ps = `
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$src = '${out}'
$z = [IO.Compression.ZipFile]::Open('${zip}', 'Create')
Get-ChildItem -LiteralPath $src -Recurse -File | ForEach-Object {
  $name = $_.FullName.Substring($src.Length + 1).Replace('\\', '/')
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $_.FullName, $name) | Out-Null
}
$z.Dispose()`;
const psFile = join(out, "..", "zip.ps1");
writeFileSync(psFile, "﻿" + ps);
execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psFile}"`, { stdio: "inherit" });
rmSync(psFile);
console.log(`완료: ${zip}`);
