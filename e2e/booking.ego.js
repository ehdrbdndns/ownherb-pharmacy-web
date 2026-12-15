// ego-browser e2e: 1단계 예약 여정 (티켓 #107). 휴대폰 390×844 · PC 1440×900에서 시연 페이지로 끝까지 돌린다.
//   (#120) 처음 연 사람: 앱 시작 → 앱 연결(틀린 번호 안내 → 정해 둔 번호) → 앱 동의 → 1단계 소개 → [맞춤 한약 상담 예약]
//   휴대폰: 마감 · 지난 칸은 못 누름 → 내일 빈 시간 → 예약 확인(연결 건너뜀) → 예약 신청 → '예약 확인 중'(탭 · 상담 전 체크 없음)
//          → 시연 페이지 '시간 제안' → 알림 카드 · 제안 카드 → [다른 시간 고르기] → 바꾸기 → 다시 승인 대기 → '시간 제안' → [제안 시간으로 확정] → '상담까지 n일'
//   PC:   같은 신청 → 확인 중 홈 두 칸 → 시연 페이지 '거절' → '예약이 어려워요' + 소개 두 칸 → [다른 시간 고르기](연결 건너뜀) → 신청 → '예약 확정' → 확정
//   화면마다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음 (아래 탭 사이는 skeleton에서)
// 실행: e2e/run-e2e.sh booking   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";
const CODE = "123456"; // src/mock/booking.ts DEMO_CODE

const task = await taskSpace(`pharmacy-web e2e booking ${Date.now()}`);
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
const cardTitle = () => ev(() => document.querySelector('[data-testid="booking-card"] h2')?.textContent || "");
const waitCard = (t) => p.waitForFunction((t) => document.querySelector('[data-testid="booking-card"] h2')?.textContent === t, t, { timeout: 15000 });
const noticeTitles = () => ev(() => [...document.querySelectorAll('[aria-label="알림"] h3')].map((h) => h.textContent.replace(/\s+/g, " ").trim()));
/** 시연 페이지(d)에서 단추 하나를 누르고 결과 한 줄을 돌려준다 */
const demo = async (testid) => {
  await d.click(tid(testid), { label: "시연 페이지 동작" });
  const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
  return r;
};
/** 날짜 칩 n번째(0 = 오늘)를 누르고, 그날 빈 시간 가운데 skip번째를 누른 뒤 [다음] */
const pickSlot = async (dayIndex, skip = 0) => {
  await p.waitForSelector(".book-days button", { state: "visible", timeout: 15000 });
  await p.click(`.book-days button >> nth=${dayIndex}`, { label: "날짜 고르기" });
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
  // 고정 띠(아래 탭 · 예약 [다음] 띠) 밑 · 바로 옆을 지나가는 본문 단추는 사이를 재지 않는다 — journey와 같은 잣대 (#122 신청 뒤 탭이 생기며 붙임)
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"], .book-bar')];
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

/** 처음부터: 앱 시작 → 앱 연결 → 앱 동의 → 소개 → 상담 예약 → 내일 시간 → 신청 → 홈 '예약 확인 중' */
async function requestFirst(S, shot) {
  await step(`${S.name}: 처음으로 → 탭 없는 앱 시작`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 });
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await p.waitForSelector(tid("start"), { state: "visible", timeout: 15000 });
    if (await ev(() => !!document.querySelector('[data-testid="main-nav"]'))) throw new Error("앱 시작에 탭이 보여요");
    if (shot) await p.screenshot({ path: `${SHOTS}/booking-${S.key}-0-start.png`, fullPage: true });
    return await checkDesign("앱 시작");
  });
  await step(`${S.name}: 앱 연결 — 틀린 인증번호 안내 → 정해 둔 번호로 통과 → 앱 동의`, async () => {
    await p.click("loc=role:link[name='이름 · 전화번호로 시작']", { label: "이름 · 전화번호로 시작" });
    await waitH1("앱 연결");
    await p.fill('input[autocomplete="name"]', "김지수");
    await p.fill('input[type="tel"]', "010-1234-5678");
    await p.click("loc=role:button[name='인증번호 받기']", { label: "인증번호 받기" });
    await p.waitForSelector('input[autocomplete="one-time-code"]', { state: "visible", timeout: 5000 });
    await p.fill('input[autocomplete="one-time-code"]', "000000");
    await p.click("loc=role:button[name='확인']", { label: "확인" });
    await p.waitForSelector("text=인증번호가 맞지 않아요", { state: "visible", timeout: 5000 });
    if (shot) await p.screenshot({ path: `${SHOTS}/booking-${S.key}-3-link-wrong.png`, fullPage: true });
    const design = await checkDesign("앱 연결");
    await p.fill('input[autocomplete="one-time-code"]', CODE);
    await p.click("loc=role:button[name='확인']", { label: "확인" });
    await h1Has("동의 설정을 해 주세요");
    const consent = await checkDesign("앱 동의");
    await p.click("loc=role:checkbox[name='전체 동의 (선택 포함)']", { label: "전체 동의" });
    await p.click("loc=role:button[name='동의하고 시작']", { label: "동의하고 시작" });
    await p.waitForSelector(tid("intro"), { state: "visible", timeout: 15000 });
    return `${design} · 동의 ${consent}`;
  });
  await step(`${S.name}: 1단계 소개 → [맞춤 한약 상담 예약]`, async () => {
    await p.waitForSelector('a[href="/book"]', { state: "visible", timeout: 15000 });
    if (shot) await p.screenshot({ path: `${SHOTS}/booking-${S.key}-1-home-empty.png`, fullPage: true });
    return await checkDesign("소개");
  });
  await step(`${S.name}: 마감 · 지난 칸은 누를 수 없다`, async () => {
    await p.click('a[href="/book"]', { label: "상담 예약하기" });
    await waitH1("상담 예약");
    // 오늘: 지금 + 20분 전 시간은 '지남' (10:10 전에 돌리면 지남 칸이 없을 수 있다)
    await p.click(".book-days button >> nth=0", { label: "오늘 고르기" });
    const today = await ev(() => {
      const kst = new Date(Date.now() + 9 * 3600e3), cur = kst.getUTCHours() * 60 + kst.getUTCMinutes();
      const bs = [...document.querySelectorAll(".book-slots button")];
      const past = bs.filter((b) => / 지남$/.test(b.getAttribute("aria-label")));
      const shouldPast = bs.filter((b) => { const [h, m] = b.getAttribute("aria-label").slice(0, 5).split(":").map(Number); return h * 60 + m < cur + 20; });
      return { past: past.length, expected: shouldPast.length, disabled: past.every((b) => b.disabled) };
    });
    if (today.past !== today.expected || !today.disabled) throw new Error("오늘 지남 " + JSON.stringify(today));
    await p.click(".book-days button >> nth=1", { label: "내일 고르기" });
    const r = await ev(() => {
      const bs = [...document.querySelectorAll(".book-slots button")];
      const locked = bs.filter((b) => /마감|지남/.test(b.getAttribute("aria-label")));
      return { total: bs.length, locked: locked.length, allDisabled: locked.every((b) => b.disabled), freeEnabled: bs.filter((b) => !locked.includes(b)).every((b) => !b.disabled) };
    });
    if (!r.locked || !r.allDisabled || !r.freeEnabled) throw new Error(JSON.stringify(r));
    const design = await checkDesign("시간 고르기");
    if (shot) await p.screenshot({ path: `${SHOTS}/booking-${S.key}-2-pick.png`, fullPage: true });
    return `오늘 지남 ${today.past}칸 · 내일 ${r.total}칸 중 ${r.locked}칸 마감 · ${design}`;
  });
  let picked;
  await step(`${S.name}: 연결한 사람은 앱 연결 없이 예약 확인`, async () => {
    picked = await pickSlot(1);
    await waitH1("예약 확인");
    return picked;
  });
  await step(`${S.name}: 예약 신청 → 홈 '예약 확인 중' · 한약사 승인 대기 · 탭 다섯 · 상담 전 체크는 잠김(링크 없음)`, async () => {
    if (shot) await p.screenshot({ path: `${SHOTS}/booking-${S.key}-4-confirm.png`, fullPage: true });
    const design = await checkDesign("예약 확인");
    await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
    await waitCard("한약사 승인 대기");
    await waitH1("예약 확인 중");
    // 신청 뒤부터 탭 다섯 (#122) — 체크로 가는 링크는 어디에도 없고 '상담 전 체크' 탭은 잠긴 단추
    await p.waitForSelector('[data-testid="main-nav"] button[aria-disabled="true"]', { state: "visible", timeout: 15000 });
    const r = await ev(() => ({ tabs: document.querySelectorAll('[data-testid="main-nav"] li').length, check: !!document.querySelector('a[href^="/check"]') }));
    if (r.tabs !== 5 || r.check) throw new Error("승인 전인데 " + JSON.stringify(r));
    if (shot) await p.screenshot({ path: `${SHOTS}/booking-${S.key}-5-pending.png`, fullPage: true });
    return `${design} · 홈 ${await checkDesign("승인 대기 홈")}`;
  });
}

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

try {
  // ── 휴대폰: 시간 제안 → 다른 시간 고르기 → 시간 제안 → 받기 ──
  {
    const S = SIZES[0];
    await device(S.w, S.h, S.mobile);
    await requestFirst(S, true);
    await step(`${S.name}: 시연 페이지 '시간 제안' → 알림 카드 · 제안 카드`, async () => {
      const r = await demo("demo-propose");
      await waitCard("한약사가 다른 시간을 제안했어요");
      const n = await noticeTitles();
      if (!n.some((t) => t.includes("한약사가 다른 시간을 제안했어요"))) throw new Error(n.join(" / "));
      await p.screenshot({ path: `${SHOTS}/booking-${S.key}-6-proposed.png`, fullPage: true });
      return `${r} · ${await checkDesign("제안 홈")}`;
    });
    await step(`${S.name}: [다른 시간 고르기] → 바꾸기 → 다시 승인 대기`, async () => {
      await p.click("loc=role:link[name='다른 시간 고르기']", { label: "다른 시간 고르기" });
      await waitH1("예약 시간 바꾸기");
      const t = await pickSlot(2, 1);
      await waitH1("바꿀 시간 확인");
      await p.click("loc=role:button[name='이 시간으로 바꾸기']", { label: "이 시간으로 바꾸기" });
      await waitCard("한약사 승인 대기");
      return t;
    });
    await step(`${S.name}: 다시 '시간 제안' → [제안 시간으로 확정] → 확정`, async () => {
      await demo("demo-propose");
      await waitCard("한약사가 다른 시간을 제안했어요");
      await p.click('[data-testid="booking-card"] .ui-btn--primary', { label: "제안 시간 받기" });
      await waitCard("예약이 확정됐어요");
      await h1Has("상담까지");
      if (!(await ev(() => !!document.querySelector('a[href^="/check"]')))) throw new Error("확정 뒤 상담 전 체크가 없어요");
      await p.screenshot({ path: `${SHOTS}/booking-${S.key}-7-confirmed.png`, fullPage: true });
      return `${await cardTitle()} · ${await ev(() => document.querySelector("main h1").textContent)} · ${await checkDesign("확정 홈")}`;
    });
  }

  // ── PC: 거절 → 다시 예약(연결 건너뜀) → 예약 확정 ──
  {
    const S = SIZES[1];
    await device(S.w, S.h, S.mobile);
    await requestFirst(S, true);
    await step(`${S.name}: 확인 중 홈 두 칸 (예약 왼쪽 · 알림 오른쪽)`, async () => {
      const r = await ev(() => { const a = document.querySelector(".home-main").getBoundingClientRect(), b = document.querySelector(".home-notices").getBoundingClientRect(); return { mainX: a.x, noticeX: b.x, sameRow: Math.abs(a.y - b.y) < 2 }; });
      if (!(r.mainX < r.noticeX && r.sameRow)) throw new Error(JSON.stringify(r));
      return JSON.stringify(r);
    });
    await step(`${S.name}: 시연 페이지 '거절' → '예약이 어려워요' + 소개 두 칸으로 돌아감`, async () => {
      await demo("demo-decline");
      await p.waitForSelector(tid("stage-ended"), { state: "visible", timeout: 15000 });
      const t = await ev(() => document.querySelector('[data-testid="stage-ended"]').textContent);
      if (!/한약사가 받지 못했어요/.test(t)) throw new Error(t);
      const title = await ev(() => document.querySelector(".stage-ended")?.textContent || "");
      if (!title.includes("예약이 어려워요")) throw new Error(title);
      const cols = await ev(() => { const [a, b] = [...document.querySelectorAll(".intro-col")].map((c) => c.getBoundingClientRect()); return { leftX: a.x, rightX: b.x, sameRow: Math.abs(a.y - b.y) < 2 }; });
      if (!(cols.leftX < cols.rightX && cols.sameRow)) throw new Error("소개 두 칸 아님 " + JSON.stringify(cols));
      await p.screenshot({ path: `${SHOTS}/booking-${S.key}-6-declined.png`, fullPage: true });
      return `${t} · ${await checkDesign("거절 홈")}`;
    });
    await step(`${S.name}: [다른 시간 고르기] → 연결 없이 확인 → 신청 → 시연 페이지 '예약 확정'`, async () => {
      await p.click("loc=role:link[name='다른 시간 고르기']", { label: "다른 시간 고르기" });
      await waitH1("상담 예약");
      await pickSlot(3);
      await waitH1("예약 확인");
      await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
      await waitCard("한약사 승인 대기");
      await demo("demo-approve");
      await waitCard("예약이 확정됐어요");
      await h1Has("상담까지");
      const n = await noticeTitles();
      if (!n.some((t) => t.includes("예약이 확정됐어요"))) throw new Error(n.join(" / "));
      await p.screenshot({ path: `${SHOTS}/booking-${S.key}-7-confirmed.png`, fullPage: true });
      return n.join(" / ");
    });
    await step(`${S.name}: 새로 고침 뒤에도 확정이 남는다`, async () => {
      await p.reload({ timeout: 30000 });
      await waitCard("예약이 확정됐어요");
      return await cardTitle();
    });
  }
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
