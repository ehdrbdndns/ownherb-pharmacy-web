// ego-browser e2e: 6단계 복약 중 시작 여정 (티켓 #113). 휴대폰 390×844 · PC 1440×900.
//   처음으로 → 방문 전 홈 → 시연 페이지 '수령 완료'(예시 드릴 것 · 30일치 · 7일 전 수령) → 홈이 복약 중으로
//   → 안전 안내 · 맞춤 한약(처방 이름 없음) · 8일째 / 30일 · 다음 점검까지 7일 · 오늘 복약 시간표(누르는 단추 없음)
//   → 휴대폰: 위에서 아래 정보 순서 / PC: 두 칸 → 날짜 넘기기로 15일째(점검 날) · 16일째 → 새로 고침 뒤에도 유지
//   화면마다: 가장 작은 글자 ≥ 14 · 누르는 곳 ≥ 44 · 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh course   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e course ${Date.now()}`);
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
const waitCourse = () => p.waitForSelector(tid("course-home"), { state: "visible", timeout: 15000 });
const progressText = () => ev(() => document.querySelector('[aria-label="복용 진행"]')?.textContent.replace(/\s+/g, " ").trim() || "");
// 진행 고리 글자(첫 줄: 'n일째')를 기다린다 — 다음 점검 줄의 'n일째'와 헷갈리지 않게 고리만 읽는다
const ringText = () => ev(() => document.querySelector(".course-ring-main")?.textContent || "");
const waitProgress = async (want) => {
  for (let i = 0; i < 60; i++) { if ((await ringText()) === want) return; await p.waitForTimeout(250); }
  throw new Error(`진행 고리가 '${want}'이 아니에요: '${await ringText()}'`);
};
// React가 알아채게 date 입력을 바꾼다 (fill이 date 입력에 안 먹는 경우)
const setValue = (selector, value, page = p) => page.evaluate(({ selector, value }) => {
  const el = document.querySelector(selector);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}, { selector, value });
/** 시연 페이지 '날짜 넘기기'. 고객 탭은 storage 이벤트로 조금 뒤 바뀐다 — 홈 날짜가 있으면 바뀔 때까지, 없으면 잠깐 기다린다 */
const advance = async (n) => {
  const before = await p.evaluate(() => document.querySelector('[data-testid="today"]')?.textContent ?? null);
  await d.fill(tid("demo-days"), String(n));
  await d.click(tid("demo-advance"), { label: "날짜 넘기기" });
  if (before === null) await p.waitForTimeout(400);
  else await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 10000 });
};
// 7일 전(한국 날짜) 'YYYY-MM-DD'
const sevenDaysAgo = () => new Date(Date.now() + 9 * 3600e3 - 7 * 86400e3).toISOString().slice(0, 10);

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
  const taps = all.filter((e) => e.matches("button, a[href], input, select, textarea")).map((e) => e.getBoundingClientRect());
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


const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

async function journey(S) {
  await device(S.w, S.h, S.mobile);
  await step(`${S.name}: 처음으로 → 방문 전 홈 → 시연 페이지 '수령 완료' → 복약 중 홈`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 }); // 홈은 단계마다 다르다 (#120)
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 }); // 처음 연 사람: 탭 없는 앱 시작 (#120)
    if (await ev(() => !!document.querySelector('[data-testid="course-home"]'))) throw new Error("수령 완료 전인데 복약 중 홈");
    await d.fill(tid("demo-pickup-days"), "30");
    await setValue(tid("demo-pickup-date"), sevenDaysAgo(), d);
    await d.click(tid("demo-pickup-done"), { label: "수령 완료" });
    const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
    await waitCourse();
    return r;
  });
  await step(`${S.name}: 맞춤 한약 · 8일째 / 30일 · 다음 점검까지 7일 · 처방 이름 없음`, async () => {
    await waitProgress("8일째");
    const t = await progressText();
    if (!/30일 가운데/.test(t) || !/다음 점검까지 7일/.test(t)) throw new Error(t);
    const home = await ev(() => document.querySelector('[data-testid="course-home"]').textContent.replace(/\s+/g, " "));
    if (!/님을 위한 맞춤 한약/.test(home)) throw new Error("맞춤 한약 문구 없음");
    if (/귀비|보중익기|쌍화|처방/.test(home)) throw new Error("처방 이름이 보임");
    const chips = await ev(() => [...document.querySelectorAll('[aria-label="점검 날"] li')].map((li) => li.textContent.trim()));
    if (!/3일.*7일.*15일.*30일.*37일/.test(chips.join(" "))) throw new Error(chips.join("|"));
    await p.screenshot({ path: `${SHOTS}/course-${S.key}-1-home.png`, fullPage: true });
    return `${t.slice(0, 60)} · 칩 ${chips.join(" ")}`;
  });
  await step(`${S.name}: 오늘 복약은 시간표만 — 단추 없음 · 시간 크게`, async () => {
    const r = await ev(() => {
      const card = [...document.querySelectorAll("section")].find((s) => s.getAttribute("aria-labelledby") && s.querySelector(".course-dose-list"));
      const times = [...document.querySelectorAll(".course-dose-time")].map((e) => ({ t: e.textContent, px: parseFloat(getComputedStyle(e).fontSize) }));
      return { buttons: card.querySelectorAll("button, a").length, times, anyEat: /먹었어요|건너뛰기/.test(document.body.textContent) };
    });
    if (r.buttons || r.anyEat) throw new Error("먹었어요/건너뛰기 단추 " + JSON.stringify(r));
    if (r.times.length < 2 || r.times.some((x) => x.px < 24)) throw new Error("시간이 작음 " + JSON.stringify(r.times));
    return r.times.map((x) => `${x.t}(${x.px}px)`).join(" ");
  });
  await step(`${S.name}: 디자인 기준 (글자 · 누르는 곳 · 대비 · 넘침)`, () => checkDesign("복약 중 홈"));
  if (S.mobile) {
    await step(`${S.name}: 정보 순서 — 안전 → 인사 → 진행 → 오늘 복약 → 지금 컨디션 → 글자 크게 → 질문 · 상담`, async () => {
      const ys = await ev(() => {
        const y = (el) => el?.getBoundingClientRect().top + scrollY;
        const text = (s) => [...document.querySelectorAll("main *")].find((e) => e.children.length === 0 && e.textContent.includes(s));
        return [
          ["안전", y(document.querySelector(".course-safety"))],
          ["인사", y(document.querySelector(".course-greeting"))],
          ["진행", y(document.querySelector(".course-progress"))],
          ["오늘 복약", y(document.querySelector(".course-doses"))],
          ["지금 컨디션", y(document.querySelector(".course-cond"))],
          ["글자 크게", y(text("글자 크게 보기"))],
          ["질문", y(text("한약사에게 질문"))],
        ];
      });
      for (let i = 1; i < ys.length; i++) if (!(ys[i][1] > ys[i - 1][1])) throw new Error(JSON.stringify(ys));
      return ys.map(([n, v]) => `${n} ${Math.round(v)}`).join(" · ");
    });
    await step(`${S.name}: 아래 탭 사이 8px`, async () => {
      const gaps = await ev(() => { const r = [...document.querySelectorAll('[data-testid="main-nav"] a')].map((a) => a.getBoundingClientRect()); return r.slice(1).map((b, i) => Math.round(b.left - r[i].right)); });
      if (gaps.some((g) => g < 8)) throw new Error(gaps.join(","));
      return gaps.join(", ");
    });
  } else {
    await step(`${S.name}: 홈이 두 칸 (왼쪽 인사 · 진행 · 복약 / 오른쪽 컨디션 · 질문)`, async () => {
      const r = await ev(() => {
        const cols = [...document.querySelectorAll(".course-col")].map((c) => c.getBoundingClientRect());
        const doses = document.querySelector(".course-doses").getBoundingClientRect();
        const cond = document.querySelector(".course-cond").getBoundingClientRect();
        return { cols: cols.map((c) => [Math.round(c.x), Math.round(c.y), Math.round(c.width)]), dosesInLeft: doses.x < cols[1].x, condInRight: cond.x >= cols[1].x - 1 };
      });
      if (r.cols.length !== 2 || !(r.cols[0][0] < r.cols[1][0]) || Math.abs(r.cols[0][1] - r.cols[1][1]) > 2 || !r.dosesInLeft || !r.condInRight) throw new Error(JSON.stringify(r));
      return JSON.stringify(r.cols);
    });
  }
  await step(`${S.name}: 날짜 넘기기 — 15일째(점검 날) → 16일째 · 다음 점검 30일째`, async () => {
    await advance(7);
    await waitProgress("15일째");
    const a = await progressText();
    if (!/오늘은 점검 날이에요/.test(a)) throw new Error(a);
    await p.screenshot({ path: `${SHOTS}/course-${S.key}-2-check-day.png`, fullPage: true });
    await advance(1);
    await waitProgress("16일째");
    const b = await progressText();
    if (!/다음 점검까지 14일/.test(b)) throw new Error(b);
    return `${a.slice(0, 40)} → ${b.slice(0, 40)} · ${await checkDesign("넘긴 뒤 홈")}`;
  });
  await step(`${S.name}: 새로 고침 뒤에도 복약 중 홈이 남는다`, async () => {
    await p.reload({ timeout: 30000 });
    await waitCourse();
    await waitProgress("16일째");
    return "16일째";
  });
}

try {
  for (const S of SIZES) await journey(S);
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
