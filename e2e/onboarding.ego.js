// ego-browser e2e: 단계별 온보딩 흐름 (이슈 #120 → #123 → #124 → #126). 휴대폰 390×844 · PC 1440×900.
//   처음 연 사람: 앱 시작(탭 없음 · 로고는 화면 안 OWNHERB 하나 · 단추 둘: [아직 예약 전이에요 · 네이버 예약] = 네이버 새 탭) → [이름 · 전화번호로 시작] → 연결 → 동의
//   → 예약 없는 홈('아직 예약이 없어요' · '상담 예약하기' 칸 = 네이버 새 탭 · 탭 넷) → 주소 /check도 안 열림
//   → 시연 페이지 '네이버 예약 들어옴' → 'OOO 님 · 상담까지 1일' · [네이버 예약에서 바꾸기 · 취소] · 칸 열림 → 하루 넘김 → '오늘 상담이 있어요'
//   → 시연 페이지 '수령 완료' → 6단계 탭 넷 · 다음 상담 카드 [네이버 예약 열기] = 네이버 새 탭 → 시연 페이지 '네이버 예약 들어옴'(3일 뒤) → '다음 상담까지 3일' + 카드 안 체크 칸 · 읽기만 하는 예약 카드
//   앱 안 예약(날짜 · 시간 고르기 · 신청 · 승인 대기 · 시간 제안 · 거절 · 만료)은 없다 (ADR 0003)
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
/** 네이버 예약으로 새 탭을 여는 링크인가 (주소는 src/config.ts NAVER_BOOKING_URL — 지금은 임시 주소) */
const naverLink = (sel) => ev((sel) => { const a = document.querySelector(sel); return !!a && /^https:\/\/booking\.naver\.com\//.test(a.getAttribute("href") || "") && a.target === "_blank" && a.rel === "noopener noreferrer"; }, sel);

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
    const r = await ev(() => ({ book: !!document.querySelector('main a[href^="/book"]'), start: !!document.querySelector('main a[href="/start/link"]'), sub: document.querySelector("main .start-sub")?.textContent.trim() }));
    if (r.book || !r.start || r.sub !== "아직 예약 전이에요 · 네이버 예약") throw new Error(JSON.stringify(r));
    if (!(await naverLink("main .start-sub"))) throw new Error("네이버 예약 링크가 아님");
    await shot("01-start");
    return `${await textOf("main h1")} · ${await checkDesign("앱 시작")}`;
  });
  await step(`${S.name}: [이름 · 전화번호로 시작] → 연결 → 동의 → 예약 없는 홈 ('아직 예약이 없어요' · '상담 예약하기' 칸 = 네이버 · 탭 넷)`, async () => {
    await p.click("loc=role:link[name='이름 · 전화번호로 시작']", { label: "이름 · 전화번호로 시작" });
    const dz = await linkAndConsent(() => shot("02-link"), () => shot("03-consent"));
    await waitH1("아직 예약이 없어요");
    const hero = await textOf(tid("stage-none"));
    if (!hero.includes("김지수 님")) throw new Error(hero);
    const slot = await ev(() => { const a = document.querySelector('[data-testid="book-slot"]'); return a && { text: a.textContent.trim(), glow: a.classList.contains("glow-box") }; });
    if (!slot || slot.text !== "상담 예약하기" || !slot.glow || !(await naverLink(tid("book-slot")))) throw new Error("칸 " + JSON.stringify(slot));
    await p.waitForSelector(tid("main-nav"), { state: "visible", timeout: 15000 });
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("탭 넷이 아님");
    const l = await logos();
    if (l.links !== 1 || l.head) throw new Error("로고 " + JSON.stringify(l));
    await shot("04-nobook-home", false);
    return `${dz} · ${await checkDesign("예약 없는 홈")}`;
  });
  await step(`${S.name}: 예약 전에는 주소로 /check에 와도 체크가 열리지 않는다 · 앱 안 예약 주소(/book)는 홈으로`, async () => {
    await p.goto(APP + "/check", { timeout: 30000 });
    await p.waitForFunction(() => /예약이 확정되면 상담 전 체크를 할 수 있어요/.test(document.querySelector("main")?.textContent || ""), null, { timeout: 15000 });
    const dz = await checkDesign("주소 /check");
    await p.goto(APP + "/book", { timeout: 30000 });
    await waitH1("아직 예약이 없어요");
    if ((await ev(() => location.pathname)) !== "/") throw new Error("주소 " + (await ev(() => location.pathname)));
    return dz;
  });
  await step(`${S.name}: 시연 페이지 '네이버 예약 들어옴' → '김지수 님 · 상담까지 1일' · 큰 시각 · [네이버 예약에서 바꾸기 · 취소] · 체크 칸 열림 · 탭 넷`, async () => {
    const r = await demo("demo-naver-booking");
    if (!/확정/.test(r)) throw new Error(r);
    await waitSel("stage-confirmed");
    await waitH1("상담까지 1일");
    const hero = await textOf(tid("stage-confirmed"));
    if (!hero.includes("김지수 님") || !hero.includes("11:00") || /상담 전|월 \d+일/.test(hero)) throw new Error(hero);
    const change = await textOf(`${tid("stage-confirmed")} .stage-change`);
    if (change !== "네이버 예약에서 바꾸기 · 취소" || !(await naverLink(`${tid("stage-confirmed")} .stage-change`))) throw new Error("바꾸기 · 취소 " + change);
    await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.getAttribute("data-state") === "open", null, { timeout: 15000 });
    if (!(await has(`main a[href="/check"]${tid("check-card")}`))) throw new Error("칸이 링크가 아님");
    if (await has(tid("booking-card")) || await has('[aria-label="알림"]')) throw new Error("예약 · 알림 카드가 남음");
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("탭 넷이 아님");
    const l = await logos();
    if (l.links !== 1 || l.head) throw new Error("로고 " + JSON.stringify(l));
    await shot("05-confirmed", false);
    return `${hero} · ${await checkDesign("확정")}`;
  });
  await step(`${S.name}: 하루 넘김 → '오늘 상담이 있어요'`, async () => {
    await advance(1);
    await waitH1("오늘 상담이 있어요");
    await shot("06-today", false);
    return await checkDesign("상담 날");
  });
  await step(`${S.name}: 상담 날 시연 페이지 '수령 완료' → 6단계 탭 넷 · 다음 상담 카드 [네이버 예약 열기] = 네이버 예약`, async () => {
    // 상담 다음 날까지 받지 않으면 진행 중인 예약이 없어 홈이 예약 없는 홈이 된다 (#124) — 상담 날 받는다
    await demo("demo-pickup-done");
    await waitSel("course-home");
    await p.waitForFunction(() => document.querySelectorAll('[data-testid="main-nav"] li').length === 4, null, { timeout: 15000 });
    const tabs = await tabState();
    if (tabs.names.join(",") !== FOUR) throw new Error("수령 뒤 탭 " + tabs.names.join(","));
    if (await has(tid("onboarding-frame"))) throw new Error("온보딩 틀이 남음");
    const next = await ev(() => { const a = [...document.querySelectorAll("main a")].find((e) => e.textContent.trim() === "네이버 예약 열기"); if (a) a.setAttribute("data-e2e", "next-book"); return !!a; });
    if (!next || !(await naverLink('[data-e2e="next-book"]'))) throw new Error("[네이버 예약 열기]가 네이버 예약 링크가 아님");
    await shot("07-course");
    return await checkDesign("복약 중 홈");
  });
  await step(`${S.name}: 시연 페이지 '네이버 예약 들어옴'(3일 뒤) → '다음 상담까지 3일' + 카드 안 '상담 전 체크하기' 칸 · 예약 카드는 읽기만`, async () => {
    // 시연 날짜 칸의 기본값은 내일 — 이틀 더 뒤로
    const date = await d.evaluate(() => { const v = document.querySelector('[data-testid="demo-naver-date"]').value; return new Date(Date.parse(v + "T00:00:00Z") + 2 * 86400e3).toISOString().slice(0, 10); });
    // 날짜 칸(type=date)은 글자 입력이 브라우저마다 달라 값을 넣고 input 이벤트를 보낸다 (React가 듣는 길)
    await d.evaluate((v) => {
      const el = document.querySelector('[data-testid="demo-naver-date"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, date);
    const r = await demo("demo-naver-booking");
    if (!/확정/.test(r)) throw new Error(r);
    await p.waitForFunction(() => document.querySelector('[data-testid="next-booking"] h2')?.textContent === "다음 상담까지 3일", null, { timeout: 15000 }).catch(async (e) => {
      throw new Error(`${r} · 날짜 ${date} · ${await textOf(tid("next-booking"))} · ${e.message}`);
    });
    await p.waitForSelector(`${tid("next-booking")} a[href="/check"]${tid("check-card")}`, { state: "visible", timeout: 15000 });
    if ((await tabState()).names.join(",") !== FOUR) throw new Error("탭 넷이 아님");
    const card = await ev(() => { const c = document.querySelector('[data-testid="booking-card"]'); return c && { buttons: c.querySelectorAll("button").length, link: c.querySelector("a")?.textContent.trim() }; });
    if (!card || card.buttons || card.link !== "네이버 예약에서 바꾸기 · 취소" || !(await naverLink(`${tid("booking-card")} a`))) throw new Error("예약 카드 " + JSON.stringify(card));
    await shot("08-next-confirmed");
    return `${await textOf(tid("next-booking") + " h2")} · 칸 ${await slotState()} · ${await checkDesign("다음 상담 확정")}`;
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
