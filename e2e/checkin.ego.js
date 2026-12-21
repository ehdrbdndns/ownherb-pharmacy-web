// ego-browser e2e: 6단계 점검 · 지금 컨디션 · 안전 신호 · 경보 (티켓 #114). 휴대폰 390×844 · PC 1440×900.
//   처음으로 → 시연 페이지 '수령 완료'(14일치 · 2일 전 수령 = 오늘 3일째 첫 반응) → 홈 '오늘의 점검 · 3일째 · 첫 반응'
//   → 한 화면 한 문항 (질문 n / N) → 새 증상 '있어요' → '검은 변' 누르는 즉시 '안전 신호 119' → 핵심 문항 · 1순위 고민 눈금(0 없었어요 · 1 가벼움 ~ 10 견디기 힘듦) …
//   → 보내기 → 안전 신호 119 + '경보 · 약국이 연락드릴게요' → 홈에 경보 · 오늘의 점검 사라짐
//   → 지금 컨디션 '전부 없었어요'(한 번 더 확인) → 추위 · 더위부터 이어서 → 기록 → 홈 '마지막 기록'
//   → 날짜 넘기기 1일 → /check-in '지금 답할 점검이 없어요'
//   화면마다: 가장 작은 글자 ≥ 14 · 누르는 곳 ≥ 44 · 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh checkin   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx). e2e는 한 번에 하나씩.
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e checkin ${Date.now()}`);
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
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

async function journey(S) {
  await device(S.w, S.h, S.mobile);
  await step(`${S.name}: 처음으로 → 수령 완료(14일치 · 2일 전) → 홈 '오늘의 점검 · 3일째 · 첫 반응'`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 }); // 홈은 단계마다 다르다 (#120)
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 }); // 처음 연 사람: 탭 없는 앱 시작 (#120)
    await d.fill(tid("demo-pickup-days"), "14");
    await setValue(tid("demo-pickup-date"), daysAgo(2), d);
    await d.click(tid("demo-pickup-done"), { label: "수령 완료" });
    await p.waitForSelector(tid("today-check"), { state: "visible", timeout: 15000 });
    const t = await text(tid("today-check"));
    if (!/3일째 · 첫 반응/.test(t)) throw new Error(t);
    await p.screenshot({ path: `${SHOTS}/checkin-${S.key}-1-home.png`, fullPage: true });
    return `${t} · ${await checkDesign("점검 날 홈")}`;
  });
  await step(`${S.name}: 한 화면 한 문항 n/N → 새 증상 '검은 변' → 그 자리에서 안전 신호 119`, async () => {
    await p.click(tid("today-check"), { label: "오늘의 점검" }); // 원문처럼 점검 날 칩이 링크
    await p.waitForSelector(tid("checkin-count"), { state: "visible", timeout: 15000 });
    const c1 = await text(tid("checkin-count"));
    if (!/3일째 · 첫 반응 · 질문 1 \/ 23/.test(c1)) throw new Error(c1);
    const design1 = await checkDesign("점검 첫 문항");
    await answer("거의 안 빠뜨림");
    await answer("있어요");
    if (await ev(() => !!document.querySelector('[data-testid="safety-signal"]'))) throw new Error("고르기 전에 안전 신호");
    await press("검은 변");
    await p.waitForSelector(tid("safety-signal"), { state: "visible", timeout: 5000 });
    const lv = await ev(() => document.querySelector('[data-testid="safety-signal"]').dataset.level);
    const st = await text(tid("safety-signal"));
    if (lv !== "119" || !/안전 신호 · 바로 119/.test(st)) throw new Error(`${lv} ${st}`);
    // 색만이 아님: 아이콘 글(!!) + 종류 글(중요) + 단계 글
    const icon = await ev(() => document.querySelector('[data-testid="safety-signal"] .ui-notice-icon')?.textContent);
    if (icon !== "!!" || !/중요/.test(st)) throw new Error(`아이콘 ${icon} · ${st}`);
    await p.screenshot({ path: `${SHOTS}/checkin-${S.key}-2-safety.png`, fullPage: true });
    const dz = await checkDesign("새 증상 고르기 + 119 안내");
    await next();
    return `${c1} · ${st.slice(0, 40)} · ${design1} / ${dz}`;
  });
  await step(`${S.name}: 핵심 문항(며칠 → 얼마나) · 1순위 고민 눈금 · 나머지 → 보내기`, async () => {
    const q1 = await h1();
    if (!/^복용을 시작한 뒤로, 오후가 되면/.test(q1)) throw new Error(q1);
    await press("1~2일");
    await p.waitForFunction(() => [...document.querySelectorAll("main legend")].some((l) => l.textContent.includes("얼마나 불편")), null, { timeout: 5000 });
    const ends = await text(".check-q-ends");
    if (!/1 가벼움/.test(ends) || !/10 견디기 힘듦/.test(ends)) throw new Error(ends);
    const dSev = await checkDesign("며칠 + 얼마나");
    await answer("5");
    for (let i = 0; i < 14; i++) await answer("없었어요");
    await answer("보통"); // 대변 모양
    const key = await text(tid("priority-scale-key"));
    if (key !== "0 없었어요 · 1 가벼움 ~ 10 견디기 힘듦") throw new Error(key);
    const dPri = await checkDesign("1순위 고민 0~10");
    await answer("0");
    await answer("비슷함");
    await answer("아니요"); // 묽은 변
    await answer("아니요"); // 새 약
    const last = await h1();
    if (!/수술/.test(last)) throw new Error(last);
    await press("아니요");
    await next(); // 보내기
    await waitH1("점검을 보냈어요");
    return `${key} · ${dSev} / ${dPri}`;
  });
  await step(`${S.name}: 결과 — 안전 신호 119 + '경보 · 약국이 연락드릴게요'(아이콘 · 글)`, async () => {
    const r = await ev(() => ({
      lv: document.querySelector('[data-testid="safety-signal"]')?.dataset.level,
      alert: document.querySelector('[data-testid="alert-notice"]')?.textContent.replace(/\s+/g, " ") || "",
      icon: document.querySelector('[data-testid="alert-notice"] .ui-notice-icon')?.textContent,
    }));
    if (r.lv !== "119" || !/경보 · 약국이 연락드릴게요/.test(r.alert) || r.icon !== "!") throw new Error(JSON.stringify(r));
    await p.screenshot({ path: `${SHOTS}/checkin-${S.key}-3-result.png`, fullPage: true });
    return `${r.alert.slice(0, 40)} · ${await checkDesign("보낸 뒤")}`;
  });
  await step(`${S.name}: 홈 — 경보가 보이고 오늘의 점검은 사라짐`, async () => {
    await press("홈으로", { kind: "link" });
    await p.waitForSelector(tid("course-home"), { state: "visible", timeout: 15000 });
    const r = await ev(() => ({
      alert: !!document.querySelector('[data-testid="course-home"] [data-testid="alert-notice"]'),
      today: !!document.querySelector('[data-testid="today-check"]'),
      prog: document.querySelector('[aria-label="복용 진행"]')?.textContent.replace(/\s+/g, " ") || "",
    }));
    if (!r.alert || r.today || !/오늘 점검을 보냈어요/.test(r.prog)) throw new Error(JSON.stringify(r));
    await p.screenshot({ path: `${SHOTS}/checkin-${S.key}-4-home-alert.png`, fullPage: true });
    return `${r.prog.slice(0, 50)} · ${await checkDesign("경보 홈")}`;
  });
  await step(`${S.name}: 지금 컨디션 '전부 없었어요' → 한 번 더 확인 → 추위 · 더위부터 → 기록 → 홈 '마지막 기록'`, async () => {
    await press("지금 컨디션 남기기", { kind: "link" });
    await p.waitForSelector(tid("checkin-count"), { state: "visible", timeout: 15000 });
    const c = await text(tid("checkin-count"));
    if (!/지금 컨디션 · 질문 1 \/ 19/.test(c)) throw new Error(c);
    await press("지난 7일, 불편한 곳이 하나도 없었어요");
    await p.waitForSelector('[role="dialog"]', { state: "visible", timeout: 5000 });
    await p.screenshot({ path: `${SHOTS}/checkin-${S.key}-5-none-confirm.png`, fullPage: false });
    const dDialog = await checkDesign("전부 없었어요 확인");
    await press("네, 전부 없었어요", { within: '[role="dialog"]' });
    await waitH1("추위와 더위 중 무엇을 더 탔나요?");
    await answer("비슷");
    await answer("보통");
    await answer("괜찮아요");
    await press("보통");
    await next(); // 기록하기
    await waitH1("컨디션을 기록했어요");
    await press("홈으로", { kind: "link" });
    await p.waitForFunction(() => /1분 · 마지막 기록 오늘/.test(document.querySelector(".course-main")?.textContent || ""), null, { timeout: 10000 });
    return `${c} · ${dDialog} · ${await text(".course-main small")}`;
  });
  await step(`${S.name}: 날짜 넘기기 1일 → 답한 점검 뒤라 열린 점검 없음 → /check-in 열리지 않음`, async () => {
    await advance(1);
    await p.goto(APP + "/check-in", { timeout: 30000 });
    await p.waitForFunction(() => /지금 답할 점검이 없어요/.test(document.querySelector("main")?.textContent || ""), null, { timeout: 15000 });
    return (await text("main .ui-card p")).slice(0, 60);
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
