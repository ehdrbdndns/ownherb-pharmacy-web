// ego-browser e2e: 경과 리포트 · 연락 완료 · 내 기록 (티켓 #115). 휴대폰 390×844 · PC 1440×900.
//   처음으로 → (상담 전 체크 보낸 답을 저장소에 심음: 잠들기 2 · 자다 깸 4 · 1순위 고민 '잠들기 어려움' 4)
//   → 시연 페이지 '수령 완료'(2일치 · 8일 전 = 오늘 9일째 = 다 드신 뒤 점검 날) → 다 드신 뒤 점검을 화면에서 답함
//   휴대폰(경보 없음): 보내기 → 홈에 알림 카드 없음(#123) → 내 경과: '가장 불편했던 것 · 잠들기 어려움 0~10' 4 → 1 · 바뀐 문항(불편해진 것 먼저) · 판정 문구 없음 · 내 기록 막대
//   PC(경보 있음 · 묽은 변 예): 보내기 → 경보 → 내 경과 '약국이 먼저 연락드린 뒤' → 시연 페이지 '연락 완료' → 리포트 → 홈 경보 사라짐(알림 카드 없음)
//   화면마다: 가장 작은 글자 ≥ 14 · 누르는 곳 ≥ 44 · 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh progress   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx). e2e는 한 번에 하나씩.
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e progress ${Date.now()}`);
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
const h1 = () => ev(() => document.querySelector("main h1")?.textContent || "");
const waitH1 = (t) => p.waitForFunction((t) => (document.querySelector("main h1")?.textContent || "").includes(t), t, { timeout: 15000 });
const text = (sel) => ev((sel) => document.querySelector(sel)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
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
const daysAgo = (n) => new Date(Date.now() + 9 * 3600e3 - n * 86400e3).toISOString().slice(0, 10);

/** main(또는 대화 상자) 안에서 글이 같은 단추 · 링크를 찾아 누른다 */
let mark = 0;
const press = async (label, { kind = "button", within = "main" } = {}) => {
  const id = `e2e-${++mark}`;
  const ok = await ev(([label, kind, within, id]) => {
    const els = [...document.querySelectorAll(`${within} ${kind === "link" ? "a" : "button"}`)];
    const el = els.find((e) => e.textContent.replace("✓", "").replace(/\s+/g, " ").trim() === label);
    if (!el) return false;
    el.setAttribute("data-e2e", id);
    el.scrollIntoView({ block: "center" });
    return true;
  }, [label, kind, within, id]);
  if (!ok) throw new Error(`'${label}' 단추가 없어요 (화면: ${await h1()})`);
  await p.click(`[data-e2e="${id}"]`, { label });
};
const next = async () => {
  const b = await ev(() => { const b = document.querySelector(".check-foot .ui-btn--primary"); return { t: b?.textContent || "", d: !!b?.disabled }; });
  if (b.d) throw new Error(`[${b.t}]가 막혀 있어요 (화면: ${await h1()})`);
  const before = await text('[data-testid="checkin-count"]');
  await p.click(".check-foot .ui-btn--primary", { label: b.t });
  if (b.t === "다음") await p.waitForFunction((t) => (document.querySelector('[data-testid="checkin-count"]')?.textContent || "") !== t, before, { timeout: 10000 });
};
const answer = async (label) => { await press(label); await next(); };

// 디자인 기준 잣대 (check.ego.js와 같음 — 시연 페이지 · 고정 아래 탭 · [다음] 띠 뒤 단추는 사이 재기에서 뺀다)
const measure = () => ev(() => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0)) return c.slice(0, 3); } return [255, 255, 255]; };
  const visible = (el) => { const st = getComputedStyle(el), r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden"; };
  const mine = (el) => !el.closest(".ui-visually-hidden");
  let minFont = 99, minTap = 999, minContrast = 99, worst = "", tapWorst = "";
  const all = [...document.body.querySelectorAll("*")].filter((el) => mine(el) && visible(el));
  for (const el of all) {
    const st = getComputedStyle(el);
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      minFont = Math.min(minFont, parseFloat(st.fontSize));
      const c = ratio(rgb(st.color).slice(0, 3), bgOf(el));
      if (c < minContrast) { minContrast = c; worst = `${el.className || el.tagName} "${el.textContent.trim().slice(0, 12)}"`; }
    }
    if (el.matches("button, a[href], input, select, textarea, summary")) {
      const r = el.getBoundingClientRect(), t = Math.min(r.height, r.width);
      if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.tagName; }
    }
  }
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"], .check-foot')];
  const reachable = (el) => {
    if (overlays.some((o) => o.contains(el))) return true;
    const r = el.getBoundingClientRect();
    return !overlays.some((o) => { const q = o.getBoundingClientRect(), m = 8; return r.left < q.right + m && r.right > q.left - m && r.top < q.bottom + m && r.bottom > q.top - m; });
  };
  const taps = all.filter((e) => e.matches("button, a[href], input, select, textarea, summary") && reachable(e)).map((e) => e.getBoundingClientRect());
  let minGap = 999;
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) {
    const a = taps[i], b = taps[j];
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (dx < 0 && dy < 0) continue;
    const gap = dx < 0 ? dy : dy < 0 ? dx : Math.max(dx, dy);
    if (gap < 40) minGap = Math.min(minGap, gap);
  }
  return { minFont, minTap: Math.round(minTap), tapWorst, minGap: Math.round(minGap), minContrast: +minContrast.toFixed(2), worst, overflowX: document.documentElement.scrollWidth > innerWidth };
});
const checkDesign = async (label) => {
  await p.waitForTimeout(300);
  const m = await measure();
  const bad = [];
  if (m.minFont < 14) bad.push(`글자 ${m.minFont}`);
  if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
  if (m.minGap < 8) bad.push(`누르는 곳 사이 ${m.minGap}`);
  if (m.minContrast < 4.5) bad.push(`대비 ${m.minContrast} ${m.worst}`);
  if (m.overflowX) bad.push("가로 넘침");
  if (bad.length) throw new Error(`${label}: ${bad.join(" · ")}`);
  return `글자 ${m.minFont} · 누르는 곳 ${m.minTap} · 사이 ${m.minGap} · 대비 ${m.minContrast}`;
};

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true, alert: false },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false, alert: true },
];
const VERDICT = /좋아졌|나빠졌|좋아짐|나빠짐|개선|악화|효과|판정|호전/;
const toTab = (label) => press(label, { kind: "link", within: '[data-testid="main-nav"]' });
const notices = () => ev(() => [...document.querySelectorAll(".ui-notice-title")].map((e) => e.textContent.replace(/\s+/g, " ").trim()));

async function journey(S) {
  await device(S.w, S.h, S.mobile);
  await step(`${S.name}: 처음으로 → 체크 답 심기 → 수령 완료(2일치 · 8일 전) → 홈 '오늘의 점검 · 9일째 · 다 드신 뒤'`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 }); // 홈은 단계마다 다르다 (#120)
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 }); // 처음 연 사람: 탭 없는 앱 시작 (#120)
    await ev(() => localStorage.setItem("pharmacy-web:check.sent", JSON.stringify({ seed: { sentAt: new Date().toISOString(), answers: {
      sex: "남", birth: "19900501", start: "body",
      body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 2, intensity: 4 }, "6.1.1": { since: 2, days: 4, intensity: 8 } } },
      priority: { id: "6.1.0", value: 4 } } } })));
    await d.fill(tid("demo-pickup-days"), "2");
    await setValue(tid("demo-pickup-date"), daysAgo(8), d);
    await d.click(tid("demo-pickup-done"), { label: "수령 완료" });
    await p.waitForSelector(tid("today-check"), { state: "visible", timeout: 15000 });
    const t = await text(tid("today-check"));
    if (!/9일째 · 다 드신 뒤/.test(t)) throw new Error(t);
    return t;
  });
  await step(`${S.name}: 다 드신 뒤 점검 답하기 (챙겨 드심 없음)${S.alert ? " · 묽은 변 예" : ""} → 보내기`, async () => {
    await p.click(tid("today-check"), { label: "오늘의 점검" }); // 원문처럼 점검 날 칩이 링크
    await p.waitForSelector(tid("checkin-count"), { state: "visible", timeout: 15000 });
    const c1 = await text(tid("checkin-count"));
    if (!/9일째 · 다 드신 뒤 · 질문 1 \//.test(c1)) throw new Error(c1);
    await answer("없어요"); // 새 증상
    // 오후 기력 0 → 1 (1~2일 · 1), 잠들기 2 → 0, 자다 깸 4 → 4 (매일 · 8), 나머지 없었어요
    await press("1~2일"); await answer("1");
    for (let i = 0; i < 4; i++) await answer("없었어요"); // K02~K05
    await press("매일"); await answer("8"); // K06
    for (let i = 0; i < 9; i++) await answer("없었어요"); // K07~K15
    await answer("보통"); // 대변 모양
    await answer("1"); // 가장 불편한 것
    await answer("비슷함");
    await answer(S.alert ? "예" : "아니요"); // 묽은 변
    await answer("아니요"); // 새 약
    await press("아니요"); // 수술
    await next();
    await waitH1("점검을 보냈어요");
    const alert = await ev(() => !!document.querySelector('[data-testid="alert-notice"]'));
    if (alert !== S.alert) throw new Error(`경보 ${alert}`);
    return `${c1} · 경보 ${alert ? "있음" : "없음"}`;
  });
  if (!S.alert) {
    await step(`${S.name}: 홈 — 화면 안 알림 카드 없음 (리포트는 내 경과에서 본다, #123)`, async () => {
      await press("홈으로", { kind: "link" });
      await p.waitForSelector(tid("course-home"), { state: "visible", timeout: 15000 });
      const n = await notices();
      if (n.some((t) => /경과 리포트가 왔어요/.test(t)) || (await ev(() => !!document.querySelector('[aria-label="알림"]')))) throw new Error("알림 카드: " + n.join(" / "));
      await p.screenshot({ path: `${SHOTS}/progress-${S.key}-1-home.png`, fullPage: true });
      return await checkDesign("리포트 보낸 뒤 홈");
    });
  } else {
    await step(`${S.name}: 경보 있음 — 홈에 리포트 알림 없음 · 내 경과 '약국이 먼저 연락드린 뒤'`, async () => {
      await press("홈으로", { kind: "link" });
      await p.waitForSelector(tid("course-home"), { state: "visible", timeout: 15000 });
      const n = await notices();
      if (n.some((t) => /경과 리포트가 왔어요/.test(t))) throw new Error("연락 완료 전에 리포트 알림");
      await toTab("내 경과");
      await waitH1("내 경과");
      await p.waitForFunction(() => /약국이 먼저 연락드린 뒤 경과 리포트를 보내 드려요/.test(document.querySelector("main")?.textContent || ""), null, { timeout: 10000 });
      if (await ev(() => !!document.querySelector(".pg-report"))) throw new Error("연락 완료 전에 리포트");
      if (await ev(() => !!document.querySelector('[data-testid="bar-latest"]'))) throw new Error("연락 완료 전에 막대에 다 드신 뒤 기록");
      await p.screenshot({ path: `${SHOTS}/progress-${S.key}-1-hold.png`, fullPage: true });
      return await checkDesign("보류 중 내 경과");
    });
    await step(`${S.name}: 시연 페이지 '연락 완료' → 리포트가 온다`, async () => {
      await d.click(tid("demo-contact"), { label: "연락 완료" });
      const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
      if (!/경보 1건 연락 완료 · 경과 리포트를 보냈어요/.test(r)) throw new Error(r);
      await p.waitForSelector(".pg-report", { state: "visible", timeout: 10000 });
      return r;
    });
  }
  await step(`${S.name}: 내 경과 — 리포트 '가장 불편했던 것 0~10' 4 → 1 · 불편해진 것 먼저 · 판정 문구 없음`, async () => {
    if (!S.alert) { await toTab("내 경과"); await waitH1("내 경과"); }
    await p.waitForSelector(".pg-report", { state: "visible", timeout: 10000 });
    const r = await ev(() => ({
      pri: document.querySelector('[data-testid="report-priority"]')?.textContent.replace(/\s+/g, " ") || "",
      rows: [...document.querySelectorAll('[data-testid="report-changed"] li')].map((li) => li.textContent.replace(/\s+/g, " ").trim()),
      all: document.querySelector(".pg-report")?.textContent || "",
      img: document.querySelector('[data-testid="report-priority"] [role="img"]')?.getAttribute("aria-label"),
    }));
    if (!/가장 불편했던 것 · 잠들기 어려움/.test(r.pri) || !/0~10/.test(r.pri) || !/4 → 1/.test(r.pri)) throw new Error(r.pri);
    if (r.rows.join("|") !== "오후 기력 0 → 1 (+1)|잠들기 2 → 0 (−2)") throw new Error(r.rows.join("|"));
    if (VERDICT.test(r.all)) throw new Error("판정 문구: " + r.all.match(VERDICT)[0]);
    await p.screenshot({ path: `${SHOTS}/progress-${S.key}-2-report.png`, fullPage: true });
    return `${r.img} · ${r.rows.join(" / ")} · ${await checkDesign("경과 리포트")}`;
  });
  await step(`${S.name}: 내 기록 막대 — 복용 전 6 · 9일째 5 (0~60, 글자 · 값 · 점선 오차 칸)`, async () => {
    const r = await ev(() => {
      const box = document.querySelector(".pg-record");
      const w = (id) => { const b = box.querySelector(`[data-testid="${id}"]`); const t = b.parentElement.getBoundingClientRect(); return Math.round((b.getBoundingClientRect().width / t.width) * 100); };
      return {
        aria: box.querySelector('[role="img"]')?.getAttribute("aria-label"),
        labels: [...box.querySelectorAll(".pg-bar-label")].map((e) => e.textContent),
        values: [...box.querySelectorAll(".pg-bar-value")].map((e) => e.textContent),
        wb: w("bar-before"), wl: w("bar-latest"),
        band: !!box.querySelector(".pg-bar-band"), legend: box.querySelector(".pg-legend")?.textContent.trim(),
      };
    });
    if (r.labels.join() !== "복용 전,9일째" || r.values.join() !== "6,5" || r.wb !== 10 || Math.abs(r.wl - 8) > 1 || !r.band || !/측정 오차 ±4점/.test(r.legend)) throw new Error(JSON.stringify(r));
    // PC는 두 칸: 리포트 왼쪽 · 내 기록 오른쪽
    if (!S.mobile) {
      const side = await ev(() => document.querySelector(".pg-record").getBoundingClientRect().left > document.querySelector(".pg-report").getBoundingClientRect().right);
      if (!side) throw new Error("PC 두 칸이 아니에요");
    }
    await ev(() => document.querySelector(".pg-record").scrollIntoView({ block: "center" }));
    await p.screenshot({ path: `${SHOTS}/progress-${S.key}-3-record.png`, fullPage: false });
    return `${r.aria} · ${await checkDesign("내 기록")}`;
  });
  if (S.alert) {
    await step(`${S.name}: 홈 — 경보는 사라짐 · 알림 카드 없음`, async () => {
      await toTab("홈");
      await p.waitForSelector(tid("course-home"), { state: "visible", timeout: 15000 });
      await p.waitForFunction(() => !document.querySelector('[data-testid="course-home"] [data-testid="alert-notice"]'), null, { timeout: 10000 });
      const n = await notices();
      if (n.some((t) => /경과 리포트가 왔어요/.test(t))) throw new Error("알림 카드: " + n.join(" / "));
      await p.screenshot({ path: `${SHOTS}/progress-${S.key}-4-home.png`, fullPage: true });
      return await checkDesign("연락 완료 뒤 홈");
    });
  }
}

try {
  for (const S of SIZES) await journey(S);
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
