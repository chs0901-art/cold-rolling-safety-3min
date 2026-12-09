/* 냉연 안전 3분 — 체험판 (HTML 파일 하나로 동작)
 * 서버 없이 이 브라우저(localStorage)에만 저장된다. 모든 데이터는 가상 데이터.
 * 실제 앱의 화면 흐름·권한 규칙을 그대로 옮겼다. */
(function () {
  "use strict";
  const SEED_TASKS = window.__SEED_TASKS__;
  const IMG = window.__IMAGES__;
  const KEY = "ns3_demo_v1";
  const DAY = 86400000;

  // ───────── 유틸 ─────────
  const $app = document.getElementById("app");
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const tz = { timeZone: "Asia/Seoul" };
  const fmtTime = (t) => new Intl.DateTimeFormat("ko-KR", { ...tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t));
  const fmtDate = (t) => new Intl.DateTimeFormat("ko-KR", { ...tz, year: "numeric", month: "numeric", day: "numeric" }).format(new Date(t));
  const fmtLong = (t) => new Intl.DateTimeFormat("ko-KR", { ...tz, year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(new Date(t));
  const fmtKST = (t) => new Intl.DateTimeFormat("ko-KR", { ...tz, month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t));
  const ymd = (t) => new Intl.DateTimeFormat("en-CA", { ...tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
  const startOfDay = (ymdStr) => new Date(ymdStr + "T00:00:00+09:00").getTime();
  const todayStart = () => startOfDay(ymd(Date.now()));

  const RISK_LABEL = { HIGH: "고위험", MID: "중위험", LOW: "저위험" };
  const ROLE_LABEL = { WORKER: "작업자", SUPERVISOR: "관리감독자", SAFETY_ADMIN: "안전관리자" };
  const STATUS_LABEL = { ACTIVE: "사용 중", LOCKED: "잠김", INACTIVE: "비활성" };
  const REPORT_TYPE = { HAZARD: "위험 상태", NEAR_MISS: "아차사고" };
  const REPORT_STATUS = { RECEIVED: "접수", IN_PROGRESS: "조치중", DONE: "완료" };
  const CARD_STATUS = { DRAFT: "임시저장", REVIEW: "검수 요청", APPROVED: "게시 중", ARCHIVED: "이전 버전" };
  const CASE_TYPES = ["끼임", "충돌", "추락", "화상", "약품", "기타"];
  const PERMS = {
    WORKER: [],
    SUPERVISOR: ["admin", "dashboard", "export", "report", "content:view", "card:comment"],
    SAFETY_ADMIN: ["admin", "dashboard", "export", "report", "content:view", "card:comment", "content:edit", "card:approve", "qr", "users"],
  };
  const can = (u, p) => !!u && u.status === "ACTIVE" && PERMS[u.role].includes(p);

  // ───────── 데이터 ─────────
  let S = load();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* 손상되면 새로 만든다 */ }
    return seed();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) {
      // 저장소를 막아 둔 브라우저에서는 메모리로만 동작한다 (새로고침하면 처음 상태)
      if (e && e.name === "QuotaExceededError") toast("이 브라우저의 저장 공간이 가득 찼습니다. 사진 수를 줄여 주세요.", "error");
    }
  }
  function audit(action, target, detail) {
    S.audit.push({ id: uid(), at: Date.now(), actor: me()?.name ?? "-", action, target, detail: detail ?? "" });
  }

  function seed() {
    const now = Date.now();
    const users = [
      ["100003", "박안전", "안전보건팀", null, null, null, "SAFETY_ADMIN"],
      ["100001", "김현장", "산세", "A조", null, null, "WORKER"],
      ["100002", "이감독", "산세", "A조", null, null, "SUPERVISOR"],
      [null, "홍길동", "산세", "A조", "OO기공", "5678", "WORKER"],
      ["100004", "최라인", "산세", "A조", null, null, "WORKER"],
      ["100005", "정압연", "산세", "A조", null, null, "WORKER"],
      ["100006", "한교대", "산세", "B조", null, null, "WORKER"],
      ["100007", "오설비", "산세", "B조", null, null, "WORKER"],
    ].map(([no, name, dept, team, company, phone4, role]) => ({
      id: uid(), no, name, dept, team, company, phone4, role, status: "ACTIVE", pin: "1234", failed: 0,
    }));
    const by = (n) => users.find((u) => u.name === n).id;
    const admin = by("박안전");
    const tasks = SEED_TASKS.map((t) => ({
      id: uid(),
      token: uid() + uid(),
      name: t.name,
      process: "산세",
      equipment: t.equipment,
      risk: t.risk,
      published: true,
      cards: [{
        id: uid(),
        version: t.version ?? 1,
        status: "APPROVED",
        revisedAt: now - (t.revisedDaysAgo ?? 60) * DAY,
        keyRisks: [...t.keyRisks], ppe: [...t.ppe], preActions: [...t.preActions],
        steps: t.steps.map((text) => ({ text, photo: IMG.step })),
        prohibited: [...t.prohibited],
        approvedBy: "박안전",
      }],
      quizzes: t.quizzes.map((q) => ({ id: uid(), q: q.q, o: [...q.o], a: q.a, e: q.e })),
      cases: t.cases.map((c) => ({ id: uid(), at: new Date(c.at).getTime(), type: c.type, what: c.what, cause: c.cause, action: c.action, photo: IMG.case })),
    }));
    const T = (n) => tasks.find((t) => t.name === n);
    const ver = (t) => t.cards.find((c) => c.status === "APPROVED").version;
    const hrs = (x) => now - x * 3600000;
    const checks = [];
    const ck = (u, tn, at, first) => checks.push({ id: uid(), userId: by(u), taskId: T(tn).id, ver: ver(T(tn)), at, first, device: "체험판" });
    ck("김현장", "코일 운반 크레인 신호", Math.max(todayStart() + 60000, hrs(0.2)), true);
    checks.push({ id: uid(), userId: by("김현장"), taskId: T("롤 교체").id, ver: 1, at: hrs(26), first: true, device: "체험판" });
    ck("김현장", "산세 탱크 점검", hrs(50), true);
    // 현황판 시연용 오늘 기록 (가상)
    const t0 = todayStart();
    const at = (m) => Math.min(now - 60000, t0 + m * 60000);
    ck("최라인", "산 보충", at(8 * 60 + 5), true);
    ck("최라인", "스트립 통판", at(8 * 60 + 40), false);
    ck("한교대", "스트립 통판", at(8 * 60 + 12), false);
    ck("한교대", "롤 교체", at(9 * 60 + 2), true);
    ck("홍길동", "스트립 통판", at(8 * 60 + 30), true);
    const reports = [
      { id: uid(), userId: by("김현장"), type: "HAZARD", process: "산세", location: "산세 · 산세 탱크 1~3번", content: "2번 탱크 점검 발판 난간 고정 볼트 풀림", photos: [IMG.case], status: "DONE", actionNote: "난간 볼트 4개 교체 및 풀림 방지 와셔 추가", handledBy: "박안전", handledAt: hrs(20), createdAt: hrs(30), anonymous: false },
      { id: uid(), userId: by("김현장"), type: "NEAR_MISS", process: "산세", location: "산세 · 천장 크레인 10t", content: "코일 인양 중 신호 무전이 끊겨 크레인이 늦게 멈춤", photos: [IMG.case], status: "IN_PROGRESS", actionNote: "무전기 배터리 교체 주기 점검 중", handledBy: null, handledAt: null, createdAt: hrs(5), anonymous: false },
      { id: uid(), userId: null, type: "HAZARD", process: "산세", location: "산세 · 스크랩 초퍼 · 스크랩 박스", content: "스크랩 박스 주변 바닥에 기름이 고여 미끄러움", photos: [IMG.case], status: "RECEIVED", actionNote: "", handledBy: null, handledAt: null, createdAt: now - 16 * DAY, anonymous: true },
    ];
    const feedback = [{ id: uid(), taskId: T("스트립 통판").id, userId: by("한교대"), text: "4단계 사진이 실제 설비와 달라요", at: hrs(3) }];
    return { users, tasks, checks, reports, feedback, comments: [], audit: [], session: null, attempts: {} };
  }

  const me = () => S.users.find((u) => u.id === S.session) || null;
  const published = (t) => t.cards.find((c) => c.status === "APPROVED") || null;
  const taskByToken = (tok) => S.tasks.find((t) => t.token === tok);
  const workingCard = (t) => t.cards.find((c) => c.status === "DRAFT" || c.status === "REVIEW") || null;
  const scopeOf = (u) => (u.role === "SAFETY_ADMIN" ? { all: true } : { all: false, process: u.dept, team: u.team });

  // ───────── 공통 조각 ─────────
  const icon = {
    check: '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>',
    chev: '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-6 w-6 shrink-0 text-text-sub" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 6l6 6-6 6"/></svg>',
  };
  const riskBadge = (lv) => {
    const st = lv === "HIGH" ? "border-danger bg-danger-bg text-danger-text" : lv === "MID" ? "border-caution bg-caution-bg text-caution-text" : "border-border-soft bg-bg text-text-sub";
    return `<span class="inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2 py-0.5 text-[1.125rem] font-bold ${st}">${lv === "HIGH" ? '<span aria-hidden="true">⚠</span>' : ""}${RISK_LABEL[lv]}</span>`;
  };
  const doneBadge = () => `<span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-safe px-3 py-1 text-[1.125rem] font-bold text-white">${icon.check}오늘 완료</span>`;
  const statusPill = (s) => {
    const st = s === "DONE" ? "bg-safe text-white" : s === "IN_PROGRESS" ? "bg-caution text-text" : "bg-disabled text-text";
    return `<span class="inline-flex shrink-0 rounded-full px-3 py-0.5 text-caption font-bold ${st}">${REPORT_STATUS[s]}</span>`;
  };
  const notice = (tone, msg) => {
    const st = tone === "error" ? "border-danger bg-danger-bg text-danger-text" : tone === "ok" ? "border-safe bg-safe-bg text-safe-text" : "border-mandatory bg-mandatory-bg text-mandatory-text";
    return `<p role="${tone === "error" ? "alert" : "status"}" class="rounded-md border-2 p-3 text-body font-semibold ${st}">${msg}</p>`;
  };
  const overdue = (r) => r.status !== "DONE" && Date.now() - r.createdAt > 14 * DAY;
  const overdueMark = '<span class="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-danger bg-danger-bg px-2 py-0.5 text-caption font-bold text-danger-text"><span aria-hidden="true">⚠</span>14일 경과</span>';

  let flash = null;
  function toast(msg, tone = "ok") {
    const el = document.getElementById("toast");
    el.innerHTML = notice(tone, h(msg));
    el.classList.remove("hidden");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.add("hidden"), 3500);
  }

  const demoBar = () => `
    <div class="no-print flex flex-wrap items-center gap-2 bg-text px-3 py-2 text-caption text-white">
      <b>체험판</b><span class="opacity-80">서버 없이 이 브라우저에만 저장됩니다 · 모든 데이터는 가상</span>
      <button data-act="demo-reset" class="ml-auto rounded border border-white/60 px-2 py-0.5">처음 상태로</button>
    </div>`;

  // ───────── 라우터 ─────────
  const routes = [];
  const route = (re, fn) => routes.push([re, fn]);
  function go(path) { location.hash = "#" + path; }
  function render() {
    const path = location.hash.slice(1) || "/";
    const [p, qs] = path.split("?");
    const q = Object.fromEntries(new URLSearchParams(qs || ""));
    const u = me();
    if (!u && p !== "/login") return go("/login?next=" + encodeURIComponent(path));
    for (const [re, fn] of routes) {
      const m = p.match(re);
      if (m) {
        const html = fn(q, ...m.slice(1).map(decodeURIComponent));
        if (html != null) {
          $app.innerHTML = demoBar() + html;
          window.scrollTo(0, 0);
          after.forEach((f) => f());
          after = [];
        }
        return;
      }
    }
    $app.innerHTML = demoBar() + `<main class="mx-auto max-w-md p-6">${notice("error", "없는 화면입니다.")}<a href="#/" class="btn-secondary mt-4 flex items-center justify-center">홈으로</a></main>`;
  }
  let after = [];
  window.addEventListener("hashchange", render);

  // ───────── 작업자 화면 ─────────
  const bottomNav = (active) => {
    const items = [
      ["/", "홈", '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
      ["/cases", "사고사례", '<path d="M4 4h12l4 4v12H4z"/><path d="M8 12h8M8 16h5"/>'],
      ["/report", "위험 제보", '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'],
      ["/me", "내 정보", '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'],
    ];
    return `<nav aria-label="주 메뉴" class="no-print fixed inset-x-0 bottom-0 z-20 border-t-2 border-border bg-surface"><ul class="mx-auto grid max-w-md grid-cols-4">${items
      .map(([href, label, ic]) => {
        const a = href === active;
        return `<li><a href="#${href}" ${a ? 'aria-current="page"' : ""} class="flex min-h-[64px] flex-col items-center justify-center gap-1 text-[1.125rem] font-bold ${a ? "text-primary" : "text-text-sub"}"><svg aria-hidden="true" viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="${a ? 2.5 : 2}" stroke-linecap="round" stroke-linejoin="round">${ic}</svg><span class="${a ? "underline decoration-2 underline-offset-4" : ""}">${label}</span></a></li>`;
      })
      .join("")}</ul></nav>`;
  };
  const tabs = (active, body) => `<div class="mx-auto min-h-screen max-w-md pb-28">${body}</div>${bottomNav(active)}`;

  // 로그인
  let loginTab = "direct", pin = "";
  route(/^\/login$/, (q) => {
    if (me()) { go(q.next || "/"); return null; }
    const companies = [...new Set(S.users.map((u) => u.company).filter(Boolean))];
    after.push(() => syncPin());
    return `<main class="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-4 pb-10 pt-8">
      <header><p class="text-label text-text-sub">냉연 안전 3분</p><h1 class="text-display">로그인</h1></header>
      ${flash ? notice("error", h(flash)) : ""}
      <div role="tablist" class="grid grid-cols-2 gap-1 rounded-md border-2 border-primary p-1">
        ${[["direct", "직영"], ["partner", "협력사"]].map(([k, l]) => `<button role="tab" aria-selected="${loginTab === k}" data-act="login-tab" data-v="${k}" class="min-h-touch rounded-[8px] text-label ${loginTab === k ? "bg-primary text-white" : "bg-surface text-primary"}">${l}</button>`).join("")}
      </div>
      <form id="login" class="flex flex-col gap-5">
        <input type="hidden" name="next" value="${h(q.next || "/")}">
        ${loginTab === "direct"
          ? `<div><label for="no" class="field-label">사번</label><input id="no" name="no" inputmode="numeric" maxlength="10" class="field tabular-nums" placeholder="예: 100001"></div>`
          : `<div><label for="co" class="field-label">업체</label><select id="co" name="company" class="field"><option value="">업체를 고르세요</option>${companies.map((c) => `<option>${h(c)}</option>`).join("")}</select></div>
             <div><label for="nm" class="field-label">이름</label><input id="nm" name="name" class="field"></div>
             <div><label for="ph" class="field-label">휴대폰 뒷자리 4자리</label><input id="ph" name="phone" inputmode="numeric" maxlength="4" class="field tabular-nums" placeholder="예: 5678"></div>`}
        <div><p class="field-label">PIN 4자리</p>
          <div class="mb-4 flex justify-center gap-4" id="pin-dots">${[0, 1, 2, 3].map(() => '<span class="h-6 w-6 rounded-full border-[3px] border-primary bg-surface"></span>').join("")}</div>
          <div class="grid grid-cols-3 gap-2">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"].map((k) => `<button type="button" data-act="pin" data-v="${k}" class="h-16 rounded-md border-2 font-bold active:bg-disabled ${k.length > 1 ? "border-border-soft bg-bg text-[1.125rem] text-text-sub" : "border-border bg-surface text-[1.75rem]"}">${k === "clear" ? "전체 지움" : k === "back" ? "← 지움" : k}</button>`).join("")}</div>
        </div>
        <button type="submit" class="btn-primary">로그인</button>
      </form>
      <div class="card p-4 text-caption text-text-sub">
        <p class="mb-2 font-bold text-text">체험용 가상 계정 (PIN 모두 1234)</p>
        <ul class="flex flex-col gap-1">
          <li>작업자 <b>100001</b> 김현장 · 관리감독자 <b>100002</b> 이감독</li>
          <li>안전관리자 <b>100003</b> 박안전 · 협력사 OO기공 홍길동 / 5678</li>
        </ul>
        <div class="mt-3 flex flex-wrap gap-2">
          ${[["100001", "작업자로"], ["100002", "관리감독자로"], ["100003", "안전관리자로"]].map(([n, l]) => `<button data-act="quick-login" data-v="${n}" class="sbtn">${l} 바로 들어가기</button>`).join("")}
        </div>
      </div>
    </main>`;
  });
  function syncPin() {
    const dots = document.querySelectorAll("#pin-dots span");
    dots.forEach((d, i) => { d.classList.toggle("bg-primary", i < pin.length); d.classList.toggle("bg-surface", i >= pin.length); });
  }
  function doLogin(user, next) {
    S.session = user.id;
    user.failed = 0;
    audit("auth.login", user.name);
    save();
    flash = null; pin = "";
    go(next && next !== "/login" ? next : "/");
  }
  function tryLogin(form) {
    const fd = new FormData(form);
    let user;
    if (loginTab === "direct") user = S.users.find((u) => u.no && u.no === String(fd.get("no")).trim());
    else user = S.users.find((u) => u.company === fd.get("company") && u.name === String(fd.get("name")).trim() && u.phone4 === fd.get("phone"));
    const fail = (m) => { flash = m; pin = ""; render(); };
    if (pin.length !== 4) return fail("PIN 4자리를 눌러 주세요.");
    if (!user) return fail("입력한 정보와 맞는 사람이 없습니다. 다시 확인해 주세요.");
    if (user.status === "INACTIVE") return fail("사용이 중지된 계정입니다. 안전보건팀에 문의하세요.");
    if (user.status === "LOCKED") return fail("PIN을 5번 틀려 잠겼습니다. 관리감독자에게 잠금 해제를 요청하세요.");
    if (user.pin !== pin) {
      user.failed++;
      if (user.failed >= 5) { user.status = "LOCKED"; audit("user.locked", user.name); }
      save();
      return fail(user.status === "LOCKED" ? "PIN을 5번 틀려 잠겼습니다. 관리감독자에게 잠금 해제를 요청하세요." : `PIN이 맞지 않습니다. (${user.failed}/5)`);
    }
    doLogin(user, fd.get("next"));
  }

  // 홈
  route(/^\/$/, (q) => {
    const u = me();
    const qq = (q.q || "").trim().slice(0, 50);
    const list = S.tasks.filter((t) => t.published && published(t) && (!qq || t.name.includes(qq)));
    const t0 = todayStart();
    const mine = S.checks.filter((c) => c.userId === u.id).sort((a, b) => b.at - a.at);
    const doneToday = new Set(mine.filter((c) => { const t = S.tasks.find((x) => x.id === c.taskId); return t && c.at >= t0 && published(t) && c.ver === published(t).version; }).map((c) => c.taskId));
    const seen = new Set();
    const recent = mine.filter((c) => (seen.has(c.taskId) ? false : seen.add(c.taskId))).slice(0, 3).map((c) => [c, S.tasks.find((t) => t.id === c.taskId)]).filter(([, t]) => t && t.published);
    const row = (t, sub) => `<a href="#/t/${t.token}" class="card flex min-h-[72px] items-center gap-3 px-4 py-3 active:bg-bg ${doneToday.has(t.id) ? "border-2 border-safe" : ""}"><div class="min-w-0 flex-1"><p class="text-label">${h(t.name)}</p><p class="mt-1 flex flex-wrap items-center gap-2 text-caption text-text-sub">${riskBadge(t.risk)}<span>${h(sub)}</span></p></div>${doneToday.has(t.id) ? doneBadge() : icon.chev}</a>`;
    const byProc = {};
    list.forEach((t) => (byProc[t.process] = byProc[t.process] || []).push(t));
    return tabs("/", `<main class="flex flex-col gap-6 px-4 pt-6">
      <header class="flex items-start justify-between gap-3">
        <div><p class="text-label text-text-sub">${u.company ? h(u.company) + " · " : ""}${h(u.dept)}${u.team ? " " + h(u.team) : ""}</p><h1 class="text-title">${h(u.name)}님, 안전 작업하세요</h1></div>
        ${can(u, "admin") ? '<a href="#/admin" class="flex min-h-touch shrink-0 items-center rounded-md border-2 border-primary px-3 text-label text-primary">관리자</a>' : ""}
      </header>
      ${q.denied === "admin" ? notice("error", "⚠ 관리자 화면은 관리감독자·안전관리자만 열 수 있습니다.") : ""}
      <div>
        <a href="#/scan" class="flex min-h-[96px] w-full items-center justify-center gap-4 rounded-lg bg-primary text-white active:bg-primary-pressed">
          <svg aria-hidden="true" viewBox="0 0 24 24" class="h-12 w-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3"/></svg>
          <span class="text-[1.75rem] font-extrabold">QR 스캔</span></a>
        <p class="mt-2 text-caption text-text-sub">작업 장소의 QR을 찍으면 안전카드가 열립니다.</p>
      </div>
      <form id="search" role="search" class="flex gap-2"><input name="q" type="search" value="${h(qq)}" placeholder="작업명 검색 (예: 롤)" aria-label="작업명 검색" class="field flex-1"><button class="min-h-touch shrink-0 rounded-md bg-primary px-5 text-label text-white">검색</button></form>
      ${!qq && recent.length ? `<section class="flex flex-col gap-3"><h2 class="text-heading">최근 확인한 작업</h2><ul class="flex flex-col gap-2">${recent.map(([c, t]) => `<li>${row(t, fmtKST(c.at) + " 확인")}</li>`).join("")}</ul></section>` : ""}
      <section class="flex flex-col gap-3">
        <h2 class="text-heading">${qq ? `"${h(qq)}" 검색 결과 ${list.length}건` : "공정별 작업"}</h2>
        ${qq ? '<a href="#/" class="text-label text-mandatory underline underline-offset-4">검색 지우기</a>' : ""}
        ${list.length === 0 ? '<p class="card p-4 text-body text-text-sub">찾는 작업이 없습니다. 다른 낱말로 찾아보세요.</p>' : ""}
        ${Object.entries(byProc).map(([p, ts]) => `<div class="flex flex-col gap-2"><h3 class="text-label text-text-sub">${h(p)} 공정 · ${ts.length}개</h3><ul class="flex flex-col gap-2">${ts.map((t) => `<li>${row(t, t.equipment)}</li>`).join("")}</ul></div>`).join("")}
      </section></main>`);
  });

  // QR 스캔 (체험판: 카메라 대신 QR 라벨을 고른다)
  route(/^\/scan$/, () => {
    const list = S.tasks.filter((t) => t.published && published(t));
    return `<main class="mx-auto flex max-w-md flex-col gap-5 px-4 pb-10 pt-3">
      <a href="#/" class="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">← 홈</a>
      <h1 class="text-title">QR 스캔</h1>
      <div class="flex aspect-square w-full items-center justify-center rounded-lg bg-text text-center text-body text-white/80"><p class="px-8">실제 앱에서는 여기에 카메라 화면이 나옵니다.<br>체험판에서는 아래에서 현장 QR 라벨을 고르세요.</p></div>
      <ul class="flex flex-col gap-2">${list.map((t) => `<li><a href="#/t/${t.token}" class="card flex min-h-touch items-center gap-3 px-4 py-3"><span class="flex-1 text-label">${h(t.name)}</span><span class="text-caption text-text-sub">${h(t.equipment)}</span></a></li>`).join("")}</ul>
    </main>`;
  });

  // 안전카드
  let riskChecks = [];
  route(/^\/t\/([^/]+)$/, (q, tok) => {
    const u = me(), t = taskByToken(tok), c = t && published(t);
    if (!t || !t.published || !c) return invalidQr();
    const today = S.checks.find((x) => x.userId === u.id && x.taskId === t.id && x.ver === c.version && x.at >= todayStart());
    const isNew = Date.now() - c.revisedAt < 7 * DAY && c.version > 1;
    riskChecks = c.keyRisks.map(() => false);
    const cases = [...t.cases].sort((a, b) => b.at - a.at).slice(0, 3);
    after.push(() => { updateRisk(); stepGo(0); });
    return `<main class="mx-auto flex max-w-md flex-col gap-7 px-4 pb-44 pt-3">
      <header class="flex flex-col gap-2">
        <a href="#/" class="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">← 작업 목록</a>
        ${today ? `<p role="status" class="flex items-center gap-2 rounded-md bg-safe px-4 py-3 text-label text-white">${icon.check}오늘 확인 완료 (${fmtTime(today.at)})</p>` : ""}
        ${q.retry === "1" ? '<p role="status" class="rounded-md border-2 border-caution bg-caution-bg p-3 text-body font-semibold text-caution-text">카드를 다시 읽고 확인 문제에 다시 도전하세요.</p>' : ""}
        <div class="flex flex-wrap items-center gap-2">${riskBadge(t.risk)}${isNew ? '<span class="rounded-full bg-mandatory px-2 py-0.5 text-[1.125rem] font-extrabold text-white">NEW 개정</span>' : ""}</div>
        <h1 class="text-title">${h(t.name)}</h1>
        <p class="text-body text-text-sub">${h(t.process)} 공정 · ${h(t.equipment)}</p>
        <p class="text-caption text-text-sub tabular-nums">카드 ${c.version}판 · ${fmtDate(c.revisedAt)} 개정</p>
      </header>
      <section class="flex flex-col gap-3">
        <h2 class="flex items-center gap-2 text-heading text-danger-text"><span aria-hidden="true">⚠</span> 핵심 위험 ${c.keyRisks.length}가지<span id="risk-count" class="ml-auto text-caption font-bold text-text-sub tabular-nums"></span></h2>
        <ol class="flex flex-col gap-3">${c.keyRisks.map((r, i) => `<li class="rounded-md border-2 border-danger bg-danger-bg p-4"><p class="mb-3 flex gap-2 text-[1.25rem] font-bold leading-7 text-danger-text"><span>${i + 1}.</span><span>${h(r)}</span></p><button type="button" data-act="risk" data-v="${i}" class="risk-btn flex min-h-touch w-full items-center justify-center gap-2 rounded-md border-2 text-label"></button></li>`).join("")}</ol>
      </section>
      <section class="flex flex-col gap-3"><h2 class="text-heading text-mandatory-text">필수 보호구</h2><ul class="grid gap-2">${c.ppe.map((p) => `<li class="flex min-h-touch items-center gap-3 rounded-md border-2 border-mandatory bg-mandatory-bg px-3 py-2"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mandatory text-white" aria-hidden="true"><svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke-linecap="round"/></svg></span><span class="text-label text-mandatory-text">${h(p)}</span></li>`).join("")}</ul></section>
      <section class="flex flex-col gap-3"><h2 class="text-heading">작업 전 조치</h2><ol class="card divide-y divide-border-soft">${c.preActions.map((a, i) => `<li class="flex min-h-touch items-center gap-3 px-4 py-2 text-body font-semibold"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[1.125rem] font-bold text-white">${i + 1}</span>${h(a)}</li>`).join("")}</ol></section>
      <section class="flex flex-col gap-3"><h2 class="text-heading">작업 순서</h2>
        <div><ol id="steps" class="flex snap-x snap-mandatory overflow-x-auto rounded-md border border-border-soft bg-surface [scrollbar-width:none]">${c.steps.map((s, i) => `<li class="w-full shrink-0 snap-center"><img src="${s.photo}" alt="${i + 1}단계 작업 사진" class="aspect-[8/5] w-full bg-disabled object-cover"><p class="flex min-h-[84px] gap-2 p-4 text-body font-semibold"><span class="shrink-0 text-mandatory-text">${i + 1}.</span><span>${h(s.text)}</span></p></li>`).join("")}</ol>
        <div class="mt-2 flex items-center gap-2"><button type="button" data-act="step" data-v="-1" class="min-h-touch flex-1 rounded-md border-2 border-primary bg-surface text-label text-primary disabled:border-border-soft disabled:text-text-sub">← 이전</button><span id="step-n" class="min-w-[72px] text-center text-heading tabular-nums" aria-live="polite"></span><button type="button" data-act="step" data-v="1" class="min-h-touch flex-1 rounded-md border-2 border-primary bg-surface text-label text-primary disabled:border-border-soft disabled:text-text-sub">다음 →</button></div></div>
      </section>
      <section class="flex flex-col gap-3"><h2 class="text-heading text-danger-text">금지 행동</h2><ul class="flex flex-col gap-2">${c.prohibited.map((p) => `<li class="flex min-h-touch items-center gap-3 rounded-md border-2 border-danger bg-surface px-3 py-2"><svg aria-hidden="true" viewBox="0 0 24 24" class="h-8 w-8 shrink-0 text-danger" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg><span class="text-label">${h(p)}</span></li>`).join("")}</ul></section>
      <section class="flex flex-col gap-3"><h2 class="text-heading">이 작업의 사고사례</h2>${cases.length === 0 ? '<p class="card p-4 text-body text-text-sub">등록된 사고사례가 없습니다.</p>' : `<ul class="flex flex-col gap-3">${cases.map((k) => `<li>${caseCard(k)}</li>`).join("")}</ul>`}</section>
      <section class="card flex flex-col gap-3 p-4"><h2 class="text-heading">카드 내용이 현장과 다른가요?</h2><textarea id="fb" maxlength="200" rows="3" class="field py-3" placeholder="예: 3단계 사진이 실제 설비와 달라요"></textarea><button data-act="feedback" data-v="${t.id}" class="btn-secondary">의견 보내기</button></section>
      <div class="no-print fixed inset-x-0 bottom-0 z-20 border-t-2 border-border bg-surface px-4 pb-3 pt-3"><div class="mx-auto max-w-md">
        <p id="quiz-hint" class="mb-2 text-center text-caption font-bold text-danger-text"></p>
        <button id="quiz-btn" data-act="to-quiz" data-v="${t.token}" data-retry="${q.retry === "1" ? 1 : 0}" class="btn-primary">확인 문제 풀기</button>
      </div></div>
    </main>`;
  });
  const caseCard = (k) => `<a href="#/cases/${k.id}" class="card block overflow-hidden active:bg-bg">${k.photo ? `<img src="${k.photo}" alt="사고 현장 사진" class="aspect-[8/3] w-full bg-disabled object-cover">` : ""}<div class="flex flex-col gap-1 p-4 text-body"><p class="text-caption font-bold text-text-sub">${fmtDate(k.at)} · ${h(k.type)}</p><p><b>경위</b> ${h(k.what)}</p><p><b>원인</b> ${h(k.cause)}</p><p><b>대책</b> ${h(k.action)}</p></div></a>`;
  function updateRisk() {
    const n = riskChecks.filter(Boolean).length, all = n === riskChecks.length;
    document.getElementById("risk-count").textContent = `${n}/${riskChecks.length} 확인`;
    document.querySelectorAll(".risk-btn").forEach((b, i) => {
      b.setAttribute("aria-pressed", riskChecks[i]);
      b.className = `risk-btn flex min-h-touch w-full items-center justify-center gap-2 rounded-md border-2 text-label ${riskChecks[i] ? "border-safe bg-safe text-white" : "border-danger bg-surface text-danger-text"}`;
      b.innerHTML = riskChecks[i] ? icon.check + "확인했습니다" : "이 위험을 확인했습니다";
    });
    const btn = document.getElementById("quiz-btn"), hint = document.getElementById("quiz-hint");
    btn.disabled = !all;
    btn.textContent = all ? "확인 문제 풀기 →" : "확인 문제 풀기";
    hint.innerHTML = all ? "" : `<span aria-hidden="true">⚠ </span>핵심 위험을 먼저 확인하세요 (${n}/${riskChecks.length})`;
    hint.classList.toggle("hidden", all);
  }
  let stepIdx = 0;
  function stepGo(i) {
    const el = document.getElementById("steps");
    if (!el) return;
    const n = el.children.length;
    stepIdx = Math.max(0, Math.min(n - 1, i));
    el.scrollTo({ left: stepIdx * el.clientWidth, behavior: "smooth" });
    document.getElementById("step-n").textContent = `${stepIdx + 1}/${n}`;
    const [prev, next] = document.querySelectorAll('[data-act="step"]');
    prev.disabled = stepIdx === 0; next.disabled = stepIdx >= n - 1;
    if (!el.dataset.bound) {
      el.dataset.bound = 1;
      el.addEventListener("scroll", () => { const k = Math.round(el.scrollLeft / el.clientWidth); if (k !== stepIdx) { stepIdx = k; document.getElementById("step-n").textContent = `${k + 1}/${n}`; prev.disabled = k === 0; next.disabled = k >= n - 1; } }, { passive: true });
    }
  }
  const invalidQr = () => `<main class="mx-auto flex max-w-md flex-col gap-4 px-4 pt-10">${notice("error", "⚠ 등록되지 않았거나 게시가 중지된 QR입니다. 관리감독자에게 알려 주세요.")}<a href="#/" class="btn-secondary flex items-center justify-center">홈으로</a></main>`;

  // 확인 문제 (서버 대신 여기서 채점하지만, 정답 없이는 서명이 안 되는 규칙은 같다)
  route(/^\/t\/([^/]+)\/quiz$/, (q, tok) => {
    const u = me(), t = taskByToken(tok), c = t && published(t);
    if (!t || !c || !t.published) return invalidQr();
    if (t.quizzes.length === 0) return `<main class="mx-auto max-w-md p-6">${notice("error", "이 작업에는 아직 확인 문제가 없습니다. 안전보건팀에 알려 주세요.")}</main>`;
    const key = u.id + ":" + t.id + ":" + c.version;
    let a = S.attempts[key];
    if (!a || q.retry !== "1") a = S.attempts[key] = { quizIdx: Math.floor(Math.random() * t.quizzes.length), first: null, correct: false, tries: 0 };
    else if (q.retry === "1" && a.lastWrong) { a.quizIdx = (a.quizIdx + 1) % t.quizzes.length; a.lastWrong = false; a.correct = false; }
    save();
    const z = t.quizzes[a.quizIdx];
    const order = z.o.map((text, idx) => ({ idx, text }));
    quizState = { tok, key, choice: null, answered: false };
    return `<main class="mx-auto flex max-w-md flex-col gap-5 px-4 pb-10 pt-3">
      <a href="#/t/${t.token}" class="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">← 카드로</a>
      <p class="text-label text-text-sub">${h(t.name)} · 확인 문제</p>
      <p class="text-[1.375rem] font-bold leading-8">${h(z.q)}</p>
      <div role="radiogroup" aria-label="보기" class="flex flex-col gap-3">${order.map((o, i) => `<button type="button" role="radio" aria-checked="false" data-act="choose" data-v="${o.idx}" class="opt flex min-h-[64px] items-center gap-3 rounded-md border-2 border-border bg-surface px-4 py-3 text-left text-body font-semibold"><span class="text-[1.5rem]" aria-hidden="true">${"①②③"[i]}</span><span>${h(o.text)}</span></button>`).join("")}</div>
      <div id="quiz-out" class="flex flex-col gap-3"><button id="ans-btn" data-act="answer" disabled class="btn-primary">보기를 하나 고르세요</button></div>
    </main>`;
  });
  let quizState = null;
  function answer() {
    const { tok, key, choice } = quizState;
    const t = taskByToken(tok), a = S.attempts[key], z = t.quizzes[a.quizIdx];
    const ok = choice === z.a;
    a.tries++;
    if (a.first === null) a.first = ok;
    a.correct = ok; a.lastWrong = !ok;
    save();
    quizState.answered = true;
    document.querySelectorAll(".opt").forEach((b) => (b.disabled = true));
    const u = me();
    document.getElementById("quiz-out").innerHTML = ok
      ? `<div role="status" class="rounded-md border-2 border-safe bg-safe-bg p-4 text-safe-text"><p class="text-heading">✓ 정답입니다</p><p class="mt-2 text-body">${h(z.e)}</p></div>
         <button data-act="sign" class="flex min-h-[64px] w-full items-center justify-center rounded-md bg-safe px-5 text-[1.25rem] font-extrabold text-white active:bg-safe-text">확인했습니다</button>
         <p class="text-center text-caption text-text-sub">누르면 ${h(u.name)}님 이름으로 오늘 이 작업의 안전 확인 서명이 남습니다.</p>`
      : `<div role="alert" class="rounded-md border-2 border-danger bg-danger-bg p-4 text-danger-text"><p class="text-heading">✕ 틀렸습니다</p><p class="mt-2 text-body">${h(z.e)}</p></div>
         <a href="#/t/${tok}?retry=1" class="btn-primary flex items-center justify-center">카드 다시 보기</a>`;
  }
  function sign() {
    const { tok, key } = quizState;
    const u = me(), t = taskByToken(tok), c = published(t), a = S.attempts[key];
    if (!a || !a.correct) return toast("확인 문제를 맞혀야 서명할 수 있습니다.", "error"); // 정답 없이 서명 금지
    const dup = S.checks.find((x) => x.userId === u.id && x.taskId === t.id && x.ver === c.version && x.at >= todayStart());
    let id;
    if (dup) id = dup.id;
    else {
      id = uid();
      S.checks.push({ id, userId: u.id, taskId: t.id, ver: c.version, at: Date.now(), first: !!a.first, device: "체험판" });
      audit("check.sign", t.name, `카드 ${c.version}판`);
    }
    delete S.attempts[key];
    save();
    go(`/t/${tok}/done/${id}${dup ? "?dup=1" : ""}`);
  }
  route(/^\/t\/([^/]+)\/done\/([^/]+)$/, (q, tok, id) => {
    const u = me(), log = S.checks.find((c) => c.id === id && c.userId === u.id), t = log && S.tasks.find((x) => x.id === log.taskId);
    if (!log || !t) return invalidQr();
    return `<main class="mx-auto flex min-h-screen max-w-md flex-col items-center gap-5 px-4 pb-10 pt-8 text-center">
      <div class="flex h-36 w-36 items-center justify-center rounded-full bg-safe" aria-hidden="true"><svg viewBox="0 0 24 24" class="h-24 w-24 text-white" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <h1 class="text-display text-safe-text">안전 확인 완료</h1>
      <dl class="w-full rounded-lg border-2 border-safe bg-surface p-5">
        <dd class="text-[1.75rem] font-extrabold leading-9">${h(t.name)}</dd>
        <dd class="mt-1 text-body text-text-sub">${h(t.process)} · ${h(t.equipment)} · 카드 ${log.ver}판</dd>
        <dd class="mt-4 text-heading">${fmtLong(log.at)}</dd>
        <dd class="text-[2.5rem] font-extrabold leading-tight tabular-nums">${fmtTime(log.at)}</dd>
        <dd class="mt-3 border-t border-border-soft pt-3 text-[2rem] font-extrabold">${h(u.name)}</dd>
        ${u.company ? `<dd class="text-body text-text-sub">${h(u.company)}</dd>` : ""}
      </dl>
      ${q.dup === "1" ? notice("info", "오늘 이미 이 카드로 확인한 기록이 있어 기록을 새로 남기지 않았습니다. 위 시각은 처음 확인한 시각입니다.") : ""}
      <p class="text-body text-text-sub">이 화면을 관리감독자에게 보여 주세요.</p>
      <a href="#/" class="btn-primary flex items-center justify-center">홈으로</a>
    </main>`;
  });

  // 사고사례
  route(/^\/cases$/, (q) => {
    const type = q.type || "";
    const all = S.tasks.filter((t) => t.published).flatMap((t) => t.cases.map((c) => ({ ...c, task: t }))).filter((c) => !type || c.type === type).sort((a, b) => b.at - a.at);
    return tabs("/cases", `<main class="flex flex-col gap-5 px-4 pt-6"><h1 class="text-title">사고사례</h1>
      <div class="flex flex-wrap gap-2">${["", ...CASE_TYPES].map((k) => `<a href="#/cases${k ? "?type=" + encodeURIComponent(k) : ""}" class="flex min-h-touch items-center rounded-full border-2 px-4 text-label ${type === k ? "border-primary bg-primary text-white" : "border-border bg-surface"}">${k || "전체"}</a>`).join("")}</div>
      ${all.length === 0 ? '<p class="card p-4 text-body text-text-sub">해당 유형의 사고사례가 없습니다.</p>' : `<ul class="flex flex-col gap-3">${all.map((c) => `<li><p class="mb-1 text-caption font-bold text-text-sub">${h(c.task.name)}</p>${caseCard(c)}</li>`).join("")}</ul>`}
    </main>`);
  });
  route(/^\/cases\/([^/]+)$/, (q, id) => {
    const t = S.tasks.find((x) => x.cases.some((c) => c.id === id)), c = t && t.cases.find((x) => x.id === id);
    if (!c) return tabs("/cases", `<main class="p-4">${notice("error", "사례를 찾지 못했습니다.")}</main>`);
    return tabs("/cases", `<main class="flex flex-col gap-4 px-4 pt-3"><a href="#/cases" class="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">← 사고사례</a>
      <p class="text-caption font-bold text-text-sub">${fmtDate(c.at)} · ${h(c.type)}</p><h1 class="text-title">${h(t.name)}</h1>
      ${c.photo ? `<img src="${c.photo}" alt="사고 현장 사진" class="w-full rounded-md bg-disabled">` : ""}
      <dl class="card flex flex-col gap-3 p-4"><div><dt class="text-label">경위</dt><dd>${h(c.what)}</dd></div><div><dt class="text-label">원인</dt><dd>${h(c.cause)}</dd></div><div><dt class="text-label">대책</dt><dd>${h(c.action)}</dd></div></dl>
      <a href="#/t/${t.token}" class="btn-secondary flex items-center justify-center">이 작업의 안전카드 보기</a></main>`);
  });

  // 위험 제보
  let rep = { tab: "new", photos: [], type: "HAZARD", process: "산세", equipment: "", content: "", anonymous: false, msg: null };
  route(/^\/report$/, () => {
    const u = me();
    const places = {};
    S.tasks.filter((t) => t.published).forEach((t) => (places[t.process] = places[t.process] || []).push(t.equipment));
    Object.keys(places).forEach((p) => places[p].push("기타·공용 구역"));
    const mine = S.reports.filter((r) => r.userId === u.id || (r.anonymous && r.device === "this")).sort((a, b) => b.createdAt - a.createdAt);
    return tabs("/report", `<main class="flex flex-col gap-5 px-4 pt-6"><h1 class="text-title">위험 제보</h1>
      <div role="tablist" class="grid grid-cols-2 gap-1 rounded-md border-2 border-primary p-1">${[["new", "제보하기"], ["mine", "내 제보"]].map(([k, l]) => `<button role="tab" aria-selected="${rep.tab === k}" data-act="rep-tab" data-v="${k}" class="min-h-touch rounded-[8px] text-label ${rep.tab === k ? "bg-primary text-white" : "bg-surface text-primary"}">${l}</button>`).join("")}</div>
      ${rep.msg ? notice("ok", "✓ " + h(rep.msg)) : ""}
      ${rep.tab === "new" ? `<div class="flex flex-col gap-6">
        <fieldset class="flex flex-col gap-3"><legend class="field-label">① 사진 ${rep.photos.length}/3 <span class="text-danger-text">(필수)</span></legend>
          ${rep.photos.length ? `<ul class="grid grid-cols-3 gap-2">${rep.photos.map((p, i) => `<li><img src="${p}" alt="제보 사진 ${i + 1}" class="aspect-square w-full rounded-md border border-border-soft object-cover"><button data-act="rep-photo-del" data-v="${i}" class="mt-1 min-h-touch w-full rounded-md border-2 border-border bg-surface text-[1rem] font-bold">빼기</button></li>`).join("")}</ul>` : ""}
          ${rep.photos.length < 3 ? `<label class="flex min-h-[64px] cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-label text-white">사진 찍기 · 앨범에서<input type="file" accept="image/*" multiple class="hidden" data-change="rep-photo"></label>` : ""}
        </fieldset>
        <fieldset class="flex flex-col gap-3"><legend class="field-label">② 위치</legend>
          <select data-change="rep-eq" aria-label="설비" class="field"><option value="">${h(rep.process)} 공정 — 설비를 고르세요</option>${(places[rep.process] || []).map((e) => `<option ${rep.equipment === e ? "selected" : ""}>${h(e)}</option>`).join("")}</select></fieldset>
        <fieldset class="flex flex-col gap-3"><legend class="field-label">③ 유형</legend><div role="radiogroup" class="grid grid-cols-2 gap-2">${["HAZARD", "NEAR_MISS"].map((k) => `<button type="button" role="radio" aria-checked="${rep.type === k}" data-act="rep-type" data-v="${k}" class="min-h-touch rounded-md border-2 text-label ${rep.type === k ? "border-danger bg-danger text-white" : "border-border bg-surface"}">${rep.type === k ? "✓ " : ""}${REPORT_TYPE[k]}</button>`).join("")}</div></fieldset>
        <div><label for="rc" class="field-label">④ 내용</label><textarea id="rc" data-change="rep-content" rows="4" maxlength="500" class="field py-3" placeholder="무엇이 위험한지 짧게 적어 주세요">${h(rep.content)}</textarea></div>
        <label class="flex min-h-touch items-center gap-3 text-label"><input type="checkbox" data-change="rep-anon" ${rep.anonymous ? "checked" : ""} class="h-7 w-7"> 이름 없이(익명) 제보</label>
        <button data-act="rep-submit" class="btn-primary">제보하기</button>
      </div>` : mine.length === 0 ? '<p class="card p-4 text-body text-text-sub">아직 제보한 내용이 없습니다.</p>' : `<ul class="flex flex-col gap-3">${mine.map((r) => `<li class="card flex flex-col gap-2 p-4"><div class="flex flex-wrap items-center gap-2">${statusPill(r.status)}<span class="text-caption text-text-sub">${REPORT_TYPE[r.type]} · ${fmtKST(r.createdAt)}${r.anonymous ? " · 익명" : ""}</span></div><p class="text-label">${h(r.location)}</p><p>${h(r.content)}</p>${r.actionNote ? `<p class="rounded-md bg-bg p-3 text-body"><b>조치</b> ${h(r.actionNote)}</p>` : ""}</li>`).join("")}</ul>`}
    </main>`);
  });
  function submitReport() {
    const u = me();
    const miss = rep.photos.length === 0 ? "사진" : !rep.equipment ? "위치" : rep.content.trim().length < 2 ? "내용" : null;
    if (miss) return toast(`${miss}을(를) 넣어 주세요.`, "error");
    S.reports.push({ id: uid(), userId: rep.anonymous ? null : u.id, device: rep.anonymous ? "this" : null, type: rep.type, process: rep.process, location: `${rep.process} · ${rep.equipment}`, content: rep.content.trim(), photos: rep.photos, status: "RECEIVED", actionNote: "", handledBy: null, handledAt: null, createdAt: Date.now(), anonymous: rep.anonymous });
    audit("report.create", `${REPORT_TYPE[rep.type]} · ${rep.equipment}`);
    save();
    rep = { ...rep, photos: [], equipment: "", content: "", tab: "mine", msg: rep.anonymous ? "익명으로 제보했습니다." : "제보했습니다. 처리 결과는 '내 제보'에서 볼 수 있습니다." };
    render();
  }

  // 내 정보
  route(/^\/me$/, () => {
    const u = me();
    const n = S.checks.filter((c) => c.userId === u.id && c.at >= Date.now() - 30 * DAY).length;
    return tabs("/me", `<main class="flex flex-col gap-5 px-4 pt-6"><h1 class="text-title">내 정보</h1>
      <dl class="card divide-y divide-border-soft">${[["이름", u.name], ["소속", [u.company, u.dept, u.team].filter(Boolean).join(" · ")], ["사번", u.no || "-"], ["역할", ROLE_LABEL[u.role]], ["최근 30일 확인", n + "건"]].map(([k, v]) => `<div class="flex min-h-touch items-center justify-between gap-3 px-4"><dt class="text-text-sub">${k}</dt><dd class="text-label">${h(v)}</dd></div>`).join("")}</dl>
      <p class="text-caption text-text-sub">확인 기록은 작업 전 안전 확인 여부만 남기며, 개인 평가·순위에 쓰지 않습니다.</p>
      ${can(u, "admin") ? '<a href="#/admin" class="btn-secondary flex items-center justify-center">관리자 화면</a>' : ""}
      <button data-act="logout" class="btn-primary">로그아웃</button></main>`);
  });

  // ───────── 관리자 화면 ─────────
  function adminLayout(active, body) {
    const u = me();
    const items = [];
    if (can(u, "dashboard")) items.push(["/admin", "현황판"]);
    if (can(u, "report")) items.push(["/admin/reports", "제보 관리"]);
    if (can(u, "content:view")) items.push(["/admin/content", "콘텐츠 관리"]);
    if (can(u, "qr")) items.push(["/admin/qr", "QR 출력"]);
    if (can(u, "users")) items.push(["/admin/users", "사용자 관리"]);
    if (can(u, "users")) items.push(["/admin/audit", "감사 기록"]);
    return `<div class="min-h-screen md:flex">
      <aside class="no-print border-b border-border-soft bg-surface md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div class="px-5 py-4 md:py-6"><p class="text-heading">냉연 안전 3분</p><p class="text-caption text-text-sub">관리자</p></div>
        <nav class="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col">${items.map(([href, l]) => `<a href="#${href}" class="flex min-h-12 shrink-0 items-center rounded-md px-4 text-label ${active === href ? "bg-primary text-white" : "text-text hover:bg-bg"}">${l}</a>`).join("")}</nav>
        <div class="hidden border-t border-border-soft px-5 py-4 md:block"><p class="text-label">${h(u.name)}</p><p class="text-caption text-text-sub">${ROLE_LABEL[u.role]}${u.role === "SUPERVISOR" ? ` · ${h(u.dept)} ${h(u.team || "")}` : ""}</p><a href="#/" class="mt-2 inline-block text-caption text-mandatory underline">작업자 화면으로</a> · <button data-act="logout" class="text-caption text-mandatory underline">로그아웃</button></div>
      </aside>
      <main class="min-w-0 flex-1 p-4 md:p-8">${body}</main></div>`;
  }
  const pageTitle = (title, sub, actions) => `<header class="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-title">${title}</h1>${sub ? `<p class="mt-1 text-caption text-text-sub">${sub}</p>` : ""}</div>${actions ? `<div class="no-print flex flex-wrap gap-2">${actions}</div>` : ""}</header>`;
  function guard(perm) {
    const u = me();
    if (!can(u, "admin")) { go("/?denied=admin"); return false; }
    if (!can(u, perm)) { $app.innerHTML = demoBar() + adminLayout("", notice("error", "⚠ 이 화면을 볼 권한이 없습니다.")); return false; }
    return true;
  }

  // 현황판
  let refreshTimer = null;
  function dashData(u, day, fp, ft) {
    const sc = scopeOf(u);
    const process = sc.all ? fp : sc.process, team = sc.all ? ft : sc.team;
    const start = startOfDay(day), end = start + DAY;
    const people = S.users.filter((x) => x.role === "WORKER" && x.status === "ACTIVE" && (!process || x.dept === process) && (!team || x.team === team));
    const pids = new Set(people.map((p) => p.id));
    const tasks = S.tasks.filter((t) => t.published && (!process || t.process === process));
    const tids = new Set(tasks.map((t) => t.id));
    const logs = S.checks.filter((c) => c.at >= start && c.at < end && tids.has(c.taskId) && (!team || S.users.find((x) => x.id === c.userId)?.team === team));
    const signers = new Set(logs.map((l) => l.userId));
    const unchecked = people.filter((p) => !signers.has(p.id));
    const openReports = S.reports.filter((r) => r.status !== "DONE" && (!process || r.process === process)).length;
    const rows = tasks.map((t) => {
      const ls = logs.filter((l) => l.taskId === t.id);
      const rate = ls.length ? Math.round((ls.filter((l) => l.first).length / ls.length) * 100) : null;
      return { t, count: ls.length, rate };
    });
    return { process, team, start, people, logs, signers, unchecked, openReports, rows, rate: logs.length ? Math.round((logs.filter((l) => l.first).length / logs.length) * 100) : null };
  }
  route(/^\/admin$/, (q) => {
    if (!guard("dashboard")) return null;
    const u = me(), sc = scopeOf(u);
    const day = q.date || ymd(Date.now());
    const d = dashData(u, day, q.process || "", q.team || "");
    const procs = [...new Set(S.tasks.map((t) => t.process))], teams = [...new Set(S.users.map((x) => x.team).filter(Boolean))].sort();
    const stat = (label, v, unit, sub, warn, href) => `<${href ? `a href="${href}"` : "div"} class="card block p-4 ${href ? "hover:border-primary" : ""}"><p class="text-caption text-text-sub">${label}</p><p class="mt-1 text-display ${warn ? "text-danger-text" : ""}">${warn ? '<span aria-hidden="true">⚠ </span>' : ""}${v === null ? "-" : v}${v !== null ? `<span class="ml-1 text-heading text-text-sub">${unit}</span>` : ""}</p>${sub ? `<p class="mt-1 text-caption text-text-sub">${sub}</p>` : ""}${warn ? '<p class="mt-1 text-caption font-bold text-danger-text">80% 미만 — 카드 개선 필요</p>' : ""}</${href ? "a" : "div"}>`;
    clearInterval(refreshTimer);
    refreshTimer = setInterval(() => { if (location.hash.startsWith("#/admin") && !location.hash.slice(7).match(/^\/./)) render(); else clearInterval(refreshTimer); }, 30000);
    const exp = `data-date="${day}" data-process="${h(d.process || "")}" data-team="${h(d.team || "")}"`;
    return adminLayout("/admin", pageTitle("현황판", `${fmtLong(d.start)}${!sc.all ? ` · ${h(sc.process)} ${h(sc.team || "")} 범위만 표시` : ""}`,
      can(u, "export") ? `<button data-act="export-checks" ${exp} class="btn-secondary w-auto">확인 기록 엑셀(CSV)</button><button data-act="export-reports" ${exp} class="btn-secondary w-auto">제보 엑셀(CSV)</button>` : "") + `
      <form id="dash-filter" class="no-print card mb-6 flex flex-wrap items-end gap-3 p-4">
        <label class="min-w-40"><span class="field-label">날짜</span><input type="date" name="date" value="${day}" class="field"></label>
        ${sc.all ? `<label class="min-w-40"><span class="field-label">공정</span><select name="process" class="field"><option value="">전체</option>${procs.map((p) => `<option ${p === d.process ? "selected" : ""}>${h(p)}</option>`).join("")}</select></label>
        <label class="min-w-32"><span class="field-label">조</span><select name="team" class="field"><option value="">전체</option>${teams.map((p) => `<option ${p === d.team ? "selected" : ""}>${h(p)}</option>`).join("")}</select></label>` : ""}
        <button class="btn-primary w-auto">보기</button>
        <p class="ml-auto text-caption text-text-sub">30초마다 자동 새로고침 · 마지막 ${fmtTime(Date.now())}</p>
      </form>
      <section class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        ${stat("확인 인원", d.signers.size, "명", `작업자 ${d.people.length}명 중 ${d.people.length - d.unchecked.length}명 확인`)}
        ${stat("확인 건수", d.logs.length, "건")}
        ${stat("첫 시도 정답률", d.rate, "%", "", d.rate !== null && d.rate < 80)}
        ${stat("미처리 제보", d.openReports, "건", "", false, can(u, "report") ? "#/admin/reports" : "")}
      </section>
      <div class="grid gap-6 xl:grid-cols-3">
        <section class="card p-4"><h2 class="mb-1 text-heading">아직 확인하지 않은 사람 <span class="text-text-sub">(${d.unchecked.length}명)</span></h2><p class="mb-3 text-caption text-text-sub">작업 전 확인을 챙겨 주세요. 비교·평가용이 아닙니다.</p>
          ${d.unchecked.length === 0 ? '<p class="text-body text-safe-text">모두 확인했습니다.</p>' : `<ul class="flex flex-wrap gap-2">${d.unchecked.map((p) => `<li class="rounded-full border border-border-soft bg-bg px-3 py-1 text-body">${h(p.name)}<span class="ml-1 text-caption text-text-sub">${h([p.team, p.company].filter(Boolean).join(" · "))}</span></li>`).join("")}</ul>`}</section>
        <section class="card overflow-x-auto p-4 xl:col-span-2"><h2 class="mb-1 text-heading">작업별 확인 현황</h2><p class="mb-3 text-caption text-text-sub">첫 시도 정답률이 80% 미만이면 카드 내용이 어렵거나 헷갈릴 수 있습니다.</p>
          <table class="w-full border-collapse text-left"><thead><tr><th class="th">작업</th><th class="th">위험도</th><th class="th text-right">확인 건수</th><th class="th text-right">첫 시도 정답률</th><th class="th">비고</th></tr></thead><tbody>
          ${d.rows.map(({ t, count, rate }) => `<tr><td class="td"><span class="font-semibold">${h(t.name)}</span><span class="block text-caption text-text-sub">${h(t.equipment)}</span></td><td class="td">${riskBadge(t.risk)}</td><td class="td text-right tabular-nums">${count}</td><td class="td text-right tabular-nums ${rate !== null && rate < 80 ? "font-bold text-danger-text" : ""}">${rate === null ? "-" : rate + "%"}</td><td class="td">${rate !== null && rate < 80 ? '<span class="inline-flex items-center gap-1 rounded-full border-2 border-caution bg-caution-bg px-2 py-0.5 text-caption font-bold text-caution-text"><span aria-hidden="true">⚠</span>카드 개선 필요</span>' : ""}</td></tr>`).join("")}
          </tbody></table></section>
      </div>`);
  });
  function csvDownload(name, rows) {
    const esc = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s; };
    const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // 제보 관리
  route(/^\/admin\/reports$/, (q) => {
    if (!guard("report")) return null;
    const u = me(), sc = scopeOf(u), tab = q.tab || "RECEIVED";
    const scoped = S.reports.filter((r) => sc.all || r.process === sc.process);
    const count = (s) => scoped.filter((r) => r.status === s).length;
    const list = scoped.filter((r) => r.status === tab).sort((a, b) => a.createdAt - b.createdAt);
    const fbs = S.feedback.filter((f) => sc.all || S.tasks.find((t) => t.id === f.taskId)?.process === sc.process).sort((a, b) => b.at - a.at);
    const tabsHtml = `<div class="mb-4 flex flex-wrap gap-2">${[...Object.keys(REPORT_STATUS), "FEEDBACK"].map((k) => `<a href="#/admin/reports?tab=${k}" class="flex min-h-12 items-center rounded-md border-2 px-4 text-label ${tab === k ? "border-primary bg-primary text-white" : "border-border-soft bg-surface"}">${k === "FEEDBACK" ? `카드 의견 (${fbs.length})` : `${REPORT_STATUS[k]} (${count(k)})`}</a>`).join("")}</div>`;
    const body = tab === "FEEDBACK"
      ? `<ul class="flex flex-col gap-2">${fbs.length === 0 ? '<li class="card p-4 text-text-sub">카드 의견이 없습니다.</li>' : ""}${fbs.map((f) => `<li class="card p-4"><p class="text-caption text-text-sub">${h(S.tasks.find((t) => t.id === f.taskId)?.name)} · ${fmtKST(f.at)}</p><p class="text-body">${h(f.text)}</p></li>`).join("")}</ul>`
      : `<div class="card overflow-x-auto"><table class="w-full border-collapse text-left"><thead><tr><th class="th">접수</th><th class="th">유형</th><th class="th">위치</th><th class="th">내용</th><th class="th">제보자</th><th class="th"></th></tr></thead><tbody>
        ${list.length === 0 ? '<tr><td colspan="6" class="td text-text-sub">이 상태의 제보가 없습니다.</td></tr>' : ""}
        ${list.map((r) => `<tr class="${overdue(r) ? "bg-danger-bg" : ""}"><td class="td whitespace-nowrap">${fmtKST(r.createdAt)} ${overdue(r) ? overdueMark : ""}</td><td class="td">${REPORT_TYPE[r.type]}</td><td class="td">${h(r.location)}</td><td class="td">${h(r.content)}</td><td class="td">${r.userId ? h(S.users.find((x) => x.id === r.userId)?.name) : "익명"}</td><td class="td"><a href="#/admin/reports/${r.id}" class="sbtn">열기</a></td></tr>`).join("")}
        </tbody></table></div>`;
    return adminLayout("/admin/reports", pageTitle("제보 관리", "14일이 지나도록 완료되지 않은 제보는 빨갛게 표시됩니다.") + tabsHtml + body);
  });
  route(/^\/admin\/reports\/([^/]+)$/, (q, id) => {
    if (!guard("report")) return null;
    const u = me(), sc = scopeOf(u), r = S.reports.find((x) => x.id === id && (sc.all || x.process === sc.process));
    if (!r) return adminLayout("/admin/reports", notice("error", "제보를 찾지 못했거나 볼 권한이 없습니다."));
    return adminLayout("/admin/reports", `<a href="#/admin/reports?tab=${r.status}" class="mb-3 inline-flex min-h-touch items-center text-label text-mandatory">← 제보 목록</a>` + pageTitle("제보 상세", `${fmtKST(r.createdAt)} 접수`) + `
      <div class="grid gap-6 lg:grid-cols-2">
        <section class="card flex flex-col gap-3 p-4"><div class="flex flex-wrap items-center gap-2">${statusPill(r.status)}${overdue(r) ? overdueMark : ""}<span class="text-caption text-text-sub">${REPORT_TYPE[r.type]}</span></div>
          <p><b>위치</b> ${h(r.location)}</p><p><b>내용</b> ${h(r.content)}</p><p><b>제보자</b> ${r.userId ? h(S.users.find((x) => x.id === r.userId)?.name) : "익명"}</p>
          <div class="grid grid-cols-3 gap-2">${r.photos.map((p, i) => `<a href="${p}" target="_blank"><img src="${p}" alt="제보 사진 ${i + 1}" class="aspect-square w-full rounded-md border border-border-soft object-cover"></a>`).join("")}</div>
          ${r.handledBy ? `<p class="text-caption text-text-sub">처리자 ${h(r.handledBy)} · ${fmtKST(r.handledAt)}</p>` : ""}</section>
        <form id="report-form" data-id="${r.id}" class="card flex flex-col gap-4 p-4"><h2 class="text-heading">조치</h2>
          <label><span class="field-label">조치 내용</span><textarea name="note" rows="5" maxlength="1000" class="field py-3">${h(r.actionNote)}</textarea></label>
          <label><span class="field-label">상태</span><select name="status" class="field">${Object.entries(REPORT_STATUS).map(([k, l]) => `<option value="${k}" ${r.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <p class="text-caption text-text-sub">저장하면 처리자(${h(u.name)})와 처리 시각이 자동으로 기록됩니다.</p>
          <button class="btn-primary">저장</button></form>
      </div>`);
  });

  // 콘텐츠 관리
  route(/^\/admin\/content$/, () => {
    if (!guard("content:view")) return null;
    const u = me(), sc = scopeOf(u);
    const list = S.tasks.filter((t) => sc.all || t.process === sc.process);
    return adminLayout("/admin/content", pageTitle("콘텐츠 관리", can(u, "content:edit") ? "작업·안전카드·확인 문제·사고사례를 관리합니다." : "관리감독자는 내용을 보고 검수 의견만 남길 수 있습니다.", can(u, "content:edit") ? '<button data-act="task-new" class="btn-primary w-auto">작업 등록</button>' : "") + `
      <div class="card overflow-x-auto"><table class="w-full border-collapse text-left"><thead><tr><th class="th">작업</th><th class="th">위험도</th><th class="th">게시</th><th class="th">카드</th><th class="th">확인 문제</th><th class="th">사고사례</th><th class="th"></th></tr></thead><tbody>
      ${list.map((t) => { const p = published(t), w = workingCard(t); return `<tr><td class="td"><span class="font-semibold">${h(t.name)}</span><span class="block text-caption text-text-sub">${h(t.process)} · ${h(t.equipment)}</span></td><td class="td">${riskBadge(t.risk)}</td><td class="td">${t.published ? "게시" : '<span class="text-text-sub">숨김</span>'}</td><td class="td text-caption">${p ? `${p.version}판 게시 중` : "게시본 없음"}${w ? `<br><b class="${w.status === "REVIEW" ? "text-mandatory-text" : ""}">${CARD_STATUS[w.status]}</b>` : ""}</td><td class="td">${t.quizzes.length}개${t.quizzes.length < 2 ? ' <span class="text-danger-text">⚠</span>' : ""}</td><td class="td">${t.cases.length}건</td><td class="td"><a href="#/admin/content/${t.id}" class="sbtn">열기</a></td></tr>`; }).join("")}
      </tbody></table></div>`);
  });
  route(/^\/admin\/content\/([^/]+)$/, (q, id) => {
    if (!guard("content:view")) return null;
    const u = me(), sc = scopeOf(u), t = S.tasks.find((x) => x.id === id && (sc.all || x.process === sc.process));
    if (!t) return adminLayout("/admin/content", notice("error", "작업을 찾지 못했습니다."));
    const tab = q.tab || "card", edit = can(u, "content:edit");
    const tabBar = `<div class="mb-5 flex flex-wrap gap-2">${[["info", "작업 정보"], ["card", "안전카드"], ["quiz", "확인 문제"], ["cases", "사고사례"], ["history", "버전 이력"]].map(([k, l]) => `<a href="#/admin/content/${t.id}?tab=${k}" class="flex min-h-12 items-center rounded-md border-2 px-4 text-label ${tab === k ? "border-primary bg-primary text-white" : "border-border-soft bg-surface"}">${l}</a>`).join("")}</div>`;
    let body = "";
    if (tab === "info") body = `<form id="task-form" data-id="${t.id}" class="card flex max-w-2xl flex-col gap-4 p-4">
        ${[["name", "작업명", t.name], ["process", "공정", t.process], ["equipment", "설비명", t.equipment]].map(([n, l, v]) => `<label><span class="field-label">${l}</span><input name="${n}" value="${h(v)}" ${edit ? "" : "disabled"} maxlength="40" class="field"></label>`).join("")}
        <label><span class="field-label">위험도</span><select name="risk" ${edit ? "" : "disabled"} class="field">${Object.entries(RISK_LABEL).map(([k, l]) => `<option value="${k}" ${t.risk === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="flex min-h-touch items-center gap-3 text-label"><input type="checkbox" name="published" ${t.published ? "checked" : ""} ${edit ? "" : "disabled"} class="h-7 w-7"> 작업자 화면에 게시</label>
        ${edit ? '<button class="btn-primary w-auto self-start">저장</button>' : ""}</form>`;
    if (tab === "card") body = cardTab(t, u);
    if (tab === "quiz") body = quizTab(t, edit);
    if (tab === "cases") body = casesTab(t, edit);
    if (tab === "history") body = `<ul class="flex flex-col gap-3">${[...t.cards].sort((a, b) => b.version - a.version).map((c) => `<li class="card p-4"><p class="text-label">${c.version}판 · ${CARD_STATUS[c.status]}</p><p class="text-caption text-text-sub">${fmtDate(c.revisedAt)}${c.approvedBy ? ` · 승인 ${h(c.approvedBy)}` : ""}</p><p class="mt-2 text-body">핵심 위험: ${c.keyRisks.map(h).join(" / ")}</p>${c.status === "ARCHIVED" ? '<p class="mt-1 text-caption text-text-sub">이전 버전은 수정할 수 없습니다.</p>' : ""}</li>`).join("")}</ul>`;
    return adminLayout("/admin/content", `<a href="#/admin/content" class="mb-3 inline-flex min-h-touch items-center text-label text-mandatory">← 콘텐츠 목록</a>` + pageTitle(h(t.name), `${h(t.process)} · ${h(t.equipment)}`) + tabBar + body);
  });

  let draft = null; // 편집 중인 카드 (화면 상태)
  function cardTab(t, u) {
    const p = published(t), w = workingCard(t), edit = can(u, "content:edit");
    const comments = S.comments.filter((c) => c.taskId === t.id).sort((a, b) => b.at - a.at);
    const base = w || p;
    if (!draft || draft.taskId !== t.id) draft = { taskId: t.id, ...(base ? JSON.parse(JSON.stringify(base)) : { keyRisks: ["", "", ""], ppe: [""], preActions: [""], steps: Array.from({ length: 5 }, () => ({ text: "", photo: IMG.step })), prohibited: [""] }) };
    const locked = !edit || (w && w.status === "REVIEW");
    const list = (key, label, min, max, hint) => `<fieldset class="flex flex-col gap-2"><legend class="field-label">${label} <span class="text-caption font-normal text-text-sub">${hint}</span></legend>${draft[key].map((v, i) => `<div class="flex gap-2"><input data-change="draft" data-key="${key}" data-i="${i}" value="${h(v)}" ${locked ? "disabled" : ""} class="field"><button type="button" data-act="draft-del" data-key="${key}" data-i="${i}" ${locked || draft[key].length <= min ? "disabled" : ""} class="dbtn">빼기</button></div>${longWarn(v)}`).join("")}${!locked && draft[key].length < max ? `<button type="button" data-act="draft-add" data-key="${key}" class="sbtn self-start">+ 추가</button>` : ""}</fieldset>`;
    const status = w ? `<p class="mb-4">${notice("info", w.status === "REVIEW" ? `검수 요청 중 (${w.version}판 예정) — 안전관리자가 승인하면 게시됩니다.` : `임시저장 중 (${w.version}판 예정) — 검수 요청 후 승인되어야 게시됩니다.`)}</p>` : p ? `<p class="mb-4 text-caption text-text-sub">지금 ${p.version}판이 게시 중입니다. 고치면 새 임시저장본(${Math.max(...t.cards.map((c) => c.version)) + 1}판 예정)이 만들어집니다.</p>` : "";
    return status + `<div class="grid gap-6 xl:grid-cols-[1fr_340px]">
      <form id="card-form" data-id="${t.id}" class="card flex flex-col gap-6 p-4">
        <fieldset class="flex flex-col gap-2"><legend class="field-label">① 핵심 위험 <span class="text-caption font-normal text-text-sub">정확히 3개 · 20자 이내 권장</span></legend>${draft.keyRisks.map((v, i) => `<input data-change="draft" data-key="keyRisks" data-i="${i}" value="${h(v)}" ${locked ? "disabled" : ""} class="field" placeholder="핵심 위험 ${i + 1}">${longWarn(v)}`).join("")}</fieldset>
        ${list("ppe", "② 필수 보호구", 1, 8, "1~8개")}
        ${list("preActions", "③ 작업 전 조치", 1, 6, "1~6개")}
        <fieldset class="flex flex-col gap-3"><legend class="field-label">④ 작업 순서 <span class="text-caption font-normal text-text-sub">5~8단계 · 단계별 사진</span></legend>
          ${draft.steps.map((s, i) => `<div class="flex gap-3 rounded-md border border-border-soft p-3"><div class="w-28 shrink-0"><img src="${s.photo}" alt="${i + 1}단계 사진" class="aspect-[8/5] w-full rounded bg-disabled object-cover">${locked ? "" : `<label class="sbtn mt-1 w-full cursor-pointer">사진<input type="file" accept="image/*" class="hidden" data-change="step-photo" data-i="${i}"></label>`}</div><div class="flex-1"><p class="mb-1 text-caption font-bold">${i + 1}단계</p><input data-change="draft-step" data-i="${i}" value="${h(s.text)}" ${locked ? "disabled" : ""} class="field">${longWarn(s.text)}${!locked && draft.steps.length > 5 ? `<button type="button" data-act="draft-del" data-key="steps" data-i="${i}" class="dbtn mt-1">단계 빼기</button>` : ""}</div></div>`).join("")}
          ${!locked && draft.steps.length < 8 ? '<button type="button" data-act="draft-add" data-key="steps" class="sbtn self-start">+ 단계 추가</button>' : ""}</fieldset>
        ${list("prohibited", "⑤ 금지 행동", 1, 6, "1~6개")}
        <div id="card-err"></div>
        ${edit ? `<div class="flex flex-wrap gap-2">
          ${!locked ? '<button type="button" data-act="card-save" class="btn-secondary w-auto">임시저장</button><button type="button" data-act="card-review" class="btn-primary w-auto">검수 요청</button>' : ""}
          ${w && w.status === "REVIEW" && can(u, "card:approve") ? '<button type="button" data-act="card-approve" class="w-auto rounded-md bg-safe px-5 text-label text-white min-h-touch">승인·게시</button><button type="button" data-act="card-reject" class="btn-secondary w-auto">반려(임시저장으로)</button>' : ""}
        </div>` : ""}
      </form>
      <aside class="flex flex-col gap-4">
        <section class="card flex flex-col gap-3 p-4"><h2 class="text-heading">검수 의견</h2>
          ${can(u, "card:comment") ? `<textarea id="cmt" rows="3" maxlength="500" class="field py-3" placeholder="예: 3단계 사진을 실제 설비로 바꿔 주세요"></textarea><button data-act="comment" data-v="${t.id}" class="spbtn">의견 남기기</button>` : ""}
          <ul class="flex flex-col gap-2">${comments.length === 0 ? '<li class="text-caption text-text-sub">아직 의견이 없습니다.</li>' : ""}${comments.map((c) => `<li class="rounded-md bg-bg p-3"><p class="text-caption text-text-sub">${h(c.by)} · ${fmtKST(c.at)}</p><p>${h(c.text)}</p></li>`).join("")}</ul></section>
      </aside></div>`;
  }
  const longWarn = (v) => (v && v.length > 20 ? `<p class="text-caption font-bold text-caution-text">⚠ ${v.length}자 — 20자 이내로 줄이면 현장에서 읽기 쉽습니다.</p>` : "");
  function validateCard(d, strict) {
    const errs = [];
    const clean = (a) => a.map((s) => s.trim()).filter(Boolean);
    if (clean(d.keyRisks).length !== 3) errs.push("핵심 위험은 정확히 3개여야 저장됩니다.");
    if (strict) {
      if (!clean(d.ppe).length) errs.push("필수 보호구를 1개 이상 넣어 주세요.");
      if (!clean(d.preActions).length) errs.push("작업 전 조치를 1개 이상 넣어 주세요.");
      const st = d.steps.filter((s) => s.text.trim());
      if (st.length < 5 || st.length > 8) errs.push("작업 순서는 5~8단계여야 합니다.");
      if (!clean(d.prohibited).length) errs.push("금지 행동을 1개 이상 넣어 주세요.");
    }
    return errs;
  }
  function saveCard(status) {
    const t = S.tasks.find((x) => x.id === draft.taskId);
    const errs = validateCard(draft, status === "REVIEW");
    if (errs.length) { document.getElementById("card-err").innerHTML = notice("error", errs.map(h).join("<br>")); return; }
    const clean = (a) => a.map((s) => s.trim()).filter(Boolean);
    let w = workingCard(t);
    if (!w) { w = { id: uid(), version: Math.max(0, ...t.cards.map((c) => c.version)) + 1 }; t.cards.push(w); }
    Object.assign(w, { status, revisedAt: Date.now(), keyRisks: clean(draft.keyRisks), ppe: clean(draft.ppe), preActions: clean(draft.preActions), steps: draft.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text.trim(), photo: s.photo })), prohibited: clean(draft.prohibited), approvedBy: null });
    audit(status === "REVIEW" ? "card.review" : "card.draft", t.name, `${w.version}판`);
    save(); draft = null;
    toast(status === "REVIEW" ? "검수 요청했습니다." : "임시저장했습니다.");
    render();
  }
  function approveCard(taskId) {
    const u = me();
    if (!can(u, "card:approve")) return toast("승인 권한이 없습니다.", "error");
    const t = S.tasks.find((x) => x.id === taskId), w = workingCard(t);
    if (!w || w.status !== "REVIEW") return;
    t.cards.forEach((c) => { if (c.status === "APPROVED") c.status = "ARCHIVED"; });
    w.status = "APPROVED"; w.approvedBy = u.name; w.revisedAt = Date.now();
    audit("card.approve", t.name, `${w.version}판 게시`);
    save(); draft = null;
    toast(`${w.version}판을 게시했습니다. 이전 버전은 이력으로 보관됩니다.`);
    render();
  }
  function quizTab(t, edit) {
    return `<p class="mb-4 text-caption text-text-sub">작업마다 확인 문제 2~3개. 작업자는 그중 하나를 풀고, 틀리면 다른 문제로 다시 풉니다.</p>
      <form id="quiz-form" data-id="${t.id}" class="flex flex-col gap-4">${t.quizzes.map((z, i) => `<fieldset class="card flex flex-col gap-3 p-4" data-q="${i}"><legend class="px-1 text-label">문제 ${i + 1}</legend>
        <input name="q${i}" value="${h(z.q)}" ${edit ? "" : "disabled"} class="field" placeholder="문제">
        ${z.o.map((o, j) => `<label class="flex items-center gap-2"><input type="radio" name="a${i}" value="${j}" ${z.a === j ? "checked" : ""} ${edit ? "" : "disabled"} class="h-6 w-6" aria-label="정답으로"><input name="o${i}_${j}" value="${h(o)}" ${edit ? "" : "disabled"} class="field" placeholder="보기 ${j + 1}"></label>`).join("")}
        <input name="e${i}" value="${h(z.e)}" ${edit ? "" : "disabled"} class="field" placeholder="해설">
        ${edit && t.quizzes.length > 2 ? `<button type="button" data-act="quiz-del" data-v="${i}" class="dbtn self-start">문제 빼기</button>` : ""}</fieldset>`).join("")}
        ${edit ? `<div class="flex gap-2">${t.quizzes.length < 3 ? '<button type="button" data-act="quiz-add" class="btn-secondary w-auto">+ 문제 추가</button>' : ""}<button class="btn-primary w-auto">저장</button></div>` : ""}</form>`;
  }
  function casesTab(t, edit) {
    return `<p class="mb-4 text-caption text-text-sub">사고사례에는 개인 이름을 넣지 않습니다.</p>
      <ul class="mb-6 flex flex-col gap-3">${t.cases.length === 0 ? '<li class="card p-4 text-text-sub">등록된 사고사례가 없습니다.</li>' : ""}${t.cases.map((c) => `<li class="card flex flex-col gap-1 p-4"><p class="text-caption font-bold text-text-sub">${fmtDate(c.at)} · ${h(c.type)}</p><p><b>경위</b> ${h(c.what)}</p><p><b>원인</b> ${h(c.cause)}</p><p><b>대책</b> ${h(c.action)}</p>${edit ? `<button data-act="case-del" data-task="${t.id}" data-v="${c.id}" class="dbtn mt-2 self-start">삭제</button>` : ""}</li>`).join("")}</ul>
      ${edit ? `<form id="case-form" data-id="${t.id}" class="card flex max-w-2xl flex-col gap-3 p-4"><h2 class="text-heading">사고사례 등록</h2>
        <div class="grid grid-cols-2 gap-3"><label><span class="field-label">발생일</span><input type="date" name="at" required class="field"></label><label><span class="field-label">유형</span><select name="type" class="field">${CASE_TYPES.map((k) => `<option>${k}</option>`).join("")}</select></label></div>
        <label><span class="field-label">경위</span><input name="what" required maxlength="200" class="field"></label><label><span class="field-label">원인</span><input name="cause" required maxlength="200" class="field"></label><label><span class="field-label">대책</span><input name="action" required maxlength="200" class="field"></label>
        <button class="btn-primary w-auto self-start">등록</button></form>` : ""}`;
  }

  // QR 출력 (A6 라벨)
  route(/^\/admin\/qr$/, (q) => {
    if (!guard("qr")) return null;
    const sel = new Set((q.ids || "").split(",").filter(Boolean));
    const list = S.tasks.filter((t) => t.published);
    const chosen = list.filter((t) => sel.has(t.id));
    // 파일로 열면 file:// 주소가 들어간다. 주소가 너무 길면(data: 등) 예시 서버 주소를 쓴다.
    const here = location.href.split("#")[0];
    const base = here.length < 300 && !here.startsWith("data:") ? here : "https://ns3.example.com/";
    return adminLayout("/admin/qr", pageTitle("QR 출력", "작업을 고르고 한 번에 인쇄합니다. A6(105×148mm) 라벨.", chosen.length ? '<button data-act="print" class="btn-primary w-auto">인쇄</button>' : "") + `
      <form id="qr-form" class="no-print card mb-6 flex flex-col gap-2 p-4"><div class="flex flex-wrap gap-2">${list.map((t) => `<label class="flex min-h-12 items-center gap-2 rounded-md border border-border-soft px-3"><input type="checkbox" name="id" value="${t.id}" ${sel.has(t.id) ? "checked" : ""} class="h-6 w-6">${h(t.name)}</label>`).join("")}</div>
        <div class="flex gap-2"><button type="button" data-act="qr-all" class="sbtn">전체 선택</button><button class="spbtn">라벨 만들기</button></div>
        <p class="text-caption text-text-sub">체험판 QR에는 이 파일의 주소가 들어갑니다. 실제 운영에서는 서버 주소(APP_URL)로 만들어집니다.</p></form>
      <div class="flex flex-wrap gap-4">${chosen.map((t) => `<div class="label-a6 flex w-[105mm] flex-col items-center justify-between gap-3 border-2 border-text bg-white p-6 text-center" style="min-height:148mm"><p class="text-heading">작업 전 꼭 확인하세요</p><div class="qr w-[70mm]" data-url="${h(base + "#/t/" + t.token)}"></div><div><p class="text-[1.75rem] font-extrabold leading-tight">${h(t.name)}</p><p class="mt-1 text-body text-text-sub">${h(t.equipment)}</p></div><p class="text-caption text-text-sub">냉연 안전 3분 · 휴대폰 카메라로 찍으세요</p></div>`).join("")}</div>`);
  });

  // 사용자 관리
  route(/^\/admin\/users$/, (q) => {
    if (!guard("users")) return null;
    const qq = (q.q || "").trim();
    const list = S.users.filter((x) => !qq || x.name.includes(qq) || (x.no || "").includes(qq) || (x.company || "").includes(qq));
    return adminLayout("/admin/users", pageTitle("사용자 관리", `${S.users.length}명`, '<button data-act="csv-template" class="btn-secondary w-auto">CSV 양식 받기</button><label class="btn-primary inline-flex w-auto cursor-pointer items-center">CSV 일괄 등록<input type="file" accept=".csv,text/csv" class="hidden" data-change="csv-import"></label>') + `
      <div id="import-out"></div>
      <form id="user-search" class="no-print mb-4 flex max-w-xl gap-2"><input name="q" value="${h(qq)}" class="field" placeholder="이름·사번·업체 검색"><button class="btn-primary w-auto">검색</button></form>
      <div class="card overflow-x-auto"><table class="w-full border-collapse text-left"><thead><tr><th class="th">이름</th><th class="th">사번/업체</th><th class="th">소속</th><th class="th">역할</th><th class="th">상태</th><th class="th">관리</th></tr></thead><tbody>
      ${list.map((x) => `<tr><td class="td font-semibold">${h(x.name)}</td><td class="td">${h(x.no || `${x.company} · ${x.phone4}`)}</td><td class="td">${h([x.dept, x.team].filter(Boolean).join(" "))}</td>
        <td class="td"><select data-change="role" data-id="${x.id}" ${x.id === S.session ? "disabled" : ""} class="field min-h-11 w-auto py-1">${Object.entries(ROLE_LABEL).map(([k, l]) => `<option value="${k}" ${x.role === k ? "selected" : ""}>${l}</option>`).join("")}</select></td>
        <td class="td"><span class="${x.status === "LOCKED" ? "font-bold text-danger-text" : x.status === "INACTIVE" ? "text-text-sub" : ""}">${STATUS_LABEL[x.status]}</span></td>
        <td class="td"><div class="flex flex-wrap gap-1"><button data-act="pin-reset" data-id="${x.id}" class="sbtn">PIN 초기화</button>${x.status === "LOCKED" ? `<button data-act="unlock" data-id="${x.id}" class="sbtn">잠금 해제</button>` : ""}${x.id !== S.session ? (x.status === "INACTIVE" ? `<button data-act="activate" data-id="${x.id}" class="sbtn">다시 사용</button>` : `<button data-act="deactivate" data-id="${x.id}" class="dbtn">비활성화</button>`) : ""}</div></td></tr>`).join("")}
      </tbody></table></div>`);
  });
  function importCsv(text) {
    const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
    const head = lines.shift()?.split(",").map((s) => s.trim());
    const want = ["사번", "이름", "공정", "조", "업체", "휴대폰 뒷자리", "역할"];
    if (!head || want.some((w, i) => head[i] !== w)) return { error: "첫 줄이 양식과 다릅니다. 'CSV 양식 받기'로 받은 파일을 써 주세요." };
    const roleMap = { 작업자: "WORKER", 관리감독자: "SUPERVISOR", 안전관리자: "SAFETY_ADMIN", WORKER: "WORKER", SUPERVISOR: "SUPERVISOR", SAFETY_ADMIN: "SAFETY_ADMIN" };
    const errs = [], add = [];
    lines.forEach((l, i) => {
      const [no, name, dept, team, company, phone4, role] = l.split(",").map((s) => s.trim());
      const n = i + 2;
      if (!name) return errs.push(`${n}행: 이름이 없습니다.`);
      if (!no && !(company && /^\d{4}$/.test(phone4 || ""))) return errs.push(`${n}행: 사번 또는 (업체 + 휴대폰 뒷자리 4자리)가 필요합니다.`);
      if (no && !/^\d{4,10}$/.test(no)) return errs.push(`${n}행: 사번은 숫자 4~10자리입니다.`);
      if (no && (S.users.some((u) => u.no === no) || add.some((u) => u.no === no))) return errs.push(`${n}행: 사번 ${no}은(는) 이미 있습니다.`);
      if (!roleMap[role || "작업자"]) return errs.push(`${n}행: 역할은 작업자/관리감독자/안전관리자 중 하나입니다.`);
      add.push({ id: uid(), no: no || null, name, dept: dept || "", team: team || null, company: company || null, phone4: phone4 || null, role: roleMap[role || "작업자"], status: "ACTIVE", pin: String(Math.floor(1000 + Math.random() * 9000)), failed: 0 });
    });
    if (errs.length) return { error: errs.slice(0, 10).join("\n") + (errs.length > 10 ? `\n외 ${errs.length - 10}건` : "") + "\n아무도 등록하지 않았습니다. 고친 뒤 다시 올려 주세요." };
    S.users.push(...add);
    audit("user.import", `${add.length}명`);
    save();
    return { added: add };
  }

  // 감사 기록 (읽기 전용)
  route(/^\/admin\/audit$/, () => {
    if (!guard("users")) return null;
    const list = [...S.audit].reverse().slice(0, 200);
    return adminLayout("/admin/audit", pageTitle("감사 기록", "추가만 되고 고치거나 지울 수 없습니다. 최근 200건.") + `<div class="card overflow-x-auto"><table class="w-full border-collapse text-left"><thead><tr><th class="th">시각</th><th class="th">누가</th><th class="th">무엇을</th><th class="th">대상</th><th class="th">내용</th></tr></thead><tbody>${list.length === 0 ? '<tr><td colspan="5" class="td text-text-sub">아직 기록이 없습니다.</td></tr>' : ""}${list.map((a) => `<tr><td class="td whitespace-nowrap">${fmtKST(a.at)}</td><td class="td">${h(a.actor)}</td><td class="td"><code>${h(a.action)}</code></td><td class="td">${h(a.target)}</td><td class="td">${h(a.detail)}</td></tr>`).join("")}</tbody></table></div>`);
  });

  // ───────── 이미지 줄이기 ─────────
  function shrink(file, max = 1000) {
    return new Promise((res, rej) => {
      if (!file.type.startsWith("image/")) return rej(new Error("이미지 파일만 올릴 수 있습니다."));
      if (file.size > 15 * 1024 * 1024) return rej(new Error("사진이 너무 큽니다 (15MB 이하)."));
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL("image/jpeg", 0.7));
      };
      img.onerror = () => rej(new Error("사진을 읽지 못했습니다."));
      img.src = URL.createObjectURL(file);
    });
  }

  // ───────── 이벤트 ─────────
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    const v = b.dataset.v, act = b.dataset.act;
    const u = me();
    switch (act) {
      case "demo-reset":
        if (confirm("체험판 데이터를 처음 상태로 되돌릴까요? 이 브라우저에서 바꾼 내용이 모두 사라집니다.")) { localStorage.removeItem(KEY); S = seed(); save(); draft = null; go("/login"); render(); }
        break;
      case "login-tab": loginTab = v; pin = ""; flash = null; render(); break;
      case "pin": if (v === "clear") pin = ""; else if (v === "back") pin = pin.slice(0, -1); else if (pin.length < 4) pin += v; syncPin(); break;
      case "quick-login": doLogin(S.users.find((x) => x.no === v), new URLSearchParams(location.hash.split("?")[1] || "").get("next")); break;
      case "logout": audit("auth.logout", u?.name); S.session = null; save(); go("/login"); break;
      case "risk": riskChecks[+v] = !riskChecks[+v]; updateRisk(); break;
      case "step": stepGo(stepIdx + +v); break;
      case "to-quiz": go(`/t/${v}/quiz${b.dataset.retry === "1" ? "?retry=1" : ""}`); break;
      case "choose":
        if (quizState.answered) break;
        quizState.choice = +v;
        document.querySelectorAll(".opt").forEach((o) => { const on = o === b; o.setAttribute("aria-checked", on); o.classList.toggle("border-primary", on); o.classList.toggle("bg-primary", on); o.classList.toggle("text-white", on); o.classList.toggle("border-border", !on); o.classList.toggle("bg-surface", !on); });
        { const ab = document.getElementById("ans-btn"); ab.disabled = false; ab.textContent = "답 확인"; }
        break;
      case "answer": answer(); break;
      case "sign": sign(); break;
      case "feedback": {
        const el = document.getElementById("fb"), text = el.value.trim();
        if (text.length < 2) return toast("의견을 두 글자 이상 적어 주세요.", "error");
        S.feedback.push({ id: uid(), taskId: v, userId: u.id, text, at: Date.now() }); audit("card.feedback", S.tasks.find((t) => t.id === v)?.name); save();
        el.value = ""; toast("의견을 보냈습니다. 고맙습니다.");
        break;
      }
      case "rep-tab": rep.tab = v; rep.msg = null; render(); break;
      case "rep-type": rep.type = v; render(); break;
      case "rep-photo-del": rep.photos.splice(+v, 1); render(); break;
      case "rep-submit": submitReport(); break;
      case "export-checks": {
        const d = dashData(u, b.dataset.date, b.dataset.process, b.dataset.team);
        csvDownload(`확인기록_${b.dataset.date}.csv`, [["날짜", "이름", "소속", "작업", "카드 버전", "시각", "첫 시도 정답"], ...d.logs.sort((a, c) => a.at - c.at).map((l) => { const w = S.users.find((x) => x.id === l.userId), t = S.tasks.find((x) => x.id === l.taskId); return [ymd(l.at), w?.name, [w?.company, w?.dept, w?.team].filter(Boolean).join(" "), t?.name, l.ver, fmtTime(l.at), l.first ? "O" : "X"]; })]);
        audit("export.checks", b.dataset.date); save();
        break;
      }
      case "export-reports": {
        const sc = scopeOf(u);
        const rs = S.reports.filter((r) => sc.all ? !b.dataset.process || r.process === b.dataset.process : r.process === sc.process);
        csvDownload(`제보목록_${b.dataset.date}.csv`, [["접수일시", "유형", "위치", "내용", "상태", "조치 내용", "처리자", "처리일시", "14일 경과"], ...rs.map((r) => [fmtDate(r.createdAt) + " " + fmtTime(r.createdAt), REPORT_TYPE[r.type], r.location, r.content, REPORT_STATUS[r.status], r.actionNote, r.handledBy || "", r.handledAt ? fmtDate(r.handledAt) : "", overdue(r) ? "O" : ""])]);
        audit("export.reports", b.dataset.date); save();
        break;
      }
      case "task-new": {
        if (!can(u, "content:edit")) return;
        const t = { id: uid(), token: uid() + uid(), name: "새 작업", process: "산세", equipment: "설비명", risk: "MID", published: false, cards: [], quizzes: [{ id: uid(), q: "", o: ["", "", ""], a: 0, e: "" }, { id: uid(), q: "", o: ["", "", ""], a: 0, e: "" }], cases: [] };
        S.tasks.push(t); audit("task.create", t.name); save(); go(`/admin/content/${t.id}?tab=info`);
        break;
      }
      case "draft-add": draft[b.dataset.key].push(b.dataset.key === "steps" ? { text: "", photo: IMG.step } : ""); render(); break;
      case "draft-del": draft[b.dataset.key].splice(+b.dataset.i, 1); render(); break;
      case "card-save": saveCard("DRAFT"); break;
      case "card-review": saveCard("REVIEW"); break;
      case "card-approve": approveCard(draft.taskId); break;
      case "card-reject": { const t = S.tasks.find((x) => x.id === draft.taskId), w = workingCard(t); w.status = "DRAFT"; audit("card.reject", t.name, `${w.version}판`); save(); draft = null; render(); break; }
      case "comment": {
        const el = document.getElementById("cmt"), text = el.value.trim();
        if (!can(u, "card:comment") || text.length < 2) return;
        S.comments.push({ id: uid(), taskId: v, by: `${u.name} (${ROLE_LABEL[u.role]})`, text, at: Date.now() }); audit("card.comment", S.tasks.find((t) => t.id === v)?.name); save(); render();
        break;
      }
      case "quiz-add": { const t = S.tasks.find((x) => x.id === document.getElementById("quiz-form").dataset.id); t.quizzes.push({ id: uid(), q: "", o: ["", "", ""], a: 0, e: "" }); save(); render(); break; }
      case "quiz-del": { const t = S.tasks.find((x) => x.id === document.getElementById("quiz-form").dataset.id); t.quizzes.splice(+v, 1); audit("quiz.update", t.name); save(); render(); break; }
      case "case-del": { if (!confirm("이 사고사례를 삭제할까요?")) return; const t = S.tasks.find((x) => x.id === b.dataset.task); t.cases = t.cases.filter((c) => c.id !== v); audit("case.delete", t.name); save(); render(); break; }
      case "qr-all": document.querySelectorAll('#qr-form input[name="id"]').forEach((c) => (c.checked = true)); break;
      case "print": window.print(); break;
      case "csv-template": csvDownload("사용자_등록_양식.csv", [["사번", "이름", "공정", "조", "업체", "휴대폰 뒷자리", "역할"], ["100101", "가상직원", "산세", "A조", "", "", "작업자"], ["", "가상협력", "산세", "B조", "OO기공", "1234", "작업자"]]); break;
      case "pin-reset": {
        const x = S.users.find((y) => y.id === b.dataset.id);
        x.pin = String(Math.floor(1000 + Math.random() * 9000)); x.failed = 0; if (x.status === "LOCKED") x.status = "ACTIVE";
        audit("user.pin_reset", x.name); save(); render();
        document.getElementById("import-out").innerHTML = `<div class="mb-4">${notice("info", `${h(x.name)}님의 새 PIN: <b class="text-heading tabular-nums">${x.pin}</b> — 이 화면에서 한 번만 보여 줍니다. 본인에게 직접 전달하세요.`)}</div>`;
        break;
      }
      case "unlock": { const x = S.users.find((y) => y.id === b.dataset.id); x.status = "ACTIVE"; x.failed = 0; audit("user.unlock", x.name); save(); render(); break; }
      case "deactivate": { const x = S.users.find((y) => y.id === b.dataset.id); if (!confirm(`${x.name}님을 비활성화할까요? 로그인할 수 없게 됩니다. (기록은 남습니다)`)) return; x.status = "INACTIVE"; audit("user.deactivate", x.name); save(); render(); break; }
      case "activate": { const x = S.users.find((y) => y.id === b.dataset.id); x.status = "ACTIVE"; audit("user.activate", x.name); save(); render(); break; }
    }
  });

  document.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target, fd = new FormData(f), u = me();
    switch (f.getAttribute("id")) {
      case "login": tryLogin(f); break;
      case "search": go("/?q=" + encodeURIComponent(fd.get("q").trim())); break;
      case "user-search": go("/admin/users?q=" + encodeURIComponent(fd.get("q").trim())); break;
      case "dash-filter": go("/admin?" + new URLSearchParams([...fd.entries()].filter(([, v]) => v)).toString()); break;
      case "qr-form": go("/admin/qr?ids=" + fd.getAll("id").join(",")); break;
      case "report-form": {
        if (!can(u, "report")) return;
        const r = S.reports.find((x) => x.id === f.dataset.id);
        const st = fd.get("status");
        if (!REPORT_STATUS[st]) return;
        if (st === "DONE" && !String(fd.get("note")).trim()) return toast("완료로 바꾸려면 조치 내용을 적어 주세요.", "error");
        r.actionNote = String(fd.get("note")).trim().slice(0, 1000);
        if (r.status !== st || r.actionNote) { r.handledBy = u.name; r.handledAt = Date.now(); }
        audit("report.update", r.location, `${REPORT_STATUS[r.status]} → ${REPORT_STATUS[st]}`);
        r.status = st; save(); toast("저장했습니다."); render();
        break;
      }
      case "task-form": {
        if (!can(u, "content:edit")) return;
        const t = S.tasks.find((x) => x.id === f.dataset.id);
        const name = String(fd.get("name")).trim(), equipment = String(fd.get("equipment")).trim(), process = String(fd.get("process")).trim();
        if (!name || !equipment || !process) return toast("작업명·공정·설비명을 모두 넣어 주세요.", "error");
        const pub = fd.get("published") === "on";
        if (pub && !published(t)) return toast("승인된 안전카드가 있어야 게시할 수 있습니다.", "error");
        if (pub && t.quizzes.filter((z) => z.q.trim()).length < 2) return toast("확인 문제가 2개 이상 있어야 게시할 수 있습니다.", "error");
        Object.assign(t, { name, equipment, process, risk: fd.get("risk"), published: pub });
        audit("task.update", t.name, pub ? "게시" : "숨김"); save(); toast("저장했습니다."); render();
        break;
      }
      case "quiz-form": {
        if (!can(u, "content:edit")) return;
        const t = S.tasks.find((x) => x.id === f.dataset.id);
        const qs = t.quizzes.map((z, i) => ({ id: z.id, q: String(fd.get("q" + i)).trim(), o: [0, 1, 2].map((j) => String(fd.get(`o${i}_${j}`)).trim()), a: +fd.get("a" + i), e: String(fd.get("e" + i)).trim() }));
        if (qs.length < 2 || qs.length > 3) return toast("확인 문제는 2~3개여야 합니다.", "error");
        if (qs.some((z) => !z.q || z.o.some((o) => !o) || !z.e)) return toast("문제·보기 3개·해설을 모두 채워 주세요.", "error");
        t.quizzes = qs; audit("quiz.update", t.name); save(); toast("저장했습니다."); render();
        break;
      }
      case "case-form": {
        if (!can(u, "content:edit")) return;
        const t = S.tasks.find((x) => x.id === f.dataset.id);
        t.cases.push({ id: uid(), at: new Date(fd.get("at")).getTime(), type: fd.get("type"), what: String(fd.get("what")).trim(), cause: String(fd.get("cause")).trim(), action: String(fd.get("action")).trim(), photo: IMG.case });
        audit("case.create", t.name); save(); toast("등록했습니다."); render();
        break;
      }
    }
  });

  document.addEventListener("input", (e) => {
    const el = e.target, c = el.dataset.change;
    if (c === "draft") { draft[el.dataset.key][+el.dataset.i] = el.value; warnAfter(el); }
    if (c === "draft-step") { draft.steps[+el.dataset.i].text = el.value; warnAfter(el); }
    if (c === "rep-content") rep.content = el.value;
  });
  function warnAfter(el) {
    let w = el.nextElementSibling;
    if (w && w.tagName === "P") w.remove();
    if (el.value.length > 20) el.insertAdjacentHTML("afterend", longWarn(el.value));
  }
  document.addEventListener("change", async (e) => {
    const el = e.target, c = el.dataset.change, u = me();
    try {
      if (c === "rep-eq") rep.equipment = el.value;
      if (c === "rep-anon") rep.anonymous = el.checked;
      if (c === "rep-photo") {
        const files = [...el.files].slice(0, 3 - rep.photos.length);
        for (const f of files) rep.photos.push(await shrink(f, 900));
        render();
      }
      if (c === "step-photo") { draft.steps[+el.dataset.i].photo = await shrink(el.files[0], 800); render(); }
      if (c === "role") {
        const x = S.users.find((y) => y.id === el.dataset.id);
        if (!can(u, "users") || x.id === S.session) return;
        audit("user.role", x.name, `${ROLE_LABEL[x.role]} → ${ROLE_LABEL[el.value]}`);
        x.role = el.value; save(); toast(`${x.name}님의 역할을 바꿨습니다.`);
      }
      if (c === "csv-import") {
        const buf = await el.files[0].arrayBuffer();
        let text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("�")) text = new TextDecoder("euc-kr").decode(buf); // 엑셀 기본 저장(EUC-KR)도 받는다
        const res = importCsv(text);
        render();
        document.getElementById("import-out").innerHTML = `<div class="mb-4">${res.error ? notice("error", h(res.error).replace(/\n/g, "<br>")) : notice("ok", `${res.added.length}명을 등록했습니다. 초기 PIN은 지금 한 번만 보여 줍니다.<br>${res.added.map((a) => `${h(a.name)}: <b class="tabular-nums">${a.pin}</b>`).join(" · ")}`)}</div>`;
      }
    } catch (err) { toast(err.message, "error"); }
  });

  // QR 그리기 (라벨 화면)
  new MutationObserver(() => {
    document.querySelectorAll(".qr:not([data-done])").forEach((el) => {
      el.dataset.done = 1;
      window.QRCode.toString(el.dataset.url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }, (err, svg) => { el.innerHTML = err ? '<p class="text-caption text-danger-text">주소가 너무 길어 QR을 만들지 못했습니다.</p>' : svg; });
    });
  }).observe($app, { childList: true, subtree: true });

  render();
})();
