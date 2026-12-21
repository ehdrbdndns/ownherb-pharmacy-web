// ego-browser e2e: 아이 체크 · 보호자 동의 (티켓 #112). 휴대폰 390×844 · PC 1440×900.
//   (#120 · #123 · #126) 앱 시작 → 연결 → 앱 동의('만 14세 이상입니다' 필수 — 14세 미만 건너뛰기 없음) → 예약 없는 홈 → 시연 페이지 '네이버 예약 들어옴'. 휴대폰은 전체 동의, PC는 필수만. 앱 동의는 연결 때 한 번이라 체크 안에서 다시 묻지 않는다
//   휴대폰: 본인 예약 → 체크 → '누가 상담받으세요?'(#130) 휴대폰 없는 아이 → 아이 이름 → [아이 이름으로 시작하기](예약이 아이로) → 같은 화면 '아이가 만 14세 미만인가요?' 예
//          → 동의 화면 안 보호자 동의(다음 막힘, #135) → 보호자 없이 → 이름 · 번호(연결한 내 번호는 막힘, #130) → 요청
//          → 기다림(1/3) · 답 저장 안 됨 → 다시 보내기 2번(3/3, 단추 꺼짐) → 홈에 갔다 다시 와도 요청 그대로 → 시연 페이지 '보호자 동의함' → 완료
//          → 그 자리에서 아이 생년월일 → (앱 동의는 연결 때 받음) '아이: 아이의 기본정보' · 저장된 답 대상 kid
//   PC:   본인 예약 → 대상 본인 그대로 → 생년월일이 만 10세 → 생년월일 아래 안내 → 보호자 동의 → '보호자가 함께 있어요' → [필수] 보호자 동의 체크 → 기본정보(앱 동의는 연결 때 받음) · 가운데 한 칸
//   화면마다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
//   링크 만료(10분)는 시연 페이지가 분 단위로 시계를 못 넘겨 단위 · 화면 시험(src/mock/guardian.test.ts · Guardian.test.tsx)이 맡는다.
// 실행: e2e/run-e2e.sh guardian   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const task = await taskSpace(`pharmacy-web e2e guardian ${Date.now()}`);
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
const waitH1 = (t) =>
  p.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, t, { timeout: 15000 }).catch(async () => {
    throw new Error(`'${t}' 화면이 안 나와요 · 지금: ${await h1()} · ${(await ev(() => document.querySelector(".check-hint, [role=alert]")?.textContent || ""))}`);
  });
/** 시연 페이지(d)에서 단추 하나를 누르고 결과 한 줄을 돌려준다 */
const demo = async (testid) => {
  await d.click(tid(testid), { label: "시연 페이지 동작" });
  const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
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

// 디자인 기준 잣대 (booking.ego.js와 같음: 고객 화면만 잰다)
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
    if (el.matches("button, a[href], input, select, textarea, summary")) {
      const r = el.getBoundingClientRect(), t = Math.min(r.height, r.width);
      if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.tagName; }
    }
  }
  // 고정 아래 탭 · [다음] 띠 뒤로 지나가는(또는 8px 안으로 닿은) 내용 단추는 스크롤 위치 탓이라 사이 재기에서 뺀다
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"], .check-foot, .start-actions--sticky')];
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

/**
 * 2단계 (#127): 시연 페이지 '네이버 예약 들어옴'(이름 · 번호 · 내일 11:00) → [알림톡 링크 열기]의 주소(/r/예약코드)로 고객 탭을 연다
 * → 앱 시작 → [이름 · 전화번호로 시작] → 이름 · 번호 → [확인하고 시작] → 앱 동의 → '상담까지 1일'. 인증번호 없음. consent: all = 전체 동의 · required = 필수만
 */
const linkIn = async (consent = "all", name = "김지수") => {
  const h1Has = (t) => p.waitForFunction((t) => (document.querySelector("main h1")?.textContent || "").includes(t), t, { timeout: 15000 });
  await d.fill('[data-testid="demo-naver-name"]', name);
  await d.fill('[data-testid="demo-naver-phone"]', "010-1234-5678");
  await d.click('[data-testid="demo-naver-booking"]', { label: "네이버 예약 들어옴" });
  const r = await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
  if (!/확정/.test(r)) throw new Error("네이버 예약 " + r);
  await d.waitForSelector('[data-testid="demo-naver-link"]', { state: "visible", timeout: 5000 });
  const href = await d.evaluate(() => document.querySelector('[data-testid="demo-naver-link"]').getAttribute("href"));
  await p.goto(APP + href, { timeout: 30000 });
  await p.waitForSelector('[data-testid="start"]', { state: "visible", timeout: 15000 });
  await p.click("loc=role:link[name='이름 · 전화번호로 시작']", { label: "이름 · 전화번호로 시작" });
  await h1Has("예약하신 이름과");
  await p.fill('input[autocomplete="name"]', name);
  await p.fill('input[type="tel"]', "010-1234-5678");
  await p.click("loc=role:button[name='확인하고 시작']", { label: "확인하고 시작" });
  await h1Has("동의 설정을 해 주세요");
  if (consent === "all") await p.click("loc=role:checkbox[name='전체 동의 (선택 포함)']", { label: "전체 동의" });
  else for (const t of ["만 14세 이상입니다", "앱 이용 · 개인정보 수집", "건강 관련 민감정보"]) await p.click(`loc=role:checkbox[name*="${t}"]`, { label: t });
  await p.click("loc=role:button[name='동의하고 시작']", { label: "동의하고 시작" });
  await h1Has("상담");
  return href;
};

/** 처음으로 → 시연 페이지 '네이버 예약 들어옴'(내일 11:00) → 알림톡 링크 → 앱 시작 · 이름 · 번호 · 동의(onb) → 홈 체크 칸 → 체크 시작
 *  → '누가 상담받으세요?'(#130): 아이면 '휴대폰 없는 아이예요' → 아이 이름 → [아이 이름으로 시작하기] (예약이 아이로), 본인이면 그대로 */
async function bookAndStart(S, kid, onb) {
  await step(`${S.name}: 처음으로 → 네이버 예약 → 체크 시작 → 누가 상담받으세요? ${kid ? "휴대폰 없는 아이(김하준)" : "본인"}`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await p.waitForSelector("main", { state: "visible", timeout: 15000 });
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await linkIn(onb, "김민지");
    await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "open", null, { timeout: 15000 });
    await p.click(`a${tid("check-card")}`, { label: "체크 시작하기" });
    await waitH1("누가 상담받으세요?");
    if (!kid) return await h1();
    await press("휴대폰 없는 아이예요", { exact: false });
    const b0 = await nextBtn();
    if (b0.text !== "아이 이름으로 시작하기" || !b0.disabled || b0.hint !== "아이 이름을 넣어 주세요") throw new Error("아래 단추 " + JSON.stringify(b0));
    if (!(await mainText()).includes("휴대폰은 보호자 번호(010-****-5678) 그대로 써요")) throw new Error("아이 칸 안내");
    await p.fill("loc=role:textbox[name='아이 이름']", "김하준");
    const dz = await checkDesign("아이 이름 칸");
    await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-0-kid-name.png`, fullPage: true });
    await next();
    await waitText("님 상담으로 진행해요 · 보호자 김○○ 님 휴대폰 · 아이 입장에서 답해 주세요");
    const list = await ev(() => JSON.parse(localStorage.getItem("pharmacy-web:booking.list") || "[]"));
    if (!list.some((b) => b.target === "아이" && b.name === "김하준" && b.guardianName === "김민지")) throw new Error("예약 " + JSON.stringify(list));
    return `예약 대상 아이 · ${dz}`;
  });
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
    await step(`${S.name}: 대상 화면의 '아이가 만 14세 미만인가요?' → 예 → 보호자 동의 (동의 전 다음 막힘)`, async () => {
      await waitText("아이가 만 14세 미만인가요?");
      const b0 = await nextBtn();
      if (!b0.disabled || b0.hint !== "아이가 만 14세 미만인지 골라 주세요") throw new Error("고르지 않고 다음이 열려 있어요 " + JSON.stringify(b0));
      await press("예 · 만 14세 미만", { exact: false });
      const dz = await checkDesign("만 14세 미만인가요");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-1-kid-age.png`, fullPage: true });
      await next();
      await waitH1("아이: 정보 이용에 동의해 주세요"); // #135 보호자 동의는 동의 화면 안 (원문 :28274)
      const b = await nextBtn();
      // 원문 ikCan :28262 — 앱 동의는 받았으니 남은 필수는 보호자 동의 하나
      if (!b.disabled || b.hint !== "필수 동의 1개가 남았어요") throw new Error(JSON.stringify(b));
      const pressed = await ev(() => document.querySelector("main .check-choice[aria-pressed=true]")?.textContent || "");
      if (!pressed.includes("보호자가 함께 있어요")) throw new Error("아이 기본 방법: " + pressed);
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-2-here.png`, fullPage: true });
      return `${dz} / 보호자 동의 ${await checkDesign("보호자 동의 · 함께")}`;
    });
    await step(`${S.name}: 보호자 없이 → 이름 · 번호(연결한 내 번호는 막힘) → 요청 → 기다림 1/3 · 답 저장 안 됨`, async () => {
      await press("보호자 없이 왔어요", { exact: false });
      await p.fill("loc=role:textbox[name='보호자 이름']", "김보호");
      // 연결한 번호와 같으면 막힌다 (#130)
      await p.fill("loc=role:textbox[name='보호자 휴대폰 번호']", "01012345678");
      await waitText("지금 연결한 휴대폰 번호예요 · 보호자가 곁에 있으면 ‘보호자가 함께 있어요’를 골라 주세요");
      const sameOff = await ev(() => [...document.querySelectorAll("main button")].find((b) => b.textContent.trim() === "보호자 휴대폰으로 동의 요청 보내기")?.disabled);
      if (sameOff !== true) throw new Error("내 번호인데 보내기가 켜져 있어요");
      await p.fill("loc=role:textbox[name='보호자 휴대폰 번호']", "01022223333");
      const dz = await checkDesign("보호자 번호 넣기");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-3-form.png`, fullPage: true });
      await press("보호자 휴대폰으로 동의 요청 보내기");
      await waitText("보호자 동의를 기다리는 중이에요");
      const t = await mainText();
      if (!/김보호 님 · 010-2222-3333 · \d\d:\d\d 보냄 · 10분 유효 · 1\/3번째/.test(t)) throw new Error(t.slice(0, 200));
      if ((await nextBtn()).disabled !== true) throw new Error("기다림 중에 다음이 열려 있어요");
      const ds = await drafts();
      if (ds.some((a) => a.under14 != null)) throw new Error("동의 전에 아이 답 저장: " + JSON.stringify(ds));
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-4-wait.png`, fullPage: true });
      return `${dz} / 기다림 ${await checkDesign("기다림")}`;
    });
    await step(`${S.name}: 다시 보내기 2번 → 3/3 · 단추 꺼짐 · 안내`, async () => {
      await press("다시 보내기");
      await waitText("· 2/3번째");
      await press("다시 보내기");
      await waitText("· 3/3번째");
      const off = await ev(() => [...document.querySelectorAll("main button")].find((b) => b.textContent.trim() === "다시 보내기")?.disabled);
      if (off !== true) throw new Error("4번째 단추가 켜져 있어요");
      await waitText("3번 보냈어요 · 그래도 답이 없으면 “보호자와 함께 다시 와 주세요”");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-5-limit.png`, fullPage: true });
      return await checkDesign("3번 보냄");
    });
    await step(`${S.name}: 기다리다 홈에 갔다 다시 와도 요청은 그대로`, async () => {
      // 체크 중에는 탭이 없다 (#135 원문 휴대폰 체크) — 위 로고(처음 화면)로 홈 → 체크 칸으로 다시 체크
      await p.click('header a[aria-label="오너브 처음 화면"]', { label: "로고 · 처음 화면" });
      await p.waitForSelector(tid("stage-confirmed"), { state: "visible", timeout: 15000 });
      await p.click(`a${tid("check-card")}`, { label: "상담 전 체크" });
      await waitH1("누가 상담받으세요?");
      await press("예 · 만 14세 미만", { exact: false });
      await next();
      await waitH1("아이: 정보 이용에 동의해 주세요");
      await waitText("보호자 동의를 기다리는 중이에요");
      if (!(await mainText()).includes("· 3/3번째")) throw new Error("횟수가 이어지지 않음");
      return "기다림 · 3/3번째 그대로";
    });
    await step(`${S.name}: 시연 페이지 '보호자 동의함' → 완료 → 그 자리에서 아이 생년월일 · 기본정보, 답은 아이 대상`, async () => {
      const r = await demo("demo-guardian-agree");
      await waitText("✓ 보호자 동의 완료").catch(async () => { throw new Error(`완료가 안 보여요 · 시연 페이지: ${r} · 화면: ${(await mainText()).slice(0, 160)}`); });
      const dz = await checkDesign("보호자 동의 완료");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-6-done.png`, fullPage: true });
      await next();
      await waitH1("아이: 생년월일");
      await p.fill('main input[inputmode="numeric"]', "20150301");
      await waitText("만 11세");
      await next();
      await waitH1("아이: 아이의 기본정보"); // 앱 동의는 연결 때 받았으니 체크에서 다시 묻지 않는다 (#120)
      const ds = await drafts();
      if (!ds.some((a) => a.target === "kid" && a.birth === "20150301" && a.under14 === true)) throw new Error(JSON.stringify(ds));
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-7-sex.png`, fullPage: true });
      return `시연 페이지: ${r} · ${dz}`;
    });
  }

  // ── PC: 본인 예약 · 만 10세 · 보호자가 함께 ──
  {
    const S = SIZES[1];
    await device(S.w, S.h, S.mobile);
    await bookAndStart(S, false, "required");
    await step(`${S.name}: 본인이어도 생년월일이 만 14세 미만이면 안내 → 보호자 동의`, async () => {
      await next(); // 누가 상담받으세요? — 본인이 골라져 있다
      await waitH1("생년월일");
      const birth = await ev(() => { const d = new Date(Date.now() + 9 * 3600e3); return `${d.getUTCFullYear() - 10}0101`; });
      await p.fill('main input[inputmode="numeric"]', birth);
      await waitText("만 14세 미만이에요 · 다음 화면에서 보호자 동의를 받아요");
      const dz = await checkDesign("생년월일 · 14세 미만");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-1-birth.png`, fullPage: true });
      await next();
      await waitH1("정보 이용에 동의해 주세요");
      const b = await nextBtn();
      if (!b.disabled || b.hint !== "보호자 동의 방법을 골라 주세요") throw new Error("동의 없이 다음이 열려 있어요 " + JSON.stringify(b));
      const r = await ev(() => {
        const c = document.querySelector("main .check").getBoundingClientRect(), m = document.querySelector("main").getBoundingClientRect();
        return { w: Math.round(c.width), center: Math.round(c.left + c.width / 2), mainCenter: Math.round(m.left + m.width / 2) };
      });
      if (r.w > 560 || Math.abs(r.center - r.mainCenter) > 2) throw new Error(JSON.stringify(r));
      return `${dz} · 가운데 한 칸 ${r.w}px`;
    });
    await step(`${S.name}: '보호자가 함께 있어요' → [필수] 보호자 동의 체크 → 기본정보`, async () => {
      await press("보호자가 함께 있어요", { exact: false });
      const dz = await checkDesign("보호자 함께 PC");
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-2-here.png`, fullPage: true });
      // 원문 :28197 — 위 [필수] 보호자(법정대리인) 동의를 보호자가 직접 누른다
      await p.click(`loc=role:checkbox[name*="보호자(법정대리인) 동의"]`, { label: "[필수] 보호자(법정대리인) 동의" });
      await p.waitForSelector("main .guardian-item input:checked", { state: "attached", timeout: 10000 }); // 진짜 input은 투명 칸이라 'attached'
      await p.screenshot({ path: `${SHOTS}/guardian-${S.key}-3-done.png`, fullPage: true });
      await next();
      await waitH1("기본정보"); // 앱 동의는 연결 때 받았다 — 체크에서 다시 묻지 않는다
      const g = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.guardian") || "{}"))[0]);
      if (g?.how !== "here" || !g.agreedAt) throw new Error(JSON.stringify(g));
      return `${dz} · 기록 ${g.how} ${g.agreedAt}`;
    });
  }
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
