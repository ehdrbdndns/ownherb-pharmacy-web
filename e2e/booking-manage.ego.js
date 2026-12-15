// ego-browser e2e: 예약 대상 · 바꾸기 · 취소 · 내 정보 · 방문 전 확인 · 글자 크게 보기 (티켓 #108). 휴대폰 390×844 · PC 1440×900.
//   처음으로 → 앱 시작 · 연결 · 동의 → 바로 날짜 · 시간(#123) → 아이 예약(대상 고르기 · 아이 이름) → 홈 [바꾸기 · 취소] = 내 정보 카드
//   → 내 정보 [상담 예약하기] → 다른 분 예약(이름 · 휴대폰) → 내 정보 카드 둘(대상 표시)
//   → 같은 대상 또 예약 안내 → 시연 페이지 예약 확정 → [예약 바꾸기] → [예약 취소](이유 고르기) → 내 정보(주소 /me · 다음 예약 · 지난 예약)
//   → 글자 크게 보기 켜기 · 새로 고침 뒤에도 남음 · 화면 재기 → 끄기 → 시연 페이지 '방문 3시간 전으로' → 방문 전 확인 카드 → [그대로 갈게요]
//   화면마다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh booking-manage   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";
const CODE = "123456"; // src/mock/booking.ts DEMO_CODE

const task = await taskSpace(`pharmacy-web e2e booking-manage ${Date.now()}`);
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
/** 시연 페이지(d)에서 단추 하나를 누르고 결과 한 줄을 돌려준다 */
const demo = async (testid) => {
  await d.click(tid(testid), { label: "시연 페이지 동작" });
  const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
  return r;
};
/** 달력에서 '오늘 + offset일' 칸을 누른다 (오늘 칸의 data-date 기준, 그 날이 다음 달이면 먼저 '다음 달') — 예약 날짜 범위는 오늘부터 7일 */
const pickDay = async (offset, label = "날짜 고르기") => {
  const date = await ev((o) => { const t = document.querySelector(".book-days [data-today]")?.dataset.date; return t ? new Date(Date.parse(t + "T00:00:00Z") + o * 86400e3).toISOString().slice(0, 10) : null; }, offset);
  if (!date) throw new Error("달력에 오늘 칸이 없어요");
  const sel = `.book-days [data-date="${date}"]`;
  if (!(await ev((s) => !!document.querySelector(s), sel))) await p.click("loc=role:button[name='다음 달']", { label: "다음 달" });
  await p.click(sel, { label });
};
/** 달력에서 오늘 + n일(0 = 오늘)을 누르고, 그날 빈 시간 가운데 skip번째를 누른 뒤 [다음] */
const pickSlot = async (dayIndex, skip = 0) => {
  await p.waitForSelector(".book-days button", { state: "visible", timeout: 15000 });
  await pickDay(dayIndex);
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
  // 고정 띠(아래 탭) 밑 · 바로 옆을 지나가는 본문 단추는 사이를 재지 않는다 — check · journey와 같은 잣대 (#122 신청 뒤 탭이 생기며 붙임)
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"]')];
  const reachable = (el) => {
    if (overlays.some((o) => o.contains(el))) return true;
    const r = el.getBoundingClientRect();
    return !overlays.some((o) => { const q = o.getBoundingClientRect(), m = 8; return r.left < q.right + m && r.right > q.left - m && r.top < q.bottom + m && r.bottom > q.top - m; });
  };
  const tapEls = all.filter((e) => e.matches("button, a[href], input, select, textarea") && reachable(e));
  const taps = tapEls.map((e) => e.getBoundingClientRect());
  let minGap = 999, gapWorst = "";
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) {
    const a = taps[i], b = taps[j];
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (dx < 0 && dy < 0) continue;
    if (!!tapEls[i].closest("nav") !== !!tapEls[j].closest("nav")) continue; // 고정 아래 탭 밑으로 지나가는 내용은 재지 않는다 (탭 사이 간격은 잰다)
    const gap = dx < 0 ? dy : dy < 0 ? dx : Math.max(dx, dy);
    if (gap < 40 && gap < minGap) { minGap = gap; gapWorst = (tapEls[i].textContent.trim().slice(0, 10) || tapEls[i].tagName) + " | " + (tapEls[j].textContent.trim().slice(0, 10) || tapEls[j].tagName); }
  }
  return { minFont, minInputFont: minInputFont === 99 ? null : minInputFont, minTap: Math.round(minTap), tapWorst, minGap: Math.round(minGap), gapWorst, minContrast: +minContrast.toFixed(2), worst, overflowX: document.documentElement.scrollWidth > innerWidth };
});
const checkDesign = async (label) => {
  await p.waitForTimeout(300); // 색 바뀜(--motion-duration 150ms)이 끝난 뒤 잰다
  const m = await measure();
  const bad = [];
  if (m.minFont < 14) bad.push(`글자 ${m.minFont}`);
  if (m.minInputFont !== null && m.minInputFont < 16) bad.push(`입력 글자 ${m.minInputFont}`);
  if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
  if (m.minGap < 8) bad.push(`누르는 곳 사이 ${m.minGap} (${m.gapWorst})`);
  if (m.minContrast < 4.5) bad.push(`대비 ${m.minContrast} ${m.worst}`);
  if (m.overflowX) bad.push("가로 넘침");
  if (bad.length) throw new Error(`${label}: ${bad.join(" · ")}`);
  return `글자 ${m.minFont} · 누르는 곳 ${m.minTap} · 사이 ${m.minGap} · 대비 ${m.minContrast}`;
};


const cards = () => ev(() => [...document.querySelectorAll('[data-testid="booking-card"]')].map((c) => c.textContent.replace(/\s+/g, " ").trim()));
const waitCards = (n) => p.waitForFunction((n) => document.querySelectorAll('[data-testid="booking-card"]').length === n, n, { timeout: 15000 });
const textSize = () => ev(() => document.documentElement.getAttribute("data-text-size") || "normal");
/** 카드 글자(cardText)가 든 예약 카드 안에서 글자가 text인 단추 · 링크를 눌러 표를 달아 둔 뒤 누른다 */
const clickIn = async (cardText, selector, text, label) => {
  const ok = await ev((a) => {
    document.querySelectorAll("[data-e2e-target]").forEach((e) => e.removeAttribute("data-e2e-target"));
    const card = [...document.querySelectorAll('[data-testid="booking-card"]')].find((c) => c.textContent.includes(a.cardText));
    const el = card && [...card.querySelectorAll(a.selector)].find((e) => e.textContent.trim() === a.text);
    if (el) el.setAttribute("data-e2e-target", "1");
    return !!el;
  }, { cardText, selector, text });
  if (!ok) throw new Error(`${label}: ${cardText} 카드에서 '${text}'를 못 찾음`);
  await p.click("[data-e2e-target]", { label });
};
// 예약 신청 뒤부터 탭 넷 (#123) — 예약 카드(바꾸기 · 취소)는 내 정보에 있다. 홈의 [바꾸기 · 취소]가 그리로 간다
const goMe = async () => { await p.goto(APP + "/me", { timeout: 30000 }); await waitH1("내 정보"); };
/** 홈(2단계)의 [바꾸기 · 취소] → 내 정보 */
const homeToMe = async () => {
  await p.waitForSelector('[data-testid="stage-home"] a[href="/me"]', { state: "visible", timeout: 15000 });
  await p.click('[data-testid="stage-home"] a[href="/me"]', { label: "바꾸기 · 취소" });
  await waitH1("내 정보");
};
const goHome = async () => { await p.click('[data-testid="main-nav"] a[href="/"]', { label: "홈 탭" }); await p.waitForSelector('[data-testid="stage-pending"], [data-testid="stage-approved"]', { state: "visible", timeout: 15000 }); };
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

const toggleLarge = () => p.click("loc=role:checkbox[name='글자 크게 보기']", { label: "글자 크게 보기" }); // 내 정보에 앱 동의 칸도 있다 (#120: 동의는 연결 때 받음)

async function journey(S) {
  const shot = (n) => p.screenshot({ path: `${SHOTS}/booking-manage-${S.key}-${n}.png`, fullPage: true });
  await device(S.w, S.h, S.mobile);

  await step(`${S.name}: 처음으로 → 앱 시작 · 연결 · 동의 → 바로 날짜 · 시간 → 내일 시간 → 예약 확인`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 });
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await onboard();
    await pickSlot(1);
    await waitH1("예약 확인");
  });

  await step(`${S.name}: 대상 고르기 — 휴대폰 없는 아이 (이름 칸이 나타남) → 신청`, async () => {
    const who = await ev(() => [...document.querySelectorAll(".book-who-chips button")].map((b) => b.textContent.replace("✓", "").trim() + ":" + b.getAttribute("aria-pressed")));
    if (who.join() !== "본인:true,휴대폰 없는 아이:false,다른 분이 방문:false") throw new Error(who.join());
    await p.click("loc=role:button[name='휴대폰 없는 아이']", { label: "휴대폰 없는 아이" });
    await p.fill('input[placeholder="예: 김하준"]', "김하준");
    await shot("1-kid");
    const design = await checkDesign("대상 · 아이");
    await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
    await homeToMe();
    await waitCards(1);
    const c = await cards();
    if (!c[0].includes("김하준 (아이)") || !c[0].includes("한약사 승인 대기")) throw new Error(c[0]);
    return design;
  });

  await step(`${S.name}: 내 정보 [상담 예약하기] → 다른 분이 방문 (이름 · 휴대폰) → 내 정보 카드 둘`, async () => {
    await p.click("loc=role:link[name='상담 예약하기']", { label: "상담 예약하기" });
    await waitH1("상담 예약");
    await pickSlot(1, 1);
    await waitH1("예약 확인");
    await p.click("loc=role:button[name='다른 분이 방문']", { label: "다른 분이 방문" });
    await p.fill('input[placeholder="예: 이민수"]', "이민수");
    await p.fill('input[placeholder="010-0000-0000"]', "010-9999-8888");
    const booker = await ev(() => [...document.querySelectorAll(".book-dl dd")].map((d) => d.textContent).join("|"));
    if (!booker.includes("이민수 · 010-9999-8888")) throw new Error("예약자 미리보기 " + booker);
    await shot("2-other");
    const design = await checkDesign("대상 · 다른 분");
    await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
    await p.waitForSelector('[data-testid="stage-home"]', { state: "visible", timeout: 15000 });
    await homeToMe();
    await waitCards(2);
    const c = await cards();
    if (!c.some((t) => t.includes("김하준 (아이)")) || !c.some((t) => t.includes("이민수 (다른 분)"))) throw new Error(c.join(" // "));
    await shot("3-two-cards");
    return `${design} · 내 정보 ${await checkDesign("카드 둘 내 정보")}`;
  });

  await step(`${S.name}: 같은 대상은 하나만 — 아이를 또 예약하면 안내`, async () => {
    await p.click("loc=role:link[name='상담 예약하기']", { label: "상담 예약하기" });
    await waitH1("상담 예약");
    await pickSlot(2);
    await waitH1("예약 확인");
    await p.click("loc=role:button[name='휴대폰 없는 아이']", { label: "휴대폰 없는 아이" });
    await p.fill('input[placeholder="예: 김하준"]', "김하준");
    await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
    await p.waitForSelector("text=이미 진행 중인 예약이 있어요", { state: "visible", timeout: 5000 });
    const design = await checkDesign("진행 중 예약 안내");
    await goMe();
    await waitCards(2);
    return design;
  });

  await step(`${S.name}: 시연 페이지 '예약 확정' → [예약 바꾸기]로 시간 옮기면 내 정보에 바로 반영`, async () => {
    await demo("demo-approve"); // 가장 나중에 신청한 승인 대기 = 이민수
    await p.waitForFunction(() => [...document.querySelectorAll('[data-testid="booking-card"]')].some((c) => c.textContent.includes("이민수") && c.querySelector("h2")?.textContent === "예약이 확정됐어요"), null, { timeout: 15000 });
    await clickIn("김하준", "a", "예약 바꾸기", "예약 바꾸기");
    await waitH1("예약 시간 바꾸기");
    const t = await pickSlot(3);
    await waitH1("바꿀 시간 확인");
    const shownBooker = await ev(() => [...document.querySelectorAll(".book-dl dd")].map((d) => d.textContent).join("|"));
    if (!shownBooker.includes("김하준")) throw new Error("바꾸기 화면 예약자 " + shownBooker);
    await p.click("loc=role:button[name='이 시간으로 바꾸기']", { label: "이 시간으로 바꾸기" });
    await p.waitForSelector('[data-testid="stage-home"]', { state: "visible", timeout: 15000 });
    await homeToMe();
    await waitCards(2);
    const c = await cards();
    const kid = c.find((x) => x.includes("김하준"));
    if (!kid.includes("한약사 승인 대기")) throw new Error(kid);
    return `${t} → ${kid.slice(0, 40)}`;
  });

  await step(`${S.name}: [예약 취소] → 이유 고르기 → 취소 → 다음 예약에서 사라짐`, async () => {
    await clickIn("이민수", "button", "예약 취소", "예약 취소");
    await p.waitForSelector("fieldset.booking-cancel", { state: "visible", timeout: 5000 });
    await p.click("loc=role:button[name='일정이 생겼어요']", { label: "취소 이유" });
    await shot("4-cancel");
    const design = await checkDesign("취소 이유");
    // 내 정보 카드 아래쪽 단추는 아래 탭 밑에 걸릴 수 있어 가운데로 굴린 뒤 누른다 (사람도 굴려서 누름)
    await ev(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "예약 취소하기")?.scrollIntoView({ block: "center" }));
    await p.click("loc=role:button[name='예약 취소하기']", { label: "예약 취소하기" });
    await waitCards(1);
    const c = await cards();
    if (c.some((x) => x.includes("이민수"))) throw new Error(c.join(" // "));
    return design;
  });

  await step(`${S.name}: 내 정보 — 다음 예약 · 지난 예약 · 연결`, async () => {
    await goMe();
    await p.waitForSelector('[data-testid="past-booking"]', { state: "visible", timeout: 15000 });
    const r = await ev(() => ({
      next: document.querySelectorAll('[data-testid="booking-card"]').length,
      past: [...document.querySelectorAll('[data-testid="past-booking"]')].map((l) => l.textContent.replace(/\s+/g, " ").trim()),
      text: document.body.textContent,
    }));
    if (r.next !== 1) throw new Error("다음 예약 카드 " + r.next);
    if (r.past.length !== 1 || !r.past[0].includes("이민수 (다른 분)") || !r.past[0].includes("취소")) throw new Error(r.past.join(" // "));
    if (!r.text.includes("김지수 · 010-1234-5678")) throw new Error("연결 정보 없음");
    if (/네이버|카카오/.test(r.text)) throw new Error("네이버 · 카카오 글");
    await shot("5-me");
    return await checkDesign("내 정보");
  });

  await step(`${S.name}: 글자 크게 보기 켜기 → 새로 고침 뒤에도 남음 → 화면 재기 → 끄기`, async () => {
    await toggleLarge();
    if ((await textSize()) !== "large") throw new Error("켜도 large 아님");
    await p.reload({ timeout: 30000 });
    await waitH1("내 정보");
    await p.waitForTimeout(300);
    if ((await textSize()) !== "large") throw new Error("새로 고침 뒤 large 아님");
    const checked = await ev(() => [...document.querySelectorAll('input[type="checkbox"]')].find((c) => c.labels?.[0]?.textContent.includes("글자 크게 보기"))?.checked);
    if (!checked) throw new Error("체크 칸이 꺼져 있음");
    const scale = await ev(() => getComputedStyle(document.documentElement).getPropertyValue("--font-scale").trim());
    await shot("6-me-large");
    const design = await checkDesign("내 정보 · 글자 크게");
    await goHome();
    const home = await checkDesign("홈 · 글자 크게");
    await goMe();
    await toggleLarge();
    if ((await textSize()) !== "normal") throw new Error("꺼도 normal 아님");
    return `배율 ${scale} · ${design} · 홈 ${home}`;
  });

  await step(`${S.name}: 방문 전 확인 카드 — 확정 → 시연 페이지 '방문 3시간 전으로' → 홈에 뜸 → [그대로 갈게요]`, async () => {
    await goHome();
    if (await ev(() => !!document.querySelector('[data-testid="visit-check"]'))) throw new Error("너무 일찍 떠 있음");
    await demo("demo-approve"); // 승인 대기 = 김하준 (바꾼 뒤)
    await p.waitForSelector('[data-testid="stage-approved"]', { state: "visible", timeout: 15000 });
    const r = await demo("demo-visit-soon");
    await p.waitForSelector('[data-testid="visit-check"]', { state: "visible", timeout: 15000 });
    await shot("7-visit-check");
    const design = await checkDesign("방문 전 확인");
    await p.click("loc=role:button[name='그대로 갈게요']", { label: "그대로 갈게요" });
    await p.waitForFunction(() => document.querySelector('[data-testid="visit-check"]')?.textContent.includes("확인했어요"), null, { timeout: 15000 });
    // 확정 예약이 4시간 안이면 바꾸기는 막힌다 (내 정보 카드)
    await homeToMe();
    await waitCard("예약이 확정됐어요");
    const locked = await ev(() => { const c = document.querySelector('[data-testid="booking-card"]'); return { link: !!c.querySelector("a.ui-btn--secondary"), note: c.textContent.includes("예약 4시간 전까지만 바꿀 수 있어요") }; });
    if (locked.link || !locked.note) throw new Error("4시간 안 바꾸기 막힘 " + JSON.stringify(locked));
    return `${r} · ${design}`;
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
