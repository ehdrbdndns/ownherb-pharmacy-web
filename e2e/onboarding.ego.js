// ego-browser e2e: 단계별 온보딩 흐름 (이슈 #120 → #123 → #124). 휴대폰 390×844 · PC 1440×900.
//   처음 연 사람: 앱 시작(탭 없음 · 로고는 화면 안 OWNHERB 하나 · 단추 둘) → [이름 · 전화번호로 시작] → 연결 → 동의 → 예약 없는 홈('아직 예약이 없어요' · '상담 예약하기' 칸 · 탭 넷)
//   → 칸 → 날짜 · 시간 → [그만두기] → 예약 없는 홈
//   → 처음으로 → [아직 예약 전이에요 · 상담 예약하기] → 바로 날짜 · 시간 → 연결(고른 시각) → 동의 → 예약 확인(같은 시각) → 신청
//   → 원문 A 모양 '예약 확인 중'(머리 로고 줄 없음 · 탭 넷 · 잠긴 '상담 전 체크하기' 칸 · 4시간 안내 · 바꾸기 · 취소) → 잠긴 칸 누름(안 열림) · 주소 /check도 안 열림
//   → 하루 넘김 = 4시간 안에 확정 안 됨 → 예약 없는 홈 + 까닭 한 줄(탭 넷) → 칸 → 신청 → 시연 페이지 '거절' → 예약 없는 홈 + 까닭 한 줄
//   → 신청 → 시연 페이지 '예약 확정' → 'OOO 님 · 상담까지 1일' · 칸 열림 → 하루 넘김 → '오늘 상담이 있어요'
//   → 하루 넘김 · 시연 페이지 '수령 완료' → 6단계 탭 넷 → [다음 상담 예약] → 신청 → '다음 상담 · 예약 확인 중'(칸 없음) → 확정 → '다음 상담까지 n일' + 카드 안 체크 칸
//   화면마다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh onboarding   (스크린샷: SHOTS=/절대/경로 e2e/run-e2e.sh onboarding)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";
const CODE = "123456"; // src/mock/booking.ts DEMO_CODE

const task = await taskSpace(`pharmacy-web e2e onboarding ${Date.now()}`);
const p = (await task.pages())[0] ?? (await task.newPage());
// 시연 조정 페이지 — 같은 작업 공간의 두 번째 탭. 고객 화면 위에는 시연 판이 없다 (2026-12-15). 여기서 누르면 고객 탭(p)이 새로 고침 없이 바뀐다
const d = await task.newPage();
await d.goto(APP + "/demo", { timeout: 30000 });
const log = [];
let failed = false;
const step = async (name, fn) => {
  try { const r = await fn(); log.push("OK   " + name + (r ? " :: " + r : "")); }
  catch (e) { failed = true; log.push("FAIL " + name + " :: " + String(e.message || e).split("\n")[0]); }
};
const ev = (fn, a = null) => p.evaluate(fn, a);
const tid = (id) => `[data-testid="${id}"]`;
const device = async (w, h, mobile) => {
  await p.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, mobile });
  await p.cdp("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
};
const waitH1 = (t) => p.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, t, { timeout: 15000 });
/** 시연 페이지(d)에서 단추 하나를 누르고 결과 한 줄을 돌려준다 */
const demo = async (testid) => {
  await d.click(tid(testid), { label: "시연 페이지 동작" });
  const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
  return r;
};
/** 달력에서 '오늘 + offset일' 칸을 누른다 (오늘 칸의 data-date 기준, 그 날이 다음 달이면 먼저 '다음 달') — 예약 날짜 범위는 오늘부터 7일 */
const pickDay = async (offset, label = "날짜 고르기") => {
  const date = await ev((o) => { const t = document.querySelector(".book-days [data-today]")?.dataset.date; return t ? new Date(Date.parse(t + "T00:00:00Z") + o * 86400e3).toISOString().slice(0, 10) : null; }, offset);
  if (!date) throw new Error("달력에 오늘 칸이 없어요");
  const sel = `.book-days [data-date="${date}"]`;
  if (!(await ev((s) => !!document.querySelector(s), sel))) await p.click("loc=role:button[name='다음 달']", { label: "다음 달" });
  await p.click(sel, { label });
};
/** 달력에서 오늘 + n일(0 = 오늘)을 누르고, 그날 빈 시간 가운데 skip번째를 누른 뒤 [다음] */
const pickSlot = async (dayIndex, skip = 0) => {
  await p.waitForSelector(".book-days button", { state: "visible", timeout: 15000 });
  await pickDay(dayIndex);
  const t = await ev((skip) => [...document.querySelectorAll(".book-slots button:not(:disabled)")][skip]?.getAttribute("aria-label"), skip);
  if (!t) throw new Error("빈 시간이 없어요");
  await p.click(`loc=role:button[name='${t}']`, { label: "시간 고르기" });
  await p.click("loc=role:button[name='다음']", { label: "다음" });
  return t;
};

// 디자인 기준 잣대 (parts.ego.js measure를 화면 전체용으로: 고객 화면만 잰다)
const measure = () => ev(() => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0)) return c.slice(0, 3); } return [255, 255, 255]; };
  const visible = (el) => { const st = getComputedStyle(el), r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden"; };
  const mine = (el) => !el.closest(".ui-visually-hidden");
  let minFont = 99, minInputFont = 99, minTap = 999, minContrast = 99, worst = "", tapWorst = "";
  const all = [...document.body.querySelectorAll("*")].filter((el) => mine(el) && visible(el));
  for (const el of all) {
    const st = getComputedStyle(el);
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      minFont = Math.min(minFont, parseFloat(st.fontSize));
      const c = ratio(rgb(st.color).slice(0, 3), bgOf(el));
      if (c < minContrast) { minContrast = c; worst = `${el.className || el.tagName} "${el.textContent.trim().slice(0, 12)}"`; }
    }
    if (el.matches("input, textarea, select")) minInputFont = Math.min(minInputFont, parseFloat(st.fontSize));
    if (el.matches("button, a[href], input, select, textarea")) {
      const r = el.getBoundingClientRect(), t = Math.min(r.height, r.width);
      if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.tagName; }
    }
  }
  // 고정 띠(아래 탭) 밑 · 바로 옆을 지나가는 본문 단추는 사이를 재지 않는다 — check · journey와 같은 잣대 (#122 탭이 생기며 붙임)
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"]')];
  const reachable = (el) => {
    if (overlays.some((o) => o.contains(el))) return true;
    const r = el.getBoundingClientRect();
    return !overlays.some((o) => { const q = o.getBoundingClientRect(), m = 8; return r.left < q.right + m && r.right > q.left - m && r.top < q.bottom + m && r.bottom > q.top - m; });
  };
  const taps = all.filter((e) => e.matches("button, a[href], input, select, textarea") && reachable(e)).map((e) => e.getBoundingClientRect());
  let minGap = 999;
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) {
    const a = taps[i], b = taps[j];
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (dx < 0 && dy < 0) continue;
    const gap = dx < 0 ? dy : dy < 0 ? dx : Math.max(dx, dy);
    if (gap < 40) minGap = Math.min(minGap, gap);
  }
  return { minFont, minInputFont: minInputFont === 99 ? null : minInputFont, minTap: Math.round(minTap), tapWorst, minGap: Math.round(minGap), minContrast: +minContrast.toFixed(2), worst, overflowX: document.documentElement.scrollWidth > innerWidth };
});
const checkDesign = async (label) => {
  await p.waitForTimeout(300); // 색 바뀜(--motion-duration 150ms)이 끝난 뒤 잰다
  const m = await measure();
  const bad = [];
  if (m.minFont < 14) bad.push(`글자 ${m.minFont}`);
  if (m.minInputFont !== null && m.minInputFont < 16) bad.push(`입력 글자 ${m.minInputFont}`);
  if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
  if (m.minGap < 8) bad.push(`누르는 곳 사이 ${m.minGap}`);
  if (m.minContrast < 4.5) bad.push(`대비 ${m.minContrast} ${m.worst}`);
  if (m.overflowX) bad.push("가로 넘침");
  if (bad.length) throw new Error(`${label}: ${bad.join(" · ")}`);
  return `글자 ${m.minFont} · 누르는 곳 ${m.minTap} · 사이 ${m.minGap} · 대비 ${m.minContrast}`;
};

const h1Has = (t) => p.waitForFunction((t) => (document.querySelector("main h1")?.textContent || "").includes(t), t, { timeout: 15000 });
const waitSel = (s) => p.waitForSelector(tid(s), { state: "visible", timeout: 15000 });
const has = (sel) => ev((sel) => !!document.querySelector(sel), sel);
/** 주 메뉴 탭 이름(순서) · 메뉴 안 단추 수 · aria-disabled 수 (#123 — 탭은 늘 넷, 잠긴 탭 없음) */
const tabState = () => ev(() => {
  const nav = document.querySelector('[data-testid="main-nav"]');
  if (!nav) return { names: [], buttons: 0, disabled: 0 };
  const names = [...nav.querySelectorAll("li .shell-tab-label")].map((e) => e.textContent.trim());
  return { names, buttons: nav.querySelectorAll("button").length, disabled: nav.querySelectorAll("[aria-disabled]").length };
});
const FOUR = "홈,상담,내 경과,내 정보";
/** 홈의 '상담 전 체크하기' 칸 상태 (open · locked · sent · 없음) */
const slotState = () => ev(() => document.querySelector('[data-testid="check-card"]')?.getAttribute("data-state") || "");
/** 로고 링크 수 · 틀 머리 로고 줄 유무 */
const logos = () => ev(() => ({ links: document.querySelectorAll('a[aria-label="오너브 처음 화면"]').length, head: !!document.querySelector(".onb-head, .shell-top") }));
/** 연결 · 동의 (이름 · 휴대폰 · 인증번호 → 전체 동의). 연결 화면에서 시작 */
const linkAndConsent = async (shotLink, shotConsent) => {
  await waitH1("앱 연결");
  await p.fill('input[autocomplete="name"]', "김지수");
  await p.fill('input[type="tel"]', "010-1234-5678");
  await p.click("loc=role:button[name='인증번호 받기']", { label: "인증번호 받기" });
  await p.waitForSelector('input[autocomplete="one-time-code"]', { state: "visible", timeout: 5000 });
  await p.fill('input[autocomplete="one-time-code"]', CODE);
  if (shotLink) await shotLink();
  const d1 = await checkDesign("앱 연결");
  await p.click("loc=role:button[name='확인']", { label: "확인" });
  await h1Has("동의 설정을 해 주세요");
  if (shotConsent) await shotConsent();
  const d2 = await checkDesign("앱 동의");
  await p.click("loc=role:checkbox[name='전체 동의 (선택 포함)']", { label: "전체 동의" });
  await p.click("loc=role:button[name='동의하고 시작']", { label: "동의하고 시작" });
  return `연결 ${d1} · 동의 ${d2}`;
};
const textOf = (sel) => ev((sel) => document.querySelector(sel)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
/** 시연 페이지 '날짜 넘기기'. 고객 탭은 storage 이벤트로 조금 뒤 바뀐다 — 홈 날짜가 있으면 바뀔 때까지, 없으면 잠깐 기다린다 */
const advance = async (n) => {
  const before = await p.evaluate(() => document.querySelector('[data-testid="today"]')?.textContent ?? null);
  await d.fill(tid("demo-days"), String(n));
  await d.click(tid("demo-advance"), { label: "날짜 넘기기" });
  if (before === null) await p.waitForTimeout(400);
  else await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 10000 });
};
/** 예약 없는 홈의 '상담 예약하기' 칸 → 날짜 · 시간 (#124) */
const toBook = async () => {
  await p.click(tid("book-slot"), { label: "상담 예약하기" });
  await waitH1("상담 예약");
};
const request = async (day) => {
  if (await has(tid("book-slot"))) await toBook();
  await waitH1("상담 예약");
  const t = await pickSlot(day);
  await waitH1("예약 확인");
  await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
  return t;
};

async function journey(S) {
  const shot = (n, full = true) => p.screenshot({ path: `${SHOTS}/onboarding-${S.key}-${n}.png`, fullPage: full });
  await device(S.w, S.h, S.mobile);

  await step(`${S.name}: 처음 연 사람 → 앱 시작 (탭 없음 · 로고 하나 · 단추 둘 · 의료 행위 아님 안내)`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 });
    await demo("demo-reset");
    await waitSel("start");
    if (await has(tid("main-nav"))) throw new Error("탭이 보여요");
    if (!(await has(tid("onboarding-frame")))) throw new Error("온보딩 틀이 아니에요");
    const l = await logos();
    if (l.links !== 1 || l.head) throw new Error("로고 " + JSON.stringify(l));
    const r = await ev(() => ({ book: !!document.querySelector('main a[href="/book"]'), start: !!document.querySelector('main a[href="/start/link"]'), naver: /네이버/.test(document.querySelector("main").textContent) }));
    if (!r.book || !r.start || r.naver) throw new Error(JSON.stringify(r));
    await shot("01-start");
    return `${await textOf("main h1")} · ${await checkDesign("앱 시작")}`;
  });
  await step(`${S.name}: [이름 · 전화번호로 시작] → 연결 → 동의 → 예약 없는 홈 ('아직 예약이 없어요' · '상담 예약하기' 칸 · 탭 넷 · 날짜 화면 아님)`, async () => {
    await p.click("loc=role:link[name='이름 · 전화번호로 시작']", { label: "이름 · 전화번호로 시작" });
    const dz = await linkAndConsent(() => shot("02-link"), () => shot("03-consent"));
    await waitH1("아직 예약이 없어요");
    const hero = await textOf(tid("stage-none"));
    if (!hero.includes("김지수 님")) throw new Error(hero);
    if (await has(".book-days")) throw new Error("날짜 · 시간이 바로 떠요");
    if (await has(tid("stage-ended"))) throw new Error("까닭 줄이 보여요");
    const slot = await ev(() => { const a = document.querySelector('[data-testid="book-slot"]'); return a && { href: a.getAttribute("href"), text: a.textContent.trim(), glow: a.classList.contains("glow-box") }; });
    if (!slot || slot.href !== "/book" || slot.text !== "상담 예약하기" || !slot.glow) throw new Error("칸 " + JSON.stringify(slot));
    await p.waitForSelector(tid("main-nav"), { state: "visible", timeout: 15000 });
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("탭 넷이 아님");
    const l = await logos();
    if (l.links !== 1 || l.head) throw new Error("로고 " + JSON.stringify(l));
    await shot("04-nobook-home", false);
    return `${dz} · ${await checkDesign("예약 없는 홈")}`;
  });
  await step(`${S.name}: '상담 예약하기' 칸 → 날짜 · 시간 → [그만두기] → 예약 없는 홈`, async () => {
    await toBook();
    if (!(await has('main a[href="/"].ui-btn--quiet'))) throw new Error("그만두기 없음");
    const dz = await checkDesign("날짜 · 시간");
    await p.click('main a[href="/"].ui-btn--quiet', { label: "그만두기" });
    await waitH1("아직 예약이 없어요");
    return dz;
  });
  await step(`${S.name}: 처음으로 → [아직 예약 전이에요 · 상담 예약하기] → 바로 날짜 · 시간 → 연결(고른 시각) → 동의 → 예약 확인(같은 시각) → 신청`, async () => {
    await demo("demo-reset");
    await waitSel("start");
    await p.click('main a[href="/book"]', { label: "아직 예약 전이에요 · 상담 예약하기" });
    await waitH1("상담 예약");
    const t = await pickSlot(2);
    await waitH1("앱 연결");
    const lead = await textOf(".book-lead");
    if (!lead.includes(t)) throw new Error("연결 화면에 고른 시각 없음 " + lead);
    const dz = await linkAndConsent();
    await waitH1("예약 확인");
    const sum = await textOf(".book-summary");
    if (!sum.includes(t)) throw new Error("예약 확인에 고른 시각 없음 " + sum);
    await shot("05-confirm");
    const dc = await checkDesign("예약 확인");
    await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
    await waitSel("stage-pending");
    return `${t} · ${dz} · 확인 ${dc}`;
  });
  await step(`${S.name}: '예약 확인 중' 원문 모양 — 로고 하나(머리 줄 없음) · 탭 넷 · 잠긴 체크 칸 · 4시간 안내 · 바꾸기 · 취소 · 예약 카드 · 알림 카드 없음`, async () => {
    await waitH1("예약 확인 중");
    const hero = await textOf(tid("stage-pending"));
    if (!/확정되지 않으면 예약이 닫혀요 \(신청 뒤 4시간\)/.test(hero) || !hero.includes("첫 상담 · 현대백화점 판교점") || !hero.includes("김지수 님")) throw new Error(hero);
    if (!(await has(`${tid("stage-pending")} a[href="/me"]`))) throw new Error("바꾸기 · 취소 링크 없음");
    if (await has('main a[href^="/check"]')) throw new Error("승인 전인데 체크 링크");
    if ((await slotState()) !== "locked" || !(await textOf(tid("check-card"))).includes("예약이 확정되면 열려요")) throw new Error("칸 " + (await slotState()));
    if (await has(tid("booking-card")) || await has('[aria-label="알림"]')) throw new Error("예약 · 알림 카드가 남음");
    await p.waitForSelector(tid("main-nav"), { state: "visible", timeout: 15000 });
    const tabs = await tabState();
    if (tabs.names.join(",") !== FOUR || tabs.buttons || tabs.disabled) throw new Error("탭 " + JSON.stringify(tabs));
    const l = await logos();
    if (l.links !== 1 || l.head) throw new Error("로고 " + JSON.stringify(l));
    await shot("06-pending", false);
    return `${tabs.names.join(" · ")} · ${await checkDesign("확인 중")}`;
  });
  await step(`${S.name}: 잠긴 '상담 전 체크하기' 칸을 눌러도 체크가 열리지 않는다 · 주소로 와도 안 열림`, async () => {
    const at = await ev(() => { const r = document.querySelector('[data-testid="check-card"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.click(at.x, at.y, { label: "잠긴 상담 전 체크 칸" });
    await p.waitForTimeout(400);
    if (!(await has(tid("stage-pending"))) || (await ev(() => location.pathname)) !== "/") throw new Error("화면이 바뀜");
    await p.goto(APP + "/check", { timeout: 30000 });
    await p.waitForFunction(() => /예약이 확정되면 상담 전 체크를 할 수 있어요/.test(document.querySelector("main")?.textContent || ""), null, { timeout: 15000 });
    const dz = await checkDesign("주소 /check");
    await p.click(`${tid("main-nav")} a[href="/"]`, { label: "홈 탭" });
    await waitSel("stage-pending");
    return dz;
  });
  await step(`${S.name}: 하루 넘김 → 4시간 안에 확정 안 됨 → 예약 없는 홈 + 까닭 한 줄 (탭 넷)`, async () => {
    await advance(1);
    await waitSel("stage-ended");
    await waitH1("아직 예약이 없어요");
    const t = await textOf(tid("stage-ended"));
    if (!/4시간 안에 확정되지 않아 닫혔어요/.test(t)) throw new Error(t);
    if (await has(".book-days")) throw new Error("날짜 · 시간이 바로 떠요");
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("만료 뒤 탭 넷이 아님");
    await shot("07-expired", false);
    return `${t} · ${await checkDesign("만료")}`;
  });
  await step(`${S.name}: 칸 → 다시 신청 → 시연 페이지 '거절' → 예약 없는 홈 + 까닭 한 줄`, async () => {
    await request(1);
    await waitSel("stage-pending");
    await demo("demo-decline");
    await waitSel("stage-ended");
    await waitH1("아직 예약이 없어요");
    const t = await textOf(tid("stage-ended"));
    if (!/예약은 상담이 어려워요/.test(t)) throw new Error(t);
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("거절 뒤 탭 넷이 아님");
    await shot("08-declined", false);
    return `${t} · ${await checkDesign("거절")}`;
  });
  await step(`${S.name}: 다시 신청 → 시연 페이지 '예약 확정' → '김지수 님 · 상담까지 1일' · 큰 시각 · 체크 칸 열림 · 탭 넷`, async () => {
    const t = await request(1);
    await waitSel("stage-pending");
    await demo("demo-approve");
    await waitSel("stage-approved");
    await waitH1("상담까지 1일");
    const hero = await textOf(tid("stage-approved"));
    if (!hero.includes("김지수 님") || !hero.includes(t.slice(0, 5)) || /상담 전|월 \d+일/.test(hero)) throw new Error(hero);
    await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.getAttribute("data-state") === "open", null, { timeout: 15000 });
    if (!(await has(`main a[href="/check"]${tid("check-card")}`))) throw new Error("칸이 링크가 아님");
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("탭 넷이 아님");
    await shot("09-approved", false);
    return `${hero} · ${await checkDesign("확정")}`;
  });
  await step(`${S.name}: 하루 넘김 → '오늘 상담이 있어요'`, async () => {
    await advance(1);
    await waitH1("오늘 상담이 있어요");
    await shot("10-today", false);
    return await checkDesign("상담 날");
  });
  await step(`${S.name}: 상담 날 시연 페이지 '수령 완료' → 6단계 탭 넷`, async () => {
    // 상담 다음 날까지 받지 않으면 진행 중인 예약이 없어 홈이 예약 없는 홈이 된다 (#124) — 상담 날 받는다
    await demo("demo-pickup-done");
    await waitSel("course-home");
    await p.waitForFunction(() => document.querySelectorAll('[data-testid="main-nav"] li').length === 4, null, { timeout: 15000 });
    const tabs = await tabState();
    if (tabs.names.join(",") !== FOUR) throw new Error("수령 뒤 탭 " + tabs.names.join(","));
    if (await has(tid("onboarding-frame"))) throw new Error("온보딩 틀이 남음");
    await shot("11-course");
    return await checkDesign("복약 중 홈");
  });
  await step(`${S.name}: [다음 상담 예약] → 신청 → '다음 상담 · 예약 확인 중'(칸 없음) → 확정 → '다음 상담까지 n일' + 카드 안 '상담 전 체크하기' 칸`, async () => {
    await p.click("loc=role:link[name='다음 상담 예약']", { label: "다음 상담 예약" });
    await request(3);
    await waitSel("course-home");
    await p.waitForFunction(() => document.querySelector('[data-testid="next-booking"] h2')?.textContent === "다음 상담 · 예약 확인 중", null, { timeout: 15000 });
    if (!(await has(tid("main-nav")))) throw new Error("탭이 사라짐");
    if (await has(`${tid("next-booking")} ${tid("check-card")}`)) throw new Error("확정 전에 칸이 보여요");
    await shot("12-next-pending");
    const dz = await checkDesign("다음 상담 확인 중");
    await demo("demo-approve");
    await p.waitForFunction(() => /^다음 상담까지 \d+일$/.test(document.querySelector('[data-testid="next-booking"] h2')?.textContent || ""), null, { timeout: 15000 });
    await p.waitForSelector(`${tid("next-booking")} a[href="/check"]${tid("check-card")}`, { state: "visible", timeout: 15000 });
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("탭 넷이 아님");
    await shot("13-next-approved");
    return `${await textOf(tid("next-booking") + " h2")} · 칸 ${await slotState()} · ${dz} · ${await checkDesign("다음 상담 확정")}`;
  });
}

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

try {
  for (const S of SIZES) await journey(S);
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
