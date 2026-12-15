// ego-browser e2e: 이어서 받기 · 보류 카드 · 복약 끝난 홈 · 자녀 띠 (티켓 #117). 휴대폰 390×844 · PC 1440×900.
//   처음으로 → 시연 페이지 '수령 완료'(14일치 · 11일 전 수령 = 12일째) → '약이 2일 뒤에 끝나요' 카드(진행 아래 · 오늘 복약 위)
//   → [받을게요](새로 고침 뒤에도 안 묻는다) → [맞춤 한약 이어서 받기] = 웹 예약 /book
//   → 날짜 넘기기 3일: '다 드신 지 1일째' + '복약이 끝났어요' 홈 → 14일 더: 카드 사라짐
//   → 시연 페이지 조제 보류 · 진료 뒤 재방문(복약 중 홈) → 보류 풀기 → 처음으로 뒤 예약 없는 홈(#124)에도 보류 카드('상담 예약하기' 칸 위)
//   → 아이 이름을 넣고 수령 완료하면 '자녀 ○○ 님의 기록이에요' 띠
//   화면마다: 가장 작은 글자 ≥ 14 · 누르는 곳 ≥ 44 · 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh continue   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e continue ${Date.now()}`);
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
const waitSel = (s) => p.waitForSelector(tid(s), { state: "visible", timeout: 15000 });
const gone = async (s) => {
  for (let i = 0; i < 40; i++) { if (!(await ev((s) => !!document.querySelector(`[data-testid="${s}"]`), s))) return; await p.waitForTimeout(150); }
  throw new Error(`${s}가 사라지지 않았어요`);
};
const textOf = (s) => ev((s) => document.querySelector(`[data-testid="${s}"]`)?.textContent.replace(/\s+/g, " ").trim() || "", s);
const ringText = () => ev(() => document.querySelector(".course-ring-main")?.textContent || "");
const waitRing = async (want) => {
  for (let i = 0; i < 60; i++) { if ((await ringText()) === want) return; await p.waitForTimeout(250); }
  throw new Error(`진행 고리가 '${want}'이 아니에요: '${await ringText()}'`);
};
const setValue = (selector, value, page = p) => page.evaluate(({ selector, value }) => {
  const el = document.querySelector(selector);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}, { selector, value });
const demoClick = async (id, label) => { await d.click(tid(id), { label }); };
/** 시연 페이지 '날짜 넘기기'. 고객 탭은 storage 이벤트로 조금 뒤 바뀐다 — 홈 날짜가 있으면 바뀔 때까지, 없으면 잠깐 기다린다 */
const advance = async (n) => {
  const before = await p.evaluate(() => document.querySelector('[data-testid="today"]')?.textContent ?? null);
  await d.fill(tid("demo-days"), String(n));
  await d.click(tid("demo-advance"), { label: "날짜 넘기기" });
  if (before === null) await p.waitForTimeout(400);
  else await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 10000 });
};
const daysAgo = (n) => new Date(Date.now() + 9 * 3600e3 - n * 86400e3).toISOString().slice(0, 10);
const pickup = async ({ days = "14", ago, child = "" }) => {
  await d.fill(tid("demo-pickup-days"), days);
  await setValue(tid("demo-pickup-date"), daysAgo(ago), d);
  await d.fill(tid("demo-pickup-child"), child);
  await d.click(tid("demo-pickup-done"), { label: "수령 완료" });
  await waitSel("course-home");
};
const reset = async () => {
  await p.goto(APP + "/", { timeout: 30000 });
  await p.waitForSelector("main", { state: "visible", timeout: 15000 }); // 홈은 단계마다 다르다 (#120)
  await d.click(tid("demo-reset"), { label: "처음으로" });
  await waitSel("start"); // 처음 연 사람: 탭 없는 앱 시작 (#120)
};

/** 2단계 앱 시작 → 앱 연결 → 앱 동의 → 바로 날짜 · 시간 고르기 (#123). consent: all = 전체 동의 · required = 필수만 */
const onboard = async (consent = "all", name = "김지수") => {
  const h1Has = (t) => p.waitForFunction((t) => (document.querySelector("main h1")?.textContent || "").includes(t), t, { timeout: 15000 });
  await p.waitForSelector('[data-testid="start"]', { state: "visible", timeout: 15000 });
  await p.click("loc=role:link[name='이름 · 전화번호로 시작']", { label: "이름 · 전화번호로 시작" });
  await h1Has("앱 연결");
  await p.fill('input[autocomplete="name"]', name);
  await p.fill('input[type="tel"]', "010-1234-5678");
  await p.click("loc=role:button[name='인증번호 받기']", { label: "인증번호 받기" });
  await p.waitForSelector('input[autocomplete="one-time-code"]', { state: "visible", timeout: 5000 });
  await p.fill('input[autocomplete="one-time-code"]', "123456"); // src/mock/booking.ts DEMO_CODE
  await p.click("loc=role:button[name='확인']", { label: "확인" });
  await h1Has("동의 설정을 해 주세요");
  if (consent === "all") await p.click("loc=role:checkbox[name='전체 동의 (선택 포함)']", { label: "전체 동의" });
  else for (const t of ["만 14세 이상입니다", "앱 이용 · 개인정보 수집", "건강 관련 민감정보"]) await p.click(`loc=role:checkbox[name*="${t}"]`, { label: t });
  await p.click("loc=role:button[name='동의하고 시작']", { label: "동의하고 시작" });
  // 동의 뒤는 예약 없는 홈 — '상담 예약하기' 칸을 눌러 날짜 · 시간으로 (#124)
  await h1Has("아직 예약이 없어요");
  await p.click('[data-testid="book-slot"]', { label: "상담 예약하기" });
  await h1Has("상담 예약");
};

// 디자인 기준 잣대 (course.ego.js와 같다: 고객 화면만 잰다)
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
  await p.waitForTimeout(300);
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
  await step(`${S.name}: 12일째(14일치) → '약이 2일 뒤에 끝나요' 이어서 받기 카드`, async () => {
    await reset();
    await pickup({ ago: 11 });
    await waitRing("12일째");
    await waitSel("continue-card");
    const t = await textOf("continue-card");
    if (!/약이 2일 뒤에 끝나요/.test(t) || !/맞춤 한약 이어서 받기/.test(t)) throw new Error(t);
    if (!/광고 · 선택/.test(t) || !/동의하지 않아도 이어 받기는 그대로/.test(t)) throw new Error("광고 수신 질문: " + t);
    await p.screenshot({ path: `${SHOTS}/continue-${S.key}-1-soon.png`, fullPage: true });
    return t.slice(0, 50);
  });
  if (S.mobile) {
    await step(`${S.name}: 정보 순서 — 안전 → 인사 → 진행 → 이어서 받기 → 오늘 복약 → 지금 컨디션`, async () => {
      const ys = await ev(() => {
        const y = (el) => el?.getBoundingClientRect().top + scrollY;
        return [
          ["안전", y(document.querySelector(".course-safety"))],
          ["인사", y(document.querySelector(".course-greeting"))],
          ["진행", y(document.querySelector(".course-progress"))],
          ["이어서 받기", y(document.querySelector('[data-testid="continue-card"]'))],
          ["오늘 복약", y(document.querySelector(".course-doses"))],
          ["지금 컨디션", y(document.querySelector(".course-cond"))],
        ];
      });
      for (let i = 1; i < ys.length; i++) if (!(ys[i][1] > ys[i - 1][1])) throw new Error(JSON.stringify(ys));
      return ys.map(([n, v]) => `${n} ${Math.round(v)}`).join(" · ");
    });
  } else {
    await step(`${S.name}: 이어서 받기 카드가 왼쪽 칸 · 진행 아래`, async () => {
      const r = await ev(() => {
        const cols = [...document.querySelectorAll(".course-col")].map((c) => c.getBoundingClientRect());
        const card = document.querySelector('[data-testid="continue-card"]').getBoundingClientRect();
        const prog = document.querySelector(".course-progress").getBoundingClientRect();
        return { inLeft: card.x < cols[1].x, belowProgress: card.top >= prog.bottom - 1 };
      });
      if (!r.inLeft || !r.belowProgress) throw new Error(JSON.stringify(r));
    });
  }
  await step(`${S.name}: 디자인 기준 (이어서 받기 카드가 있는 홈)`, () => checkDesign("이어서 받기 홈"));
  await step(`${S.name}: [받을게요] → 저장 · 새로 고침 뒤에도 다시 묻지 않는다`, async () => {
    await p.click('[data-testid="continue-card"] button:has-text("받을게요")', { label: "받을게요" });
    for (let i = 0; i < 40 && !/언제든 끌 수 있어요/.test(await textOf("continue-card")); i++) await p.waitForTimeout(150);
    if (!/언제든 끌 수 있어요/.test(await textOf("continue-card"))) throw new Error("저장 안내 없음");
    await p.reload({ timeout: 30000 });
    await waitSel("continue-card");
    const t = await textOf("continue-card");
    if (/받을게요|괜찮아요/.test(t) || !/언제든 끌 수 있어요/.test(t)) throw new Error("다시 물음: " + t);
    return "agree 유지";
  });
  await step(`${S.name}: [맞춤 한약 이어서 받기] → 웹 예약 화면 (/book)`, async () => {
    await p.click('[data-testid="continue-card"] a', { label: "맞춤 한약 이어서 받기" });
    await waitH1("상담 예약");
    const path = await ev(() => location.pathname);
    if (path !== "/book") throw new Error(path);
    await p.screenshot({ path: `${SHOTS}/continue-${S.key}-2-book.png`, fullPage: true });
    return path;
  });
  await step(`${S.name}: 날짜 3일 넘기기 → '다 드신 지 1일째' · '복약이 끝났어요' 홈`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await waitSel("course-home");
    await advance(3);
    await waitRing("다 드신 뒤 1일");
    const t = await textOf("continue-card");
    if (!/다 드신 지 1일째/.test(t)) throw new Error(t);
    const home = await textOf("course-home");
    if (!/복약이 끝났어요/.test(home) || !/오늘 먹을 약은 없어요/.test(home)) throw new Error("끝난 홈 글 없음");
    if (await ev(() => !!document.querySelector(".course-dose-list"))) throw new Error("끝났는데 복약 시간표가 보임");
    await p.screenshot({ path: `${SHOTS}/continue-${S.key}-3-after.png`, fullPage: true });
    return await checkDesign("복약 끝난 홈");
  });
  await step(`${S.name}: 다 드신 뒤 15일째(14일 더 넘김) → 카드 사라짐`, async () => {
    await advance(14);
    await waitRing("다 드신 뒤 15일");
    await gone("continue-card");
  });
  await step(`${S.name}: 시연 페이지 조제 보류 → 카드 · 진료 뒤 재방문 → 다른 카드 · 보류 풀기 → 사라짐`, async () => {
    await demoClick("demo-hold-on", "조제 보류");
    await waitSel("hold-card");
    const a = await textOf("hold-card");
    if (!/약을 만들기 전에 확인이 필요해요/.test(a) || !/3건/.test(a)) throw new Error(a);
    await p.screenshot({ path: `${SHOTS}/continue-${S.key}-4-hold.png`, fullPage: true });
    const d1 = await checkDesign("조제 보류 카드");
    await demoClick("demo-hold-defer", "진료 뒤 재방문");
    for (let i = 0; i < 40 && !/진료 뒤에 다시 오세요/.test(await textOf("hold-card")); i++) await p.waitForTimeout(150);
    const b = await textOf("hold-card");
    if (!/진료 뒤에 다시 오세요/.test(b) || /3건/.test(b)) throw new Error(b);
    await demoClick("demo-hold-clear", "보류 풀기");
    await gone("hold-card");
    return d1;
  });
  await step(`${S.name}: 예약 없는 홈에서 조제 보류 카드가 '상담 예약하기' 칸 위 · 카드 안 예약 링크 없음`, async () => {
    await reset();
    await onboard();
    // onboard()는 날짜 · 시간까지 간다 — [그만두기]로 예약 없는 홈에 돌아온다
    await p.click('main a[href="/"].ui-btn--quiet', { label: "그만두기" });
    await p.waitForFunction(() => document.querySelector("main h1")?.textContent === "아직 예약이 없어요", null, { timeout: 15000 });
    await demoClick("demo-hold-on", "조제 보류");
    await waitSel("hold-card");
    // 바로 아래 '상담 예약하기' 칸이 있어 카드에 [다음 방문 예약하기]를 두지 않는다 (#124)
    const r = await ev(() => ({ path: location.pathname, above: document.querySelector('[data-testid="hold-card"]').getBoundingClientRect().top <= document.querySelector('[data-testid="book-slot"]').getBoundingClientRect().top, link: !!document.querySelector('[data-testid="hold-card"] a') }));
    if (r.path !== "/") throw new Error(r.path);
    if (!r.above) throw new Error("보류 카드가 칸 아래");
    if (r.link) throw new Error("보류 카드에 예약 링크가 있어요");
    await p.screenshot({ path: `${SHOTS}/continue-${S.key}-4b-hold-book.png`, fullPage: true });
    return (await checkDesign("방문 전 홈 보류 카드")) + " · " + r.path;
  });
  await step(`${S.name}: 아이 계정 → '자녀 서연 님의 기록이에요' 띠`, async () => {
    await reset();
    await pickup({ ago: 3, child: "서연" });
    const note = await ev(() => document.querySelector('[data-testid="course-home"] [role="note"]')?.textContent.trim() || "");
    if (note !== "자녀 서연 님의 기록이에요") throw new Error("'" + note + "'");
    await p.screenshot({ path: `${SHOTS}/continue-${S.key}-5-kid.png`, fullPage: true });
    return note + " · " + (await checkDesign("자녀 띠 홈"));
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
