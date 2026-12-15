// ego-browser e2e: 뼈대 (티켓 #106). 휴대폰 390×844 · PC 1440×900에서
//   처음 연 사람은 탭 없는 앱 시작 화면 (#120) → 시연 판 '수령 완료' → 6단계 홈에서 주 메뉴 위치(휴대폰 아래 탭 · PC 왼쪽 메뉴)
//   → 가로 넘침 없음 · 가장 작은 글자 ≥ 14px · 단추 ≥ 44px (두 화면 모두)
//   → 시연 판 '날짜 넘기기'가 홈 날짜를 옮기고 새로 고침 뒤에도 남는다 → '처음으로'가 앱 시작 · 날짜를 되돌린다 → 탭 이동.
// 실행: e2e/run-e2e.sh skeleton  (또는 직접)
//   { echo 'globalThis.E2E={app:"http://localhost:5180",shots:"/절대/경로"}'; cat e2e/skeleton.ego.js; } | ego-browser nodejs
// 출력: 단계마다 "OK   …" / "FAIL …", 마지막 줄 "RESULT PASS|FAIL". run-e2e.sh가 RESULT로 성패를 정한다.
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";
const SPACE_NAME = `pharmacy-web e2e skeleton ${Date.now()}`;

const task = await taskSpace(SPACE_NAME);
const p = (await task.pages())[0] ?? (await task.newPage());
const log = [];
let failed = false;
const step = async (name, fn) => {
  try { const r = await fn(); log.push("OK   " + name + (r ? " :: " + r : "")); }
  catch (e) { failed = true; log.push("FAIL " + name + " :: " + String(e.message || e).split("\n")[0]); }
};
const ev = (fn, a = null) => p.evaluate(fn, a);
const tid = (id) => `[data-testid="${id}"]`;
const h1 = () => ev(() => document.querySelector("main h1")?.textContent || "");
const today = () => ev(() => document.querySelector('[data-testid="today"]')?.textContent || "");
const waitH1 = (t) => p.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, t, { timeout: 15000 });
const device = async (w, h, mobile) => {
  await p.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, mobile });
  await p.cdp("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
};
// 접근성 잣대 (설계서 #102: 보조 최소 14px · 누르는 영역 44px)
const measure = () => ev(() => {
  let minFont = 99, minTap = 999;
  for (const el of document.querySelectorAll("body *")) {
    const st = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || st.display === "none" || st.visibility === "hidden") continue;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) minFont = Math.min(minFont, parseFloat(st.fontSize));
    if (el.matches("button, a[href], input, select, textarea, [role=button]")) minTap = Math.min(minTap, r.height, el.matches("input") ? 999 : r.width);
  }
  return { minFont, minTap, overflowX: document.documentElement.scrollWidth > innerWidth };
});
const panel = async (open) => {
  const isOpen = await ev(() => document.querySelector('[data-testid="demo-toggle"]').getAttribute("aria-expanded") === "true");
  if (isOpen !== open) await p.click(tid("demo-toggle"), { label: open ? "시연 판 펼치기" : "시연 판 접기" });
};
/** 시연 판 '수령 완료'(오늘 받음) → 탭 있는 6단계 홈 */
const pickup = async () => {
  await panel(true);
  await p.click(tid("demo-pickup-done"), { label: "수령 완료" });
  await panel(false);
  await waitH1("홈");
};
const navBox = () => ev(() => { const r = document.querySelector('[data-testid="main-nav"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; });

const SIZES = [
  { name: "휴대폰", w: 390, h: 844, mobile: true },
  { name: "PC", w: 1440, h: 900, mobile: false },
];

try {
  for (const S of SIZES) {
    await device(S.w, S.h, S.mobile);
    await step(`${S.name} ${S.w}×${S.h}: 처음 연 사람은 탭 없는 앱 시작 화면`, async () => {
      await p.goto(APP + "/", { timeout: 30000 });
      await p.waitForSelector(tid("demo-toggle"), { state: "visible", timeout: 15000 });
      // 앞선 실행이 남긴 데이터 지우기 (시연 판 '처음으로')
      await panel(true);
      await p.click(tid("demo-reset"), { label: "처음으로" });
      await panel(false);
      await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 });
      const r = await ev(() => ({ nav: !!document.querySelector('[data-testid="main-nav"]'), frame: !!document.querySelector('[data-testid="onboarding-frame"]') }));
      if (r.nav || !r.frame) throw new Error(JSON.stringify(r));
      const m = await measure();
      if (m.overflowX || m.minFont < 14 || m.minTap < 44) throw new Error(JSON.stringify(m));
      await p.screenshot({ path: `${SHOTS}/skeleton-${S.mobile ? "mobile" : "pc"}-start.png` });
      return `${await h1()} · 글자 ${m.minFont}px · 누르는 곳 ${Math.round(m.minTap)}px`;
    });
    await step(`${S.name}: 시연 판 '수령 완료' → 6단계 홈 (탭이 생긴다)`, async () => {
      await pickup();
      return await today();
    });
    await step(`${S.name}: 주 메뉴가 ${S.mobile ? "아래 탭" : "왼쪽 메뉴"}`, async () => {
      const b = await navBox();
      const ok = S.mobile
        ? Math.abs(b.y + b.h - b.vh) <= 1 && b.w >= b.vw - 1 && b.h < 120
        : b.x === 0 && b.h >= b.vh - 1 && b.w < 400;
      if (!ok) throw new Error(JSON.stringify(b));
      return `${Math.round(b.w)}×${Math.round(b.h)} @ ${Math.round(b.x)},${Math.round(b.y)}`;
    });
    await step(`${S.name}: 가로 넘침 없음 · 가장 작은 글자 ≥ 14px · 누르는 곳 ≥ 44px`, async () => {
      const m = await measure();
      if (m.overflowX || m.minFont < 14 || m.minTap < 44) throw new Error(JSON.stringify(m));
      return `글자 ${m.minFont}px · 누르는 곳 ${Math.round(m.minTap)}px`;
    });
    if (S.mobile) await step(`${S.name}: 아래 탭 사이 8px (booking에서 옮김 — 탭은 6단계부터, #120)`, async () => {
      const gaps = await ev(() => { const r = [...document.querySelectorAll('[data-testid="main-nav"] a')].map((a) => a.getBoundingClientRect()); return r.slice(1).map((b, i) => Math.round(b.left - r[i].right)); });
      if (gaps.some((g) => g < 8)) throw new Error(gaps.join(","));
      return gaps.join(", ");
    });
    await p.screenshot({ path: `${SHOTS}/skeleton-${S.mobile ? "mobile" : "pc"}-home.png` });

    let before;
    await step(`${S.name}: 시연 판 '날짜 넘기기' 3일 → 홈 날짜가 바뀌고 새로 고침 뒤에도 남는다`, async () => {
      before = await today();
      await panel(true);
      await p.fill(tid("demo-days"), "3");
      await p.click(tid("demo-advance"), { label: "날짜 넘기기" });
      await panel(false);
      await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 5000 });
      const after = await today();
      await p.reload({ timeout: 30000 });
      await waitH1("홈");
      if ((await today()) !== after) throw new Error(`새로 고침 뒤 ${await today()} ≠ ${after}`);
      return `${before} → ${after}`;
    });
    await step(`${S.name}: 시연 판 '처음으로' → 앱 시작으로 · 다시 수령하면 날짜가 돌아와 있다`, async () => {
      await panel(true);
      await p.click(tid("demo-reset"), { label: "처음으로" });
      // 시연 판은 접어 둔다 — 휴대폰에서 펼친 판(묶음이 늘어 길어짐)이 아래 탭을 덮는다
      await panel(false);
      await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 });
      await pickup();
      if ((await today()) !== before) throw new Error(`${await today()} ≠ ${before}`);
      return await today();
    });
    await step(`${S.name}: 탭 '내 경과' → 화면이 바뀐다`, async () => {
      await p.click(`${tid("main-nav")} a[href="/progress"]`, { label: "내 경과 탭" });
      await waitH1("내 경과");
      await p.screenshot({ path: `${SHOTS}/skeleton-${S.mobile ? "mobile" : "pc"}-progress.png` });
      return await h1();
    });
  }
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
