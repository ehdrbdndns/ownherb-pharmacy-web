// ego-browser e2e: 6단계 한약사에게 묻기 여정 (티켓 #116). 휴대폰 390×844 · PC 1440×900.
//   처음으로 → 시연 페이지 '수령 완료' → 아래 탭 '상담' → [질문 남기기] → 분야(1/2) → 질문 쓰기(2/2) → 보냄 화면(답 시각)
//   → 상담 목록에 '답변 대기' → 시연 페이지 '답 넣기' → 홈 알림 카드 → 상담에서 [답 읽었어요] → 카드 사라짐 → 새로 고침 뒤에도 질문 · 답이 남는다
//   화면마다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh ask   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e ask ${Date.now()}`);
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



// 글자로 요소를 찾아 눌러 본다 (표시를 달고 p.click)
let mark = 0;
const clickText = async (selector, text, label) => {
  const id = "e2e" + ++mark;
  const ok = await ev(({ selector, text, id }) => {
    const el = [...document.querySelectorAll(selector)].find((e) => e.textContent.replace(/\s+/g, " ").trim() === text);
    if (el) el.setAttribute("data-e2e", id);
    return !!el;
  }, { selector, text, id });
  if (!ok) throw new Error(`'${text}' (${selector})를 찾지 못했어요`);
  await p.click(`[data-e2e="${id}"]`, { label: label || text });
};
const nav = (t) => clickText('[data-testid="main-nav"] a', t, "아래 탭 " + t);
const mainText = () => ev(() => document.querySelector("main").textContent.replace(/\s+/g, " ").trim());
const waitMain = async (re, what) => {
  for (let i = 0; i < 60; i++) { if (re.test(await mainText())) return; await p.waitForTimeout(250); }
  throw new Error(`${what}: ${(await mainText()).slice(0, 80)}`);
};
const disabled = (text) => ev((text) => { const b = [...document.querySelectorAll("main button")].find((e) => e.textContent.trim() === text); return b ? b.disabled : null; }, text);

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

async function journey(S) {
  await device(S.w, S.h, S.mobile);
  await step(`${S.name}: 처음으로 → 시연 페이지 '수령 완료' → 복약 중 홈`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 }); // 홈은 단계마다 다르다 (#120)
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 }); // 처음 연 사람: 탭 없는 앱 시작 (#120)
    await d.fill(tid("demo-pickup-days"), "14");
    await setValue(tid("demo-pickup-date"), sevenDaysAgo(), d);
    await d.click(tid("demo-pickup-done"), { label: "수령 완료" });
    await waitCourse();
    return "복약 중 홈";
  });
  await step(`${S.name}: 아래 탭 '상담' → 질문 남기기 · 보낸 질문 없음`, async () => {
    await nav("상담");
    await waitH1("상담");
    await waitMain(/질문 남기기/, "질문 남기기");
    const t = await mainText();
    if (!/아직 보낸 질문이 없어요/.test(t)) throw new Error(t.slice(0, 100));
    await p.screenshot({ path: `${SHOTS}/ask-${S.key}-1-consult.png`, fullPage: true });
    return await checkDesign("상담 탭");
  });
  await step(`${S.name}: 1/2 분야 — 고르기 전 [다음] 꺼짐 · 119 안내`, async () => {
    await clickText("main a", "질문 남기기");
    await waitMain(/1 \/ 2/, "1 / 2");
    if ((await disabled("다음")) !== true) throw new Error("분야를 고르기 전인데 [다음]이 켜져 있어요");
    if (!/119/.test(await mainText())) throw new Error("119 안내 없음");
    await p.screenshot({ path: `${SHOTS}/ask-${S.key}-2-category.png`, fullPage: true });
    return await checkDesign("질문 1/2");
  });
  await step(`${S.name}: 분야 고르면 [다음] 켜짐 → 2/2 질문 쓰기 — 자주 묻는 문장 · 비면 [질문 보내기] 꺼짐`, async () => {
    await clickText("main button", "생활 · 식사");
    if ((await disabled("다음")) !== false) throw new Error("분야를 골랐는데 [다음]이 꺼져 있어요");
    await clickText("main button", "다음");
    await waitMain(/2 \/ 2/, "2 / 2");
    if ((await disabled("질문 보내기")) !== true) throw new Error("빈 질문인데 [질문 보내기]가 켜져 있어요");
    await clickText("main button", "커피 마셔도 되나요?");
    const v = await ev(() => document.querySelector("main textarea").value);
    if (v !== "커피 마셔도 되나요?") throw new Error("칸 값 " + v);
    await p.screenshot({ path: `${SHOTS}/ask-${S.key}-3-write.png`, fullPage: true });
    return await checkDesign("질문 2/2");
  });
  await step(`${S.name}: [질문 보내기] → 질문을 받았어요 · 답 시각`, async () => {
    await clickText("main button", "질문 보내기");
    await waitMain(/질문을 받았어요/, "보냄 화면");
    const t = await mainText();
    if (!/\d{2}:\d{2}까지/.test(t) || /사진/.test(t)) throw new Error(t.slice(0, 120));
    await p.screenshot({ path: `${SHOTS}/ask-${S.key}-4-sent.png`, fullPage: true });
    return (t.match(/\d{2}:\d{2}까지/) || [])[0] + " · " + (await checkDesign("보냄 화면"));
  });
  await step(`${S.name}: 질문 목록 — 답변 대기로 남는다`, async () => {
    await clickText("main a", "질문 목록 보기");
    await waitMain(/답변 대기/, "답변 대기");
    const t = await mainText();
    if (!/커피 마셔도 되나요\?/.test(t) || !/생활 · 식사/.test(t)) throw new Error(t.slice(0, 120));
    return await checkDesign("질문 목록(대기)");
  });
  await step(`${S.name}: 시연 페이지 '답 넣기' → 홈 알림 카드`, async () => {
    await d.click(tid("demo-answer"), { label: "답 넣기" });
    const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
    await nav("홈");
    await waitCourse();
    for (let i = 0; i < 40; i++) { if (await ev(() => [...document.querySelectorAll("article")].some((a) => /한약사가 질문에 답했어요/.test(a.textContent)))) break; await p.waitForTimeout(250); }
    if (!(await ev(() => [...document.querySelectorAll("article")].some((a) => /한약사가 질문에 답했어요/.test(a.textContent) && /커피 마셔도 되나요/.test(a.textContent))))) throw new Error("알림 카드가 없어요");
    await p.screenshot({ path: `${SHOTS}/ask-${S.key}-5-notice.png`, fullPage: true });
    return r + " · " + (await checkDesign("홈 알림 카드"));
  });
  await step(`${S.name}: 상담에서 답 보기 → [답 읽었어요] → 읽었어요 · 새 답 사라짐`, async () => {
    await nav("상담");
    await waitMain(/답변 완료/, "답변 완료");
    const t = await mainText();
    if (!/커피는 하루 한 잔/.test(t) || !/새 답/.test(t)) throw new Error(t.slice(0, 160));
    await p.screenshot({ path: `${SHOTS}/ask-${S.key}-6-answer.png`, fullPage: true });
    const d1 = await checkDesign("질문 목록(답 도착)");
    await clickText("main button", "답 읽었어요");
    await waitMain(/읽었어요/, "읽었어요");
    const t2 = await mainText();
    if (/새 답/.test(t2) || /답 읽었어요/.test(t2)) throw new Error(t2.slice(0, 160));
    return d1;
  });
  await step(`${S.name}: 홈 알림 카드가 사라진다 · 새로 고침 뒤에도 질문 · 답이 남는다`, async () => {
    await nav("홈");
    await waitCourse();
    await p.waitForTimeout(500);
    if (await ev(() => [...document.querySelectorAll("article")].some((a) => /한약사가 질문에 답했어요/.test(a.textContent)))) throw new Error("읽음 뒤에도 알림 카드가 남아 있어요");
    await p.goto(APP + "/consult", { timeout: 30000 });
    await waitMain(/답변 완료/, "새로 고침 뒤 목록");
    const t = await mainText();
    if (!/커피 마셔도 되나요\?/.test(t) || !/읽었어요/.test(t)) throw new Error(t.slice(0, 160));
    return "목록 유지";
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
