// ego-browser e2e: 단계별 온보딩 흐름 + 1단계 소개 화면 (이슈 #120). 휴대폰 390×844 · PC 1440×900.
//   처음 연 사람: 앱 시작(탭 없음) → 앱 연결 → 앱 동의 → 1단계 소개(전화 tel: 링크 · 네이버 · 카카오 · 알림톡 글 없음 · PC 두 칸)
//   → 서랍 셋(열면 제목에 초점 · Esc · [닫기] · 바깥 누름으로 닫고 연 단추로 초점) → 상담 예약 → '예약 확인 중'(만료 시각 · 체크 카드 없음 · 탭 다섯, #122)
//   → 잠긴 '상담 전 체크' 탭 누름(체크 안 열림 · 까닭 글) · 주소 /check도 안 열림
//   → 하루 넘김 = 4시간 안에 확정 안 됨 → '예약이 확정되지 않았어요' + 소개 → [다른 시간 고르기] → 신청 → 시연 페이지 '거절' → '예약이 어려워요'
//   → [다른 시간 고르기] → 신청 → 시연 페이지 '예약 확정' → 'OOO님 · 상담까지 1일' · 체크 카드 → 하루 넘김 → '오늘 상담이 있어요'
//   → 하루 넘김 · 시연 페이지 '수령 완료' → 6단계 탭 → [다음 상담 예약] → 신청 → 탭 그대로 · '다음 상담 · 예약 확인 중' → 확정 → '다음 상담까지 n일'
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
  // 서랍(aria-modal)이 열려 있으면 그 안만 잰다 — 뒤 화면은 어둡게 덮여 누를 수도 초점이 갈 수도 없다
  const modal = document.querySelector('[aria-modal="true"]');
  const mine = (el) => !el.closest(".ui-visually-hidden") && (!modal || modal.contains(el));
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
/** 주 메뉴 탭 이름(순서)과 '상담 전 체크' 탭 상태: open(링크) · locked(aria-disabled 단추) · none */
const tabState = () => ev(() => {
  const nav = document.querySelector('[data-testid="main-nav"]');
  if (!nav) return { names: [], check: "none" };
  const names = [...nav.querySelectorAll("li .shell-tab-label")].map((e) => e.textContent.trim());
  const check = nav.querySelector('a[href="/check"]') ? "open" : nav.querySelector('button[aria-disabled="true"]') ? "locked" : "none";
  return { names, check };
});
const textOf = (sel) => ev((sel) => document.querySelector(sel)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
/** 시연 페이지 '날짜 넘기기'. 고객 탭은 storage 이벤트로 조금 뒤 바뀐다 — 홈 날짜가 있으면 바뀔 때까지, 없으면 잠깐 기다린다 */
const advance = async (n) => {
  const before = await p.evaluate(() => document.querySelector('[data-testid="today"]')?.textContent ?? null);
  await d.fill(tid("demo-days"), String(n));
  await d.click(tid("demo-advance"), { label: "날짜 넘기기" });
  if (before === null) await p.waitForTimeout(400);
  else await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 10000 });
};
const request = async (day) => {
  await waitH1("상담 예약");
  const t = await pickSlot(day);
  await waitH1("예약 확인");
  await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
  return t;
};

async function journey(S) {
  const shot = (n, full = true) => p.screenshot({ path: `${SHOTS}/onboarding-${S.key}-${n}.png`, fullPage: full });
  await device(S.w, S.h, S.mobile);

  await step(`${S.name}: 처음 연 사람 → 앱 시작 (탭 없음 · 의료 행위 아님 안내)`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 });
    await demo("demo-reset");
    await waitSel("start");
    if (await has(tid("main-nav"))) throw new Error("탭이 보여요");
    if (!(await has(tid("onboarding-frame")))) throw new Error("온보딩 틀이 아니에요");
    await shot("01-start");
    return `${await textOf("main h1")} · ${await checkDesign("앱 시작")}`;
  });
  await step(`${S.name}: 앱 연결 → 앱 동의 (전체 동의)`, async () => {
    await p.click("loc=role:link[name='이름 · 전화번호로 시작']", { label: "이름 · 전화번호로 시작" });
    await waitH1("앱 연결");
    await p.fill('input[autocomplete="name"]', "김지수");
    await p.fill('input[type="tel"]', "010-1234-5678");
    await p.click("loc=role:button[name='인증번호 받기']", { label: "인증번호 받기" });
    await p.waitForSelector('input[autocomplete="one-time-code"]', { state: "visible", timeout: 5000 });
    await p.fill('input[autocomplete="one-time-code"]', CODE);
    await shot("02-link");
    const d1 = await checkDesign("앱 연결");
    await p.click("loc=role:button[name='확인']", { label: "확인" });
    await h1Has("동의 설정을 해 주세요");
    await shot("03-consent");
    const d2 = await checkDesign("앱 동의");
    await p.click("loc=role:checkbox[name='전체 동의 (선택 포함)']", { label: "전체 동의" });
    await p.click("loc=role:button[name='동의하고 시작']", { label: "동의하고 시작" });
    await waitSel("intro");
    return `연결 ${d1} · 동의 ${d2}`;
  });
  await step(`${S.name}: 1단계 소개 — 전화 tel: · 네이버 · 카카오 · 알림톡 없음 · ${S.mobile ? "한 칸" : "두 칸"} · 탭 없음`, async () => {
    const r = await ev(() => {
      const main = document.querySelector("main");
      const tel = [...main.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute("href"));
      const cols = [...main.querySelectorAll(".intro-col")].map((c) => c.getBoundingClientRect());
      return { tel, banned: (main.textContent.match(/네이버|카카오|알림톡/g) || []), book: !!main.querySelector('a[href="/book"]'), rows: main.querySelectorAll(".intro-row").length, side: cols.length === 2 && Math.abs(cols[0].y - cols[1].y) < 2 && cols[0].x < cols[1].x };
    });
    if (!r.tel.includes("tel:0310000000")) throw new Error("전화 링크 " + r.tel.join(","));
    if (r.banned.length) throw new Error("빼야 할 글 " + r.banned.join(","));
    if (!r.book || r.rows !== 3) throw new Error(JSON.stringify(r));
    if (r.side === S.mobile) throw new Error(S.mobile ? "휴대폰인데 두 칸" : "PC인데 한 칸");
    if (await has(tid("main-nav"))) throw new Error("탭이 보여요");
    await shot("04-intro");
    return `서랍 ${r.rows}개 · ${r.tel[0]} · ${await checkDesign("소개")}`;
  });
  const closers = [["Esc", () => p.keyboard.press("Escape")], ["닫기", () => p.click("loc=role:button[name='닫기']", { label: "닫기" })], ["바깥", () => p.click(".drawer-scrim", { label: "바깥", position: { x: 10, y: 10 } })]];
  for (let i = 0; i < 3; i++) {
    await step(`${S.name}: 서랍 ${i + 1} — 열면 제목에 초점 → ${closers[i][0]}로 닫으면 연 단추로 초점`, async () => {
      await ev((i) => document.querySelectorAll("main .intro-row")[i].setAttribute("data-e2e-row", "1"), i);
      await p.click("[data-e2e-row]", { label: "서랍 열기" });
      await p.waitForSelector('[role="dialog"]', { state: "visible", timeout: 5000 });
      await p.waitForTimeout(200);
      const f = await ev(() => ({ focus: document.activeElement?.classList.contains("drawer-title"), title: document.querySelector(".drawer-title")?.textContent, modal: document.querySelector('[role="dialog"]').getAttribute("aria-modal") }));
      if (!f.focus || f.modal !== "true") throw new Error(JSON.stringify(f));
      await shot(`05-drawer-${i + 1}`, false);
      const dz = await checkDesign("서랍 " + f.title);
      await closers[i][1]();
      await p.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 5000 });
      const back = await ev(() => document.activeElement?.hasAttribute("data-e2e-row"));
      await ev(() => document.querySelector("[data-e2e-row]")?.removeAttribute("data-e2e-row"));
      if (!back) throw new Error("초점이 연 단추로 돌아오지 않음");
      return `${f.title} · ${dz}`;
    });
  }
  await step(`${S.name}: 상담 예약 → '예약 확인 중' · 만료 시각 · 체크 카드 없음 · 탭 다섯(체크 탭 잠김)`, async () => {
    await p.click('main a[href="/book"]', { label: "맞춤 한약 상담 예약" });
    const t = await request(2);
    await waitSel("stage-pending");
    await waitH1("예약 확인 중");
    const note = await textOf(tid("stage-pending"));
    if (!/확정되지 않으면 예약이 닫혀요 \(신청 뒤 4시간\)/.test(note) || !/상담 전 체크는 예약이 확정되면 열려요/.test(note)) throw new Error(note);
    if (await has('main a[href^="/check"]')) throw new Error("승인 전인데 체크 링크");
    // 신청 뒤부터 탭 다섯 (#122) — '상담 전 체크'는 보이되 잠김(링크 아님 · aria-disabled)
    const tabs = await tabState();
    if (tabs.names.join(",") !== "홈,상담 전 체크,상담,내 경과,내 정보") throw new Error("탭 " + tabs.names.join(","));
    if (tabs.check !== "locked" || await has(`${tid("main-nav")} a[href="/check"]`)) throw new Error("체크 탭이 잠기지 않음 " + tabs.check);
    const card = await textOf(tid("booking-card"));
    if (!card.includes("한약사 승인 대기") || !card.includes("예약 바꾸기") || !card.includes("예약 취소")) throw new Error(card.slice(0, 80));
    await shot("06-pending");
    return `${t} · ${await checkDesign("확인 중")}`;
  });
  await step(`${S.name}: 잠긴 '상담 전 체크' 탭을 누르면 체크가 열리지 않고 까닭을 글로 알린다 · 주소로 와도 안 열림`, async () => {
    // ego-browser click()은 aria-disabled 대상을 거절한다 — 사람이 누르듯 그 자리를 마우스로 누른다
    const at = await ev(() => { const r = document.querySelector('[data-testid="main-nav"] button[aria-disabled="true"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.click(at.x, at.y, { label: "잠긴 상담 전 체크 탭" });
    await p.waitForFunction(() => document.querySelector('[data-testid="tab-lock-told"]')?.textContent.includes("예약이 확정되면 열려요"), null, { timeout: 5000 });
    if (!(await has(tid("stage-pending"))) || (await ev(() => location.pathname)) !== "/") throw new Error("화면이 바뀜");
    const why = await ev(() => { const b = document.querySelector('[data-testid="main-nav"] button[aria-disabled="true"]'); return document.getElementById(b.getAttribute("aria-describedby"))?.textContent.trim(); });
    if (why !== "잠김 · 예약이 확정되면 열려요") throw new Error("까닭 " + why);
    const told = await textOf(tid("tab-lock-told"));
    await shot("06b-locked-pressed", false);
    const dz = await checkDesign("잠긴 탭 누른 뒤");
    await p.goto(APP + "/check", { timeout: 30000 });
    await p.waitForFunction(() => /예약이 확정되면 상담 전 체크를 할 수 있어요/.test(document.querySelector("main")?.textContent || ""), null, { timeout: 15000 });
    if ((await tabState()).check !== "locked") throw new Error("주소로 오니 탭이 열림");
    await p.click(`${tid("main-nav")} a[href="/"]`, { label: "홈 탭" });
    await waitSel("stage-pending");
    return `${told} · ${dz}`;
  });
  await step(`${S.name}: 하루 넘김 → 4시간 안에 확정 안 됨 → '예약이 확정되지 않았어요' + 소개`, async () => {
    await advance(1);
    await waitSel("stage-ended");
    const t = await textOf(tid("stage-ended"));
    if (!/4시간 안에 확정되지 않아 닫혔어요/.test(t)) throw new Error(t);
    if (!(await textOf(".stage-ended")).includes("예약이 확정되지 않았어요")) throw new Error("제목");
    if (!(await has(tid("intro")))) throw new Error("소개로 돌아가지 않음");
    await p.waitForSelector(tid("onboarding-frame"), { state: "visible", timeout: 15000 });
    if (await has(tid("main-nav"))) throw new Error("만료 뒤 탭이 남음");
    await shot("07-expired");
    return `${t} · ${await checkDesign("만료")}`;
  });
  await step(`${S.name}: [다른 시간 고르기] → 신청 → 시연 페이지 '거절' → '예약이 어려워요'`, async () => {
    await p.click("loc=role:link[name='다른 시간 고르기']", { label: "다른 시간 고르기" });
    await request(1);
    await waitSel("stage-pending");
    await demo("demo-decline");
    await waitSel("stage-ended");
    const t = await textOf(tid("stage-ended"));
    if (!/한약사가 받지 못했어요/.test(t)) throw new Error(t);
    await p.waitForSelector(tid("onboarding-frame"), { state: "visible", timeout: 15000 });
    if (await has(tid("main-nav"))) throw new Error("거절 뒤 탭이 남음");
    await shot("08-declined");
    return `${t} · ${await checkDesign("거절")}`;
  });
  await step(`${S.name}: [다른 시간 고르기] → 신청 → 시연 페이지 '예약 확정' → '김지수님 · 상담까지 1일' · 체크 카드 · 체크 탭 열림`, async () => {
    await p.click("loc=role:link[name='다른 시간 고르기']", { label: "다른 시간 고르기" });
    await request(1);
    await waitSel("stage-pending");
    await demo("demo-approve");
    await waitSel("stage-approved");
    await waitH1("상담까지 1일");
    const hero = await textOf(tid("stage-approved"));
    if (!hero.includes("김지수님")) throw new Error(hero);
    if (!(await has(tid("check-card")))) throw new Error("체크 카드 없음");
    // 승인 뒤 체크 탭이 열린다 (#122)
    await p.waitForSelector(`${tid("main-nav")} a[href="/check"]`, { state: "visible", timeout: 15000 });
    if ((await tabState()).names.length !== 5) throw new Error("탭 다섯이 아님");
    await shot("09-approved");
    return `${hero} · ${await checkDesign("확정")}`;
  });
  await step(`${S.name}: 하루 넘김 → '오늘 상담이 있어요'`, async () => {
    await advance(1);
    await waitH1("오늘 상담이 있어요");
    await shot("10-today");
    return await checkDesign("상담 날");
  });
  await step(`${S.name}: 하루 넘김 · 시연 페이지 '수령 완료' → 6단계 탭 넷 ('상담 전 체크' 빠짐)`, async () => {
    await advance(1);
    await demo("demo-pickup-done");
    await waitSel("course-home");
    await p.waitForFunction(() => document.querySelectorAll('[data-testid="main-nav"] li').length === 4, null, { timeout: 15000 });
    const tabs = await tabState();
    if (tabs.names.join(",") !== "홈,상담,내 경과,내 정보") throw new Error("수령 뒤 탭 " + tabs.names.join(","));
    if (await has(tid("onboarding-frame"))) throw new Error("온보딩 틀이 남음");
    await shot("11-course");
    return await checkDesign("복약 중 홈");
  });
  await step(`${S.name}: [다음 상담 예약] → 신청 → 탭 그대로 · 홈 위 '다음 상담 · 예약 확인 중' → 확정 → '다음 상담까지 n일'`, async () => {
    await p.click("loc=role:link[name='다음 상담 예약']", { label: "다음 상담 예약" });
    await request(3);
    await waitSel("course-home");
    await p.waitForFunction(() => document.querySelector('[data-testid="next-booking"] h2')?.textContent === "다음 상담 · 예약 확인 중", null, { timeout: 15000 });
    if (!(await has(tid("main-nav")))) throw new Error("탭이 사라짐");
    await shot("12-next-pending");
    const dz = await checkDesign("다음 상담 확인 중");
    await demo("demo-approve");
    await p.waitForFunction(() => /^다음 상담까지 \d+일$/.test(document.querySelector('[data-testid="next-booking"] h2')?.textContent || ""), null, { timeout: 15000 });
    await shot("13-next-approved");
    return `${await textOf(tid("next-booking") + " h2")} · ${dz}`;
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
