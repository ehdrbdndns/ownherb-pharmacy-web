// ego-browser e2e: 대표 화면 시안 9개 (티켓 #105). 안마다 휴대폰 390×844 · PC 1440×900에서
//   디자인 기준(가장 작은 글자 · 누르는 곳 · 사이 · 대비 · 넘침 · 잘림)을 글자 보통 · 크게로 재고,
//   글자 보통 스크린샷을 <화면>-<안>-<mobile|pc>.png 로 남긴다 (전체 길이).
// 실행: SHOTS=/저장/폴더 e2e/run-e2e.sh mockups
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://127.0.0.1:5211";
const SHOTS = CFG.shots || "/tmp";
const SCREENS = ["check", "home", "pc"];
const OPTIONS = ["a", "b", "c"];

const task = await taskSpace(`pharmacy-web e2e mockups ${Date.now()}`);
const p = (await task.pages())[0] ?? (await task.newPage());
const log = [];
let failed = false;
const step = async (name, fn) => {
  try { const r = await fn(); log.push("OK   " + name + (r ? " :: " + r : "")); }
  catch (e) { failed = true; log.push("FAIL " + name + " :: " + String(e.message || e).split("\n")[0]); }
};
const ev = (fn, a = null) => p.evaluate(fn, a);
const device = async (w, h, mobile) => {
  await p.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await p.cdp("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
};
const reducedMotion = (on) => p.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: on ? "reduce" : "no-preference" }] });
const setLarge = (on) => ev((on) => { on ? document.documentElement.setAttribute("data-text-size", "large") : document.documentElement.removeAttribute("data-text-size"); }, on);

// 시안 안을 잰다 (parts.ego.js measure()와 같음, 바탕만 시안 틀)
const measure = () => ev(() => {
  const root = document.querySelector('[data-testid="mockup"]');
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0)) return c.slice(0, 3); } return [255, 255, 255]; };
  const visible = (el) => { const st = getComputedStyle(el), r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden"; };
  let minFont = 99, minInputFont = 99, minTap = 999, minContrast = 99, worst = "", tapWorst = "", clipped = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const st = getComputedStyle(el);
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      minFont = Math.min(minFont, parseFloat(st.fontSize));
      const c = ratio(rgb(st.color).slice(0, 3), bgOf(el));
      if (c < minContrast) { minContrast = c; worst = `${el.className || el.tagName} "${el.textContent.trim().slice(0, 12)}" ${st.color}`; }
      if (el.scrollWidth > el.clientWidth + 1 && st.overflow !== "visible" && el.clientWidth) clipped.push(el.className || el.tagName);
    }
    if (el.matches("input, textarea, select")) minInputFont = Math.min(minInputFont, parseFloat(st.fontSize));
    if (el.matches("button, a[href], input, select, textarea, [role=button]")) {
      const r = el.getBoundingClientRect(), t = Math.min(r.height, r.width);
      if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.tagName; }
    }
  }
  // 누르는 곳 사이 간격 (겹치지 않는 이웃끼리)
  const taps = [...root.querySelectorAll("button, a[href], input, select, textarea")].filter(visible).map((e) => e.getBoundingClientRect());
  let minGap = 999;
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) {
    const a = taps[i], b = taps[j];
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (dx < 0 && dy < 0) continue; // 겹침(안에 든 것)
    const gap = dx < 0 ? dy : dy < 0 ? dx : Math.max(dx, dy);
    if (gap < 40) minGap = Math.min(minGap, gap);
  }
  return {
    minFont, minInputFont, minTap: Math.round(minTap), tapWorst, minGap: Math.round(minGap), minContrast: +minContrast.toFixed(2), worst, clipped,
    overflowX: document.documentElement.scrollWidth > innerWidth,
    bodyFont: parseFloat(getComputedStyle(document.body).fontSize),
  };
});

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

try {
  await reducedMotion(false);
  for (const S of SIZES) {
    await device(S.w, S.h, S.mobile);
    for (const scr of SCREENS) for (const opt of OPTIONS) {
      const id = `${scr}-${opt}`;
      await step(`${S.name} ${id}: 뜬다`, async () => {
        await p.goto(`${APP}/mockups/${scr}/${opt}`, { timeout: 30000 });
        await p.waitForFunction(() => document.querySelector('[data-testid="mockup"] h1'), null, { timeout: 15000 });
      });
      for (const large of [false, true]) {
        await setLarge(large);
        await step(`${S.name} ${id} · 글자 ${large ? "크게" : "보통"}: 기준`, async () => {
          const m = await measure();
          // 사용자 결정(2026-12-28): 원문 v13.69R 값이면 글자 14 · 사이 8 · 대비 4.5에 못 미쳐도 '옛 기준 밑' 목록으로만 알린다 (check.ego.js와 같은 잣대: 글자 11 · 사이 4 · 대비 4 밑이면 실패)
          const minF = large ? 11 * 1.2 : 11;
          const low = [m.minFont < 14 && `글자 ${m.minFont}`, m.minGap < 8 && `누르는 곳 사이 ${m.minGap}`, m.minContrast < 4.5 && `대비 ${m.minContrast} ${m.worst}`].filter(Boolean);
          const bad = [];
          if (m.minFont < minF - 0.01) bad.push(`가장 작은 글자 ${m.minFont}`);
          if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
          if (m.minGap < 4) bad.push(`누르는 곳 사이 ${m.minGap}`);
          if (m.minContrast < 4) bad.push(`대비 ${m.minContrast} ${m.worst}`);
          if (m.overflowX) bad.push("가로 넘침");
          if (m.clipped.length) bad.push(`잘림 ${m.clipped.join(",")}`);
          if (bad.length) throw new Error(bad.join(" · "));
          return `최소 글자 ${m.minFont} · 누르는 곳 ${m.minTap} · 사이 ${m.minGap} · 대비 ${m.minContrast}${low.length ? ` · 옛 기준 밑: ${low.join(", ")}` : ""}`;
        });
        if (!large) {
          // 전체 길이: 화면 높이를 내용 높이로 늘려 찍는다 (아래 고정 탭 · 붙는 '다음' 단추가 중간에 찍히지 않게)
          const full = await ev(() => document.documentElement.scrollHeight);
          await device(S.w, Math.max(S.h, full), S.mobile);
          await p.screenshot({ path: `${SHOTS}/${id}-${S.key}.png` });
          await device(S.w, S.h, S.mobile);
        }
      }
      await setLarge(false);
    }
  }
  await step("끝없이 도는 애니메이션이 없다", async () => {
    const inf = await ev(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).length);
    if (inf) throw new Error(`${inf}개`);
  });
} finally {
  await setLarge(false).catch(() => {});
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
