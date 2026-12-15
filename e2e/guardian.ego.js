// ego-browser e2e: 아이 체크 · 보호자 동의 (티켓 #112). 휴대폰 390×844 · PC 1440×900.
//   (#120) 앱 시작 → 연결 → 앱 동의 → 소개 → 예약. 휴대폰은 연결 때 전체 동의(체크 안 앱 동의는 건너뜀), PC는 '만 14세 미만이에요'로 건너뛰고 체크 안에서 보호자와
//   휴대폰: 아이 예약 → 시연 판 '예약 확정' → 체크 → '아이가 만 14세 미만인가요?' 예 → 보호자 동의(다음 막힘) → 보호자 없이 → 이름 · 번호 → 요청
//          → 기다림(1/3) · 답 저장 안 됨 → 다시 보내기 2번(3/3, 단추 꺼짐) → 홈에 갔다 다시 와도 요청 그대로 → 시연 판 '보호자 동의함' → 완료
//          → 그 자리에서 아이 생년월일 → (앱 동의는 연결 때 받음) '아이: 성별' · 저장된 답 대상 kid
//   PC:   본인 예약인데 생년월일이 만 10세 → 생년월일 아래 안내 → 보호자 동의 → '보호자가 함께 있어요' → 보호자로서 동의 → 앱 동의('만 14세 이상' 칸 없이 보호자 동의로 대신) → 성별 · 가운데 한 칸
//   화면마다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
//   링크 만료(10분)는 시연 판이 분 단위로 시계를 못 넘겨 단위 · 화면 시험(src/mock/guardian.test.ts · Guardian.test.tsx)이 맡는다.
// 실행: e2e/run-e2e.sh guardian   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";
const CODE = "123456"; // src/mock/booking.ts DEMO_CODE

const task = await taskSpace(`pharmacy-web e2e guardian ${Date.now()}`);
const p = (await task.pages())[0] ?? (await task.newPage());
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
const waitH1 = (t) =>
  p.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, t, { timeout: 15000 }).catch(async () => {
    throw new Error(`'${t}' 화면이 안 나와요 · 지금: ${await h1()} · ${(await ev(() => document.querySelector(".check-hint, [role=alert]")?.textContent || ""))}`);
  });
const demo = async (testid) => {
  const open = await ev(() => document.querySelector('[data-testid="demo-toggle"]').getAttribute("aria-expanded") === "true");
  if (!open) await p.click(tid("demo-toggle"), { label: "시연 판 펼치기" });
  await p.click(tid(testid), { label: "시연 판 동작" });
  const r = await ev(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
  await p.click(tid("demo-toggle"), { label: "시연 판 접기" });
  return r;
};
/** main 안에서 글이 맞는 단추 · 링크를 찾아 누른다 (exact = 글 전체가 같음, 아니면 앞부분) */
let mark = 0;
const press = async (text, { exact = true, kind = "button" } = {}) => {
  const id = `e2e-${++mark}`;
  const ok = await ev(([text, exact, kind, id]) => {
    const els = [...document.querySelectorAll(`main ${kind === "link" ? "a" : "button"}`)];
    const el = els.find((e) => { const t = e.textContent.replace("✓", "").replace(/\s+/g, " ").trim(); return exact ? t === text : t.startsWith(text); });
    if (!el) return false;
    el.setAttribute("data-e2e", id);
    el.scrollIntoView({ block: "center" }); // 사람처럼: 아래 [다음] 띠에 반쯤 가린 단추는 올려서 누른다
    return true;
  }, [text, exact, kind, id]);
  if (!ok) throw new Error(`'${text}' 단추가 없어요 (화면: ${await h1()})`);
  await p.click(`[data-e2e="${id}"]`, { label: text });
};
const nextBtn = () => ev(() => { const b = document.querySelector(".check-foot .ui-btn--primary"); return { text: b?.textContent || "", disabled: !!b?.disabled, hint: document.querySelector(".check-hint")?.textContent || "" }; });
const next = async () => {
  const b = await nextBtn();
  if (b.disabled) throw new Error(`[${b.text}]가 막혀 있어요: ${b.hint} (화면: ${await h1()})`);
  await p.click(".check-foot .ui-btn--primary", { label: b.text });
};
const legend = () => ev(() => document.querySelector("main legend.check-q-legend")?.textContent || "");
const waitLegend = (t) => p.waitForFunction((t) => (document.querySelector("main legend.check-q-legend")?.textContent || "").startsWith(t), t, { timeout: 10000 });

// 디자인 기준 잣대 (booking.ego.js와 같음: 시연 판은 뺀다)
const measure = () => ev(() => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0)) return c.slice(0, 3); } return [255, 255, 255]; };
  const visible = (el) => { const st = getComputedStyle(el), r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden"; };
  const mine = (el) => !el.closest(".demo-panel") && !el.closest(".ui-visually-hidden");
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
    if (el.matches("button, a[href], input, select, textarea, summary")) {
      const r = el.getBoundingClientRect(), t = Math.min(r.height, r.width);
      if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.tagName; }
    }
  }
  // 고정 아래 탭 · [다음] 띠 뒤로 지나가는(또는 8px 안으로 닿은) 내용 단추는 스크롤 위치 탓이라 사이 재기에서 뺀다
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"], .check-foot')];
  const reachable = (el) => {
    if (overlays.some((o) => o.contains(el))) return true;
    const r = el.getBoundingClientRect();
    return !overlays.some((o) => { const q = o.getBoundingClientRect(), m = 8; return r.left < q.right + m && r.right > q.left - m && r.top < q.bottom + m && r.bottom > q.top - m; });
  };
  const taps = all.filter((e) => e.matches("button, a[href], input, select, textarea, summary") && !e.matches(".ui-check-input") && reachable(e)).map((e) => e.getBoundingClientRect());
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


const drafts = () => ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.drafts") || "{}")));
const waitText = (t) => p.waitForFunction((t) => document.querySelector("main")?.textContent.includes(t), t, { timeout: 15000 });
const mainText = () => ev(() => document.querySelector("main")?.textContent.replace(/\s+/g, " ") || "");

/** 2단계 앱 시작 → 앱 연결 → 앱 동의 → 1단계 소개 (#120). consent: all = 전체 동의 · required = 필수만 · minor = '만 14세 미만이에요'(동의는 체크에서) */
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
  if (consent === "minor") await p.click("loc=role:link[name*='만 14세 미만이에요']", { label: "만 14세 미만이에요" });
  else {
    if (consent === "all") await p.click("loc=role:checkbox[name='전체 동의 (선택 포함)']", { label: "전체 동의" });
    else for (const t of ["만 14세 이상입니다", "앱 이용 · 개인정보 수집", "건강 관련 민감정보"]) await p.click(`loc=role:checkbox[name*="${t}"]`, { label: t });
    await p.click("loc=role:button[name='동의하고 시작']", { label: "동의하고 시작" });
  }
  await p.waitForSelector('[data-testid="intro"]', { state: "visible", timeout: 15000 });
};

/** 처음으로 → 앱 시작 · 연결 · 동의(onb) → 소개 → 내일 첫 빈 시간 예약(대상) → 신청 → 시연 판 '예약 확정' → 홈 체크 카드 → 체크 시작 */
async function bookAndStart(S, kid, onb) {
  await step(`${S.name}: 처음으로 → ${kid ? "휴대폰 없는 아이(김하준)" : "본인"} 예약 → 시연 판 '예약 확정' → 체크 시작`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector(tid("demo-toggle"), { state: "visible", timeout: 15000 });
    await p.click(tid("demo-toggle"), { label: "시연 판 펼치기" });
    await p.click(tid("demo-reset"), { label: "처음으로" });
    await p.click(tid("demo-toggle"), { label: "시연 판 접기" });
    await onboard(onb, "김민지");
    await p.click('a[href="/book"]', { label: "맞춤 한약 상담 예약" });
    await waitH1("상담 예약");
    await p.click(".book-days button >> nth=1", { label: "내일" });
    await p.click(".book-slots button:not(:disabled) >> nth=0", { label: "빈 시간" });
    await p.click("loc=role:button[name='다음']", { label: "다음" });
    await waitH1("예약 확인");
    if (kid) {
      await p.click("loc=role:button[name='휴대폰 없는 아이']", { label: "휴대폰 없는 아이" });
      await p.fill('input[placeholder="예: 김하준"]', "김하준");
    }
    await p.click("loc=role:button[name='예약 신청']", { label: "예약 신청" });
    await p.waitForSelector(tid("booking-card"), { state: "visible", timeout: 15000 });
    await demo("demo-approve");
    await p.waitForFunction(() => document.querySelector('[data-testid="check-card"] h2')?.textContent === "상담 전 체크", null, { timeout: 15000 });
    await p.click(`${tid("check-card")} a`, { label: "체크 시작하기" });
    await p.waitForFunction(() => !!document.querySelector("main h1.check-title"), null, { timeout: 15000 });
    return await h1();
  });
}

// minorSelf: 본인이 만 14세 미만이면 '만 14세 이상입니다' 칸 없이 보호자 동의로 대신한다는 안내만 (src/rules/check/consent.ts AGE_BY_GUARDIAN_NOTE)
async function consentApp(kid, minorSelf = false) {
  await waitH1(`${kid ? "아이: " : ""}동의 설정을 해 주세요`);
  if (minorSelf) {
    await waitText("보호자 동의로 대신해요");
    const n = await ev(() => [...document.querySelectorAll("main input[type=checkbox]")].filter((c) => (c.closest("label")?.textContent || "").includes("만 14세 이상입니다")).length);
    if (n) throw new Error("본인 만 14세 미만인데 '만 14세 이상입니다' 칸이 보임");
  }
  const items = [...(minorSelf ? [] : ["만 14세 이상입니다"]), "앱 이용 · 개인정보 수집", "건강 관련 민감정보"];
  for (const t of items) await p.click(`loc=role:checkbox[name*="${t}"]`, { label: t });
  await next();
}

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

try {
  // ── 휴대폰: 아이 · 보호자 휴대폰으로 동의 요청 ──
  {
    const S = SIZES[0];
    await device(S.w, S.h, S.mobile);
    await bookAndStart(S, true, "all");
    await step(`${S.name}: '아이가 만 14세 미만인가요?' → 예 → 보호자 동의 (동의 전 다음 막힘)`, async () => {
      await waitH1("아이가 만 14세 미만인가요?");
      if (!(await nextBtn()).disabled) throw new Error("고르지 않고 다음이 열려 있어요");
      await press("예 · 만 14세 미만", { exact: false });
      const d = await checkDesign("만 14세 미만인가요");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-1-kid-age.png`, fullPage: true });
      await next();
      await waitH1("보호자 동의");
      const b = await nextBtn();
      if (!b.disabled || b.hint !== "보호자 동의를 받아야 다음으로 갈 수 있어요") throw new Error(JSON.stringify(b));
      const pressed = await ev(() => document.querySelector("main .check-choice[aria-pressed=true]")?.textContent || "");
      if (!pressed.includes("보호자가 함께 있어요")) throw new Error("아이 기본 방법: " + pressed);
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-2-here.png`, fullPage: true });
      return `${d} / 보호자 동의 ${await checkDesign("보호자 동의 · 함께")}`;
    });
    await step(`${S.name}: 보호자 없이 → 이름 · 번호 → 요청 → 기다림 1/3 · 답 저장 안 됨`, async () => {
      await press("보호자 없이 하고 있어요", { exact: false });
      await p.fill("loc=role:textbox[name='보호자 이름']", "김보호");
      await p.fill("loc=role:textbox[name='보호자 휴대폰 번호']", "01022223333");
      const d = await checkDesign("보호자 번호 넣기");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-3-form.png`, fullPage: true });
      await press("보호자 휴대폰으로 동의 요청 보내기");
      await waitText("보호자 동의를 기다리는 중이에요");
      const t = await mainText();
      if (!t.includes("김보호 님 · 010-2222-3333") || !/까지 · 1 \/ 3번째/.test(t)) throw new Error(t.slice(0, 200));
      if ((await nextBtn()).disabled !== true) throw new Error("기다림 중에 다음이 열려 있어요");
      const ds = await drafts();
      if (ds.some((a) => a.under14 != null)) throw new Error("동의 전에 아이 답 저장: " + JSON.stringify(ds));
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-4-wait.png`, fullPage: true });
      return `${d} / 기다림 ${await checkDesign("기다림")}`;
    });
    await step(`${S.name}: 다시 보내기 2번 → 3/3 · 단추 꺼짐 · 안내`, async () => {
      await press("다시 보내기");
      await waitText("2 / 3번째");
      await press("다시 보내기");
      await waitText("3 / 3번째");
      const off = await ev(() => [...document.querySelectorAll("main button")].find((b) => b.textContent.trim() === "다시 보내기")?.disabled);
      if (off !== true) throw new Error("4번째 단추가 켜져 있어요");
      await waitText("3번 보냈어요 · 그래도 답이 없으면 보호자와 함께 다시 해 주세요");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-5-limit.png`, fullPage: true });
      return await checkDesign("3번 보냄");
    });
    await step(`${S.name}: 기다리다 홈에 갔다 다시 와도 요청은 그대로`, async () => {
      // 6단계 전엔 탭이 없다 (#120): 머리 줄 'OWNHERB'로 홈 → 체크 카드로 다시 체크
      await p.click('[data-testid="onboarding-frame"] header a[href="/"]', { label: "오너브 처음 화면" });
      await p.waitForSelector(tid("stage-approved"), { state: "visible", timeout: 15000 });
      await p.click(`${tid("check-card")} a`, { label: "상담 전 체크" });
      await waitH1("아이가 만 14세 미만인가요?");
      await press("예 · 만 14세 미만", { exact: false });
      await next();
      await waitH1("보호자 동의");
      await waitText("보호자 동의를 기다리는 중이에요");
      if (!(await mainText()).includes("3 / 3번째")) throw new Error("횟수가 이어지지 않음");
      return "기다림 · 3 / 3번째 그대로";
    });
    await step(`${S.name}: 시연 판 '보호자 동의함' → 완료 → 그 자리에서 아이 생년월일 · 앱 동의 · 성별, 답은 아이 대상`, async () => {
      const r = await demo("demo-guardian-agree");
      await waitText("보호자 동의 완료").catch(async () => { throw new Error(`완료가 안 보여요 · 시연 판: ${r} · 화면: ${(await mainText()).slice(0, 160)}`); });
      const d = await checkDesign("보호자 동의 완료");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-6-done.png`, fullPage: true });
      await next();
      await waitH1("아이: 생년월일");
      await p.fill('main input[inputmode="numeric"]', "20150301");
      await waitText("만 11세");
      await next();
      await waitH1("아이: 성별"); // 앱 동의는 연결 때 받았으니 체크에서 다시 묻지 않는다 (#120)
      const ds = await drafts();
      if (!ds.some((a) => a.target === "kid" && a.birth === "20150301" && a.under14 === true)) throw new Error(JSON.stringify(ds));
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-7-sex.png`, fullPage: true });
      return `시연 판: ${r} · ${d}`;
    });
  }

  // ── PC: 본인 예약 · 만 10세 · 보호자가 함께 ──
  {
    const S = SIZES[1];
    await device(S.w, S.h, S.mobile);
    await bookAndStart(S, false, "minor");
    await step(`${S.name}: 본인이어도 생년월일이 만 14세 미만이면 안내 → 보호자 동의`, async () => {
      await waitH1("생년월일");
      const birth = await ev(() => { const d = new Date(Date.now() + 9 * 3600e3); return `${d.getUTCFullYear() - 10}0101`; });
      await p.fill('main input[inputmode="numeric"]', birth);
      await waitText("만 14세 미만이에요 · 다음 화면에서 보호자 동의를 받아요");
      const d = await checkDesign("생년월일 · 14세 미만");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-1-birth.png`, fullPage: true });
      await next();
      await waitH1("보호자 동의");
      if (!(await nextBtn()).disabled) throw new Error("동의 없이 다음이 열려 있어요");
      const r = await ev(() => {
        const c = document.querySelector("main .check").getBoundingClientRect(), m = document.querySelector("main").getBoundingClientRect();
        return { w: Math.round(c.width), center: Math.round(c.left + c.width / 2), mainCenter: Math.round(m.left + m.width / 2) };
      });
      if (r.w > 560 || Math.abs(r.center - r.mainCenter) > 2) throw new Error(JSON.stringify(r));
      return `${d} · 가운데 한 칸 ${r.w}px`;
    });
    await step(`${S.name}: '보호자가 함께 있어요' → 보호자로서 동의 → 앱 동의 → 성별`, async () => {
      await press("보호자가 함께 있어요", { exact: false });
      const d = await checkDesign("보호자 함께 PC");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-2-here.png`, fullPage: true });
      await press("보호자로서 동의해요");
      await waitText("보호자 동의 완료");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-3-done.png`, fullPage: true });
      await next();
      await consentApp(false, true);
      await waitH1("성별");
      const g = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.guardian") || "{}"))[0]);
      if (g?.how !== "here" || !g.agreedAt) throw new Error(JSON.stringify(g));
      return `${d} · 기록 ${g.how} ${g.agreedAt}`;
    });
  }
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
