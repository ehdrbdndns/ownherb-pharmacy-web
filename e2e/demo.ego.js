// ego-browser e2e: 시연 조정 페이지 /demo (2026-12-15 — 고객 화면 위 시연 판을 별도 페이지로 옮김). 휴대폰 390×844 · PC 1440×900.
//   시연 페이지(d, 두 번째 탭): 지금 상태(오늘 · 단계 · 예약) · 고객 화면 새 탭 링크 · 조작 단추가 다 있고 글자 ≥ 14 · 가로 넘침 없음
//   고객 탭(p): 화면 위에 시연 단추가 없고 /demo로 가는 링크도 없다 · 앱 시작은 틀 머리 없이 화면 안 로고 한 번 (#123)
//   탭 잇기: d '수령 완료' → p가 새로 고침 없이 6단계 홈 → d '날짜 넘기기' → p 날짜가 바뀜 → p가 다른 화면일 때 d '처음으로' → p가 새로 고침 없이 앱 시작(/)
//   (새로 고침 없음 = p의 window에 심어 둔 표시가 그대로 남는다)
// 실행: e2e/run-e2e.sh demo
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e demo ${Date.now()}`);
const p = (await task.pages())[0] ?? (await task.newPage());
const d = await task.newPage();
const log = [];
let failed = false;
const step = async (name, fn) => {
  try { const r = await fn(); log.push("OK   " + name + (r ? " :: " + r : "")); }
  catch (e) { failed = true; log.push("FAIL " + name + " :: " + String(e.message || e).split("\n")[0]); }
};
const tid = (id) => `[data-testid="${id}"]`;
const device = async (page, w, h, mobile) => {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, mobile });
  await page.cdp("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
};
const text = (page, sel) => page.evaluate((sel) => document.querySelector(sel)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
const waitText = (page, sel, re, timeout = 10000) => page.waitForFunction(({ sel, re }) => new RegExp(re).test(document.querySelector(sel)?.textContent || ""), { sel, re }, { timeout });
const mark = (v) => p.evaluate((v) => { window.__e2eMark = v; }, v);
const marked = (v) => p.evaluate((v) => window.__e2eMark === v, v);
const measure = (page) => page.evaluate(() => {
  let minFont = 99, worst = "";
  for (const el of document.querySelectorAll("body *")) {
    const st = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || st.display === "none" || st.visibility === "hidden" || el.closest(".ui-visually-hidden")) continue;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { const f = parseFloat(st.fontSize); if (f < minFont) { minFont = f; worst = el.textContent.trim().slice(0, 12); } }
  }
  return { minFont, worst, overflowX: document.documentElement.scrollWidth > innerWidth };
});

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];
const ACTIONS = ["demo-naver-booking", "demo-guardian-agree", "demo-answer", "demo-contact", "demo-hold-on", "demo-hold-defer", "demo-hold-clear", "demo-pickup-done", "demo-advance", "demo-next-check-in", "demo-reset"];

try {
  for (const S of SIZES) {
    await device(p, S.w, S.h, S.mobile);
    await device(d, S.w, S.h, S.mobile);
    await step(`${S.name}: 시연 페이지 — 지금 상태 · 고객 화면 새 탭 링크 · 조작 ${ACTIONS.length}개 · 글자 ≥ 14 · 넘침 없음`, async () => {
      await d.goto(APP + "/demo", { timeout: 30000 });
      await d.waitForSelector(tid("demo-reset"), { state: "visible", timeout: 15000 });
      await d.click(tid("demo-reset"), { label: "처음으로" });
      await waitText(d, tid("demo-state-stage"), "앱 연결 전");
      const missing = await d.evaluate((ids) => ids.filter((id) => !document.querySelector(`[data-testid="${id}"]`)), ACTIONS);
      if (missing.length) throw new Error("없는 단추: " + missing.join(", "));
      // 예약은 네이버로만 받는다 — 승인 · 시간 제안 · 거절 단추는 없다 (ADR 0003)
      const old = await d.evaluate(() => ["demo-approve", "demo-propose", "demo-decline"].filter((id) => document.querySelector(`[data-testid="${id}"]`)));
      if (old.length) throw new Error("남은 단추: " + old.join(", "));
      const link = await d.evaluate(() => { const a = document.querySelector('[data-testid="demo-open-customer"]'); return a && { href: a.getAttribute("href"), target: a.target }; });
      if (!link || link.href !== "/" || link.target !== "_blank") throw new Error("고객 화면 링크: " + JSON.stringify(link));
      const m = await measure(d);
      if (m.minFont < 14 || m.overflowX) throw new Error(JSON.stringify(m));
      await d.screenshot({ path: `${SHOTS}/demo-${S.key}-page.png` }); // 화면 크기만 (결과 줄 · PC 상태 칸이 sticky라 전체 캡처는 자리가 어긋나 보인다)
      return `${await text(d, tid("demo-state-today"))} · ${await text(d, tid("demo-state-stage"))} · ${await text(d, tid("demo-state-booking"))} · 글자 ${m.minFont}`;
    });
    await step(`${S.name}: '네이버 예약 들어옴'(이름 · 번호 · 날짜 · 시간) → 확정 예약 · [알림톡 링크 열기](/r/예약코드, 새 탭) — 인증번호 안내 없음 (#127)`, async () => {
      if (await d.evaluate(() => /인증번호/.test(document.body.textContent))) throw new Error("인증번호 글이 남았어요");
      for (const id of ["demo-naver-name", "demo-naver-phone", "demo-naver-date", "demo-naver-time"])
        if (!(await d.evaluate((id) => !!document.querySelector(`[data-testid="${id}"]`), id))) throw new Error("칸 없음 " + id);
      await d.fill(tid("demo-naver-name"), "김지수");
      await d.click(tid("demo-naver-booking"), { label: "네이버 예약 들어옴" });
      await d.waitForSelector(tid("demo-naver-link"), { state: "visible", timeout: 5000 });
      const link = await d.evaluate(() => { const a = document.querySelector('[data-testid="demo-naver-link"]'); return { href: a.getAttribute("href"), target: a.target, text: a.textContent.trim() }; });
      if (!/^\/r\/[a-z0-9]{8}$/.test(link.href) || link.target !== "_blank" || link.text !== "알림톡 링크 열기") throw new Error(JSON.stringify(link));
      await waitText(d, tid("demo-state-booking"), "확정");
      const m = await measure(d);
      if (m.minFont < 14 || m.overflowX) throw new Error(JSON.stringify(m));
      await d.click(tid("demo-reset"), { label: "처음으로" });
      await waitText(d, tid("demo-state-booking"), "예약 없음");
      return `${link.href} · ${await text(d, tid("demo-result"))}`;
    });
    await step(`${S.name}: 고객 탭 — 화면 위 시연 단추 없음 · /demo 링크 없음 · 로고는 화면 안 한 번 (틀 머리 없음, #123)`, async () => {
      await p.goto(APP + "/", { timeout: 30000 });
      await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 });
      const r = await p.evaluate(() => ({
        demo: document.querySelectorAll('[data-testid^="demo"], [class^="demo-"], a[href^="/demo"]').length,
        head: [...document.querySelectorAll('[data-testid="onboarding-frame"] > header *')].filter((e) => e.matches("a, button, input")).length,
        logos: document.querySelectorAll('a[aria-label="오너브 처음 화면"]').length,
      }));
      if (r.demo || r.head || r.logos !== 1) throw new Error(JSON.stringify(r));
      return `틀 머리 단추 ${r.head} · 로고 링크 ${r.logos}`;
    });
    await step(`${S.name}: 탭 잇기 — 시연 페이지 '수령 완료' → 고객 탭이 새로 고침 없이 6단계 홈`, async () => {
      await mark("pickup");
      await d.click(tid("demo-pickup-done"), { label: "수령 완료" });
      await p.waitForSelector(tid("course-home"), { state: "visible", timeout: 10000 });
      if (!(await marked("pickup"))) throw new Error("고객 탭이 새로 고침됐어요");
      await waitText(d, tid("demo-state-stage"), "6단계 복약 중 · 1일째");
      return `${await text(p, tid("today"))} · 시연 페이지: ${await text(d, tid("demo-state-stage"))}`;
    });
    await step(`${S.name}: 탭 잇기 — '날짜 넘기기' 2일 → 고객 홈 날짜 · 시연 페이지 상태가 함께 바뀐다`, async () => {
      const before = await text(p, tid("today"));
      await d.fill(tid("demo-days"), "2");
      await d.click(tid("demo-advance"), { label: "날짜 넘기기" });
      await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 10000 });
      await waitText(d, tid("demo-state-stage"), "3일째");
      if (!(await marked("pickup"))) throw new Error("고객 탭이 새로 고침됐어요");
      const after = await text(p, tid("today"));
      if (after !== (await text(d, tid("demo-state-today")))) throw new Error(`${after} ≠ 시연 페이지 ${await text(d, tid("demo-state-today"))}`);
      return `${before} → ${after}`;
    });
    await step(`${S.name}: 탭 잇기 — 고객 탭 '내 경과'에서 시연 페이지 '처음으로' → 새로 고침 없이 앱 시작(/)`, async () => {
      await p.click(`${tid("main-nav")} a[href="/progress"]`, { label: "내 경과 탭" });
      await p.waitForFunction(() => document.querySelector("main h1")?.textContent === "내 경과", undefined, { timeout: 10000 });
      await mark("reset");
      await d.click(tid("demo-reset"), { label: "처음으로" });
      await p.waitForSelector(tid("start"), { state: "visible", timeout: 10000 });
      const path = await p.evaluate(() => location.pathname);
      if (path !== "/" || !(await marked("reset"))) throw new Error(`주소 ${path} · 새로 고침 ${!(await marked("reset"))}`);
      if (await p.evaluate(() => !!document.querySelector('[data-testid="main-nav"]'))) throw new Error("탭이 남았어요");
      await waitText(d, tid("demo-state-stage"), "앱 연결 전");
      if ((await d.evaluate(() => location.pathname)) !== "/demo") throw new Error("시연 페이지가 옮겨졌어요");
      return `고객 탭 ${path} · 시연 페이지 /demo 그대로`;
    });
  }
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  await d.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
