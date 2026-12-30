// ego-browser e2e: 상담 전 체크 — 두 갈래 (티켓 #109 불편한 곳으로 시작 · #111 고민 분야로 시작). 휴대폰 390×844 · PC 1440×900.
//   (#123 · #126) 앱 시작 → 연결 → 앱 동의 → 예약 없는 홈 → 시연 페이지 '네이버 예약 들어옴' → 홈 '상담까지 n일' · 체크 칸 열림 (탭 넷)
//   (#130) 체크 맨 앞 '누가 상담받으세요?' — 본인이 골라져 있음 → [다음]. 끝에 '다른 분이 방문할 거예요'(이름 · 번호 '-' 저절로 → 사전 체크 전달하기 → 보낸 뒤 → 앱 홈 잠긴 칸)
//   휴대폰: (연결 때 필수 동의만) → 대상(본인) → 생년월일(Enter로 다음) → 기본정보(성별 · 키 · 몸무게 · BMI 막대, #133) → 불편한 곳으로 시작
//          → 몸 그림(건너뛰기 막힘) → 부위 2곳 → 증상마다 언제부터 · 며칠 · 강도(답해야 다음) → 새로 고침 뒤 이어서 → 1순위 고민 → 확인 → 보내기 → 홈 '체크를 보냈어요'
//   PC:   (연결 때 필수 동의만) 같은 예약 → 체크 가운데 한 칸 → 동의 화면 없이 기본정보(동의는 처음 한 번) → '불편한 곳 없어요' → 확인 → 보내기 → 내 정보에서 선택 동의 바꾸기
//   #110 확장: 부위 화면의 '바로 진료가 먼저인 증상'(안내) · '그 밖에 · 직접 쓰기' → 1순위 고민 뒤 하루 시계 → 생활 4화면(해당 없으면 한 번에) → 건강 · 질병 → 안전 7문항 → 확인 → 보냄(핵심 18문항 · 불편 합계 · 안전 답 확인)
//   고민 분야로 시작(#111) 휴대폰(연결 때 필수 동의): 여자 만 36세 · 소화 — 분야 카드 6칸 → 분야 체크(칸 · '어느 쪽') → 증상마다 한 화면 → 그 밖에 불편한 곳(분야 체크 증상 표시) → 1순위 → (#110 하루 시계 · 생활 · 건강 · 안전) → 생리 양 → 임신 5문항 → 확인 → 보내기
//                         PC(앱 동의 건너뜀 → 체크 안에서): 여자 만 36세 · 다이어트 — 분야 카드 → 분야 체크 → 자세히 → 그 밖에 → (#110 하루 시계 · 생활 · 건강 · 안전) → 추가 안전 확인(먹고 토함) → 생리 · 임신 → 보내기
//   (#109 길은 남자로 간다: 여자 만 15~55세는 확인 앞에 생리 · 임신 화면이 붙어서)
//   화면마다: 가장 작은 글자 ≥ 11(원문 값, 14 밑은 목록) · 입력 글자 ≥ 16 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 대비 ≥ 4.5 · 가로 넘침 없음
// 실행: e2e/run-e2e.sh check   일부만: CHECK_RUNS=mobile,goal-pc   (다른 포트: APP=http://127.0.0.1:52xx)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://127.0.0.1:5211";
const SHOTS = CFG.shots || "/tmp";

const only = (CFG.checkRuns || "").split(",").map((x) => x.trim()).filter(Boolean);
const run = (key) => !only.length || only.includes(key);

const task = await taskSpace(`pharmacy-web e2e check ${APP.split(":").pop()} ${Date.now()}`);
const p = (await task.pages())[0] ?? (await task.newPage());
// 시연 조정 페이지 — 같은 작업 공간의 두 번째 탭. 고객 화면 위에는 시연 판이 없다 (2026-12-15). 여기서 누르면 고객 탭(p)이 새로 고침 없이 바뀐다
const d = await task.newPage();
await d.goto(APP + "/demo", { timeout: 30000 });
const log = [];
let failed = false;
const step = async (name, fn) => {
  if (failed && CFG.stop) { log.push("건너뜀 " + name); return; } // STOP=1 — 첫 실패에서 멈춘다 (뒤 단계가 15초씩 헛돌지 않게)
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
const waitH1 = (t) => p.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, t, { timeout: 15000 });
// 부위 · 증상 화면은 제목 아래 '이름 ─ 부위 i / n' 줄로 안다 (사용자 결정(2026-12-30))
const waitSub = (t) => p.waitForFunction((t) => document.querySelector("main .check-sub h2")?.textContent === t, t, { timeout: 15000 });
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
    const el = els.find((e) => { const t = (e.getAttribute("aria-label") === text ? text : e.textContent).replace("✓", "").replace(/\s+/g, " ").trim(); return exact ? t === text : t.startsWith(text); });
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
  // 접힌 <details> 안(요약 줄은 빼고)은 사람이 누를 수 없다 — 크기가 남아 있어도 잰 값에서 뺀다
  const folded = (el) => { const d = el.closest("details:not([open])"); return !!d && !el.closest("summary"); };
  const visible = (el) => { const st = getComputedStyle(el), r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden" && !folded(el); };
  // 창이 열려 있으면 창 안만 — 뒤에 가려진 단추는 누를 수 없다
  const sheet = document.querySelector(".ui-sheet");
  const mine = (el) => !el.closest(".ui-visually-hidden") && (!sheet || sheet.contains(el));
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
      const ten = el.closest(".check-gq-seg--c10") && el.getBoundingClientRect(); // 1~10 한 줄 10칸은 원문 폭이라 높이 44 · 폭 28로 낮춰 봄 (2026-12-30 개발 판단 — 사용자 확인 전)
      if (ten ? ten.height >= 44 && ten.width >= 28 : false) { /* 원문 값 */ } else if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.tagName; }
    }
  }
  // 고정 아래 탭 · [다음] 띠 뒤로 지나가는(또는 8px 안으로 닿은) 내용 단추는 스크롤 위치 탓이라 사이 재기에서 뺀다
  const overlays = sheet ? [] : [...document.querySelectorAll('[data-testid="main-nav"], .check-foot, .start-actions--sticky')];
  const reachable = (el) => {
    if (overlays.some((o) => o.contains(el))) return true;
    const r = el.getBoundingClientRect();
    return !overlays.some((o) => { const q = o.getBoundingClientRect(), m = 8; return r.left < q.right + m && r.right > q.left - m && r.top < q.bottom + m && r.bottom > q.top - m; });
  };
  const taps = all.filter((e) => e.matches("button, a[href], input, select, textarea, summary") && !e.matches(".ui-check-input") && reachable(e)).map((e) => Object.assign(e.getBoundingClientRect().toJSON(), { n: (e.textContent.trim() || e.getAttribute("aria-label") || e.tagName).slice(0, 10), sl: e.matches(".check-sl-btn") }));
  let minGap = 999, gapPair = "";
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) {
    const a = taps[i], b = taps[j];
    if (a.sl && b.sl) continue; // 수면 시간 막대의 눈금 — 끌기도 되는 한 막대라 사이가 없다 (원문 :36505)
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (dx < 0 && dy < 0) continue;
    const gap = dx < 0 ? dy : dy < 0 ? dx : Math.max(dx, dy);
    if (gap < 40 && gap < minGap) { minGap = gap; gapPair = `${a.n} ↔ ${b.n}`; }
  }
  return { minFont, minInputFont: minInputFont === 99 ? null : minInputFont, minTap: Math.round(minTap), tapWorst, minGap: Math.round(minGap), gapPair, minContrast: +minContrast.toFixed(2), worst, overflowX: document.documentElement.scrollWidth > innerWidth };
});
let designN = 0;
const checkDesign = async (label) => {
  await p.waitForTimeout(300);
  const m = await measure();
  const bad = [];
  // 사용자 결정(2026-12-28): 원문 v13.69R 값이면 글자 14 · 사이 8 · 대비 4.5에 못 미쳐도 고치지 않고 '옛 기준 밑' 목록으로만 알린다(원문 값인지는 사람이 확인). 글자 11 · 누르는 곳 44 · 사이 4 · 대비 4 밑이면 실패
  const low = [m.minFont < 14 && `글자 ${m.minFont}`, m.minGap < 8 && `누르는 곳 사이 ${m.minGap}`, m.minContrast < 4.5 && `대비 ${m.minContrast} ${m.worst}`].filter(Boolean);
  if (low.length) console.log(`  · 옛 기준 밑 — ${label}: ${low.join(" · ")}`);
  if (m.minFont < 11) bad.push(`글자 ${m.minFont}`);
  if (m.minInputFont !== null && m.minInputFont < 16) bad.push(`입력 글자 ${m.minInputFont}`);
  if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
  if (m.minGap < 4) bad.push(`누르는 곳 사이 ${m.minGap} (${m.gapPair})`);
  if (m.minContrast < 4) bad.push(`대비 ${m.minContrast} ${m.worst}`);
  if (m.overflowX) bad.push("가로 넘침");
  if (bad.length) {
    // 기준 위반은 실패로 적고(스크린샷과 함께) 여정은 이어 간다 — 던지면 뒤 단계가 줄줄이 실패해 진짜 까닭이 묻힌다
    failed = true;
    const file = `${SHOTS}/check-DESIGN-${only.join("-")}${++designN}.png`;
    await p.screenshot({ path: file, fullPage: true }).catch(() => {});
    log.push(`FAIL 기준 위반 · ${label}: ${bad.join(" · ")} (${file})`);
  }
  return `글자 ${m.minFont} · 누르는 곳 ${m.minTap} · 사이 ${m.minGap} · 대비 ${m.minContrast}`;
};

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

/** 처음으로 → 시연 페이지 '네이버 예약 들어옴'(내일 11:00) → 알림톡 링크 → 앱 시작 · 이름 · 번호 · 동의(onb: all | required) → 홈 체크 칸 */
async function bookAndApprove(S, onb) {
  await step(`${S.name}: 처음으로 → 시연 페이지 '네이버 예약 들어옴' → 알림톡 링크 → 이름 · 번호 · 동의(${onb}) → '상담까지 n일' · 체크 칸 열림 · 탭 넷`, async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    const z = await ev(() => [innerWidth, devicePixelRatio, visualViewport.scale]); // 브라우저 배율이 100%가 아니면 잰 값이 틀리다
    if (z.join() !== [S.w, S.mobile ? 3 : 1, 1].join()) throw new Error("브라우저 배율 " + z);
    await p.waitForSelector("main", { state: "visible", timeout: 15000 });
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await linkIn(onb);
    await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "open", null, { timeout: 15000 });
    const h = await ev(() => document.querySelector("main h1")?.textContent || "");
    if (h !== "상담까지 1일") throw new Error("h1 " + h);
    // 연결 · 동의 뒤부터 탭 넷 — 체크는 탭이 아니라 홈의 칸 (#123)
    const tabs = await ev(() => [...document.querySelectorAll('[data-testid="main-nav"] a')].map((a) => a.textContent.trim()).join(","));
    if (tabs !== "홈,상담,내 경과,내 정보") throw new Error("탭 " + tabs);
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-0-home.png`, fullPage: true });
    return `${h} · ${await checkDesign("홈")}`;
  });
}

/** 생년월일 → (동의) → 기본정보(성별 · 키 · 몸무게) → 시작 갈래 */
async function basics(S, { consent, sex = "남자", start = "어디가 아프신가요?" }) {
  await step(`${S.name}: 누가 상담받으세요?(본인이 골라져 있음) → [다음]`, async () => {
    await p.click(`a${tid("check-card")}`, { label: "체크 시작하기" });
    await waitH1("누가 상담받으세요?");
    const cards = await ev(() => [...document.querySelectorAll("main .who-card")].map((b) => `${b.querySelector(".check-choice-title")?.textContent}${b.getAttribute("aria-pressed") === "true" ? "*" : ""}`).join(","));
    if (cards !== "본인*,휴대폰 없는 아이예요,다른 분이 방문할 거예요") throw new Error("카드 " + cards);
    // v13.13R(원문 :60155-60164): 제목 · 카드를 화면 가운데로 · 제목 가운데 정렬 · 도움말 위 4 · 머리와 카드 사이 32 · 카드 위아래 12 · 카드 높이 ≥ 104 (v13.69R에서 잼)
    const lay = await ev(() => {
      // 화면이 나타나는 움직임(0.96배 → 1배)이 끝난 자리를 잰다
      for (const x of document.getAnimations()) if (x.effect?.getComputedTiming().endTime !== Infinity) x.finish();
      const q = document.querySelector("main .check-q-head"), h = q.querySelector("h1"), lead = q.querySelector(".check-lead");
      const cs = [...document.querySelectorAll("main .who-card")], track = document.querySelector("main .check-track"), foot = document.querySelector("main .check-foot");
      const R = (e) => e.getBoundingClientRect();
      return {
        align: getComputedStyle(q).textAlign,
        leadGap: Math.round(R(lead).top - R(h).bottom),
        cardGap: Math.round(R(cs[0]).top - R(q).bottom),
        minH: Math.min(...cs.map((c) => Math.round(R(c).height))),
        padT: getComputedStyle(cs[0]).paddingTop,
        top: Math.round(R(q).top - R(track).bottom),
        bottom: Math.round(R(foot).top - R(cs[2]).bottom),
      };
    });
    if (lay.align !== "center" || lay.leadGap !== 4 || Math.abs(lay.cardGap - 32) > 1 || lay.minH < 104 || lay.padT !== "12px") throw new Error("배치 " + JSON.stringify(lay));
    // 위아래 빈 곳 — 진행 막대 아래 ~ 제목, 마지막 카드 ~ 아래 띠. 아래가 띠 여백 12만큼 더 넓다 (원문 v13.69R도 아래가 16 넓다)
    if (Math.abs(lay.bottom - lay.top - 12) > 4) throw new Error("가운데 아님 " + JSON.stringify(lay));
    const footBottom = await ev(() => Math.round(document.querySelector("main .check-foot").getBoundingClientRect().bottom - innerHeight));
    if (Math.abs(footBottom) > 1) throw new Error("아래 띠가 화면 바닥에 없음 " + footBottom);
    const dw = await checkDesign("누가 상담받으세요");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-0b-who.png`, fullPage: true });
    await next();
    return `${cards} · 가운데(위 ${lay.top} · 아래 ${lay.bottom}) · ${dw}`;
  });
  await step(`${S.name}: 생년월일(Enter로 다음)${consent ? " → 앱 동의(필수 3 · 선택 5)" : " → 동의 화면 없이 기본정보"}`, async () => {
    await waitH1("생년월일");
    const before = await nextBtn();
    if (!before.disabled) throw new Error("생년월일 없이 다음이 열려 있어요");
    await p.fill('main input[inputmode="numeric"]', "19900501");
    await p.waitForSelector("text=본인이 직접 동의해요", { state: "visible", timeout: 5000 }); // 만 나이 칸 (원문 G-ik2 ageSync)
    const d1 = await checkDesign("생년월일");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-1-birth.png`, fullPage: true });
    // 버그 고침 #133: 생년월일 칸에서 Enter = [다음]
    await p.press('main input[inputmode="numeric"]', "Enter");
    if (!consent) { await waitH1("기본정보"); return d1; }
    await waitH1("정보 이용에 동의해 주세요"); // 체크 안 동의 화면 — 원문 ik-consent 제목 (#135)
    const saved = await ev(() => localStorage.getItem("pharmacy-web:check.drafts"));
    if (saved) throw new Error("동의 전에 답이 저장됐어요: " + saved);
    const boxes = await ev(() => document.querySelectorAll("main .ui-check-input").length);
    for (const t of ["만 14세 이상입니다", "앱 이용 · 개인정보 수집", "건강 관련 민감정보"]) {
      await p.click(`loc=role:checkbox[name*="${t}"]`, { label: t });
    }
    const d2 = await checkDesign("앱 동의");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-2-consent.png`, fullPage: true });
    await next();
    await waitH1("기본정보");
    const after = await ev(() => JSON.parse(localStorage.getItem("pharmacy-web:check.drafts") || "{}"));
    if (!Object.values(after).some((a) => a.birth === "19900501")) throw new Error("동의 뒤 생년월일 저장 안 됨");
    return `체크 칸 ${boxes}개 · ${d2}`;
  });
  await step(`${S.name}: 기본정보 — 성별(${sex}) · 키 162 · 몸무게 55.5 → BMI 막대 21.1 → '${start}'`, async () => {
    const empty = await nextBtn();
    if (!empty.disabled) throw new Error("키 · 몸무게 없이 다음이 열려 있어요");
    const hint0 = await ev(() => document.querySelector("main .check-hint")?.textContent);
    if (hint0 !== "키와 몸무게를 적어 주세요") throw new Error("빈 칸 안내 " + hint0);
    await press(sex);
    // 버그 고침 #133: 몸무게 55.5가 555가 아니라 55.5로 (한 글자씩 친다)
    for (const [i, v] of [[0, "162"], [1, "55.5"]]) {
      await ev((i) => document.querySelectorAll("main .check-hw-input")[i].scrollIntoView({ block: "center" }), i);
      await p.focus(`main .check-hw-input >> nth=${i}`);
      await p.keyboard.type(v);
    }
    const bmi = await ev(() => {
      const w = document.querySelectorAll("main .check-hw-input")[1].value;
      const bar = document.querySelector("main .check-bmi");
      const R = (e) => e.getBoundingClientRect();
      const segs = [...bar.querySelectorAll(".check-bmi-seg")], knob = bar.querySelector(".check-bmi-knob"), track = bar.querySelector(".check-bmi-track");
      if (!knob) return { w, h: document.querySelectorAll("main .check-hw-input")[0].value, aria: bar.getAttribute("aria-label") };
      return {
        w, aria: bar.getAttribute("aria-label"), v: bar.querySelector(".check-bmi-h b").textContent,
        on: segs.map((s) => (s.classList.contains("is-on") ? 1 : 0)).join(""),
        ticks: [...bar.querySelectorAll(".check-bmi-ticks em")].map((e) => e.textContent).join(","),
        knobAt: Math.round(((R(knob).left + R(knob).width / 2 - R(track).left) / R(track).width) * 1000) / 10,
        widths: segs.map((s) => Math.round(R(s).width)),
      };
    });
    if (bmi.w !== "55.5" || bmi.v !== "21.1" || bmi.on !== "0100" || bmi.ticks !== "18.5,23,25" || Math.abs(bmi.knobAt - 30.5) > 1.5) throw new Error("BMI " + JSON.stringify(bmi));
    const dz = await checkDesign("기본정보");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-2b-basic.png`, fullPage: true });
    await next();
    await waitH1("무엇부터 이야기할까요?");
    const byGoal = start.startsWith("상담");
    await press(start, { exact: false });
    // 분야 탭을 누르면 [다음] 없이 바로 분야 카드가 펼쳐지고, 카드를 고르기 전에는 [다음]이 막힌다 (사용자 결정 2026-12-18)
    if (byGoal) {
      await p.waitForFunction(() => !!document.querySelector("main .check-goal-grid"), null, { timeout: 5000 });
      const b = await nextBtn();
      if (!b.disabled || b.hint !== "분야를 하나 골라 주세요") throw new Error("분야 고르기 전 [다음] " + JSON.stringify(b));
    }
    const d2 = await checkDesign("무엇부터");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-3-start.png`, fullPage: true });
    if (!byGoal) {
      await next();
      await waitH1("어디가 불편하세요?");
    }
    return `몸무게 ${bmi.w} · BMI ${bmi.v} · 칸 ${bmi.widths.join("/")} · ${dz} / ${d2}`;
  });
}

/** 선택자로 찾은 단추를 화면 가운데로 올려 누른다 (아래 [다음] 띠에 가리지 않게) */
const pressSel = async (sel, label) => {
  const id = `e2e-${++mark}`;
  const ok = await ev(([sel, id]) => { const el = document.querySelector(sel); if (!el) return false; el.setAttribute("data-e2e", id); el.scrollIntoView({ block: "center" }); return true; }, [sel, id]);
  if (!ok) throw new Error(`${label || sel} 단추가 없어요 (화면: ${await h1()})`);
  await p.click(`[data-e2e="${id}"]`, { label: label || sel });
};
/** 1순위 고민 뒤 ~ 확인 앞 (#110): 하루 시계 → 생활 4화면 → 건강 · 질병 → 안전 7문항. via = 'usual'(잠 · 커피 한 번) | 'touch'(아래 칸 · 식사 칸도 고침) */
async function healthTail(S, via) {
  await step(`${S.name}: 하루 시계 — ${via === "usual" ? "잠 · 커피 한 번" : "아래 칸 · 식사 칸도 고침"} (비워도 다음은 열림)`, async () => {
    // 질문 4개 (사용자 결정 2026-12-21): 잠은 잠드는 · 일어나는 시각, 식사 · 커피 · 불편한 때는 원의 칸을 누른다
    await waitH1("보통 몇 시에 자고 몇 시에 일어나세요?");
    if ((await nextBtn()).disabled) throw new Error("하루 시계에서 다음이 막혀 있어요");
    const dz = await checkDesign("하루 시계 · 잠(예시)");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-10-clock.png`, fullPage: true });
    let d2 = "";
    // 빈 원에서 시작 (보통 하루 예시 없음 · 사용자 결정 2026-12-21): 잠은 원에서 23시 → 7시, 'touch'는 아래 칸으로 일어나는 시각을 고침
    await p.selectOption('main select >> nth=0', "23");
    await p.selectOption('main select >> nth=1', "7");
    // 'touch': 3시에 깸 — 원 칸을 눌러 비운다 (중간에 깨는 사람 · 사용자 결정 2026-12-21)
    if (via !== "usual") await pressSel('main [aria-label="3시 · 잠"]', "3시 칸");
    await next();
    await waitH1("식사는 보통 몇 시에 하세요?");
    const cells = await ev(() => document.querySelectorAll('main .check-ring-seg[role="button"]').length);
    if (cells !== 24) throw new Error(`원 칸 ${cells}개`);
    if (via !== "usual") await pressSel('main [aria-label^="15시 · "]', "15시 칸");
    d2 = await checkDesign("하루 시계 · 식사");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-11-clock-mine.png`, fullPage: true });
    await next();
    await waitH1("커피 · 차는 몇 시에 드세요?");
    if (via === "usual") await pressSel('main [aria-label^="10시 · "]', "10시 칸"); // 커피 한 번 — 예시 하루가 없어져(사용자 결정 2026-12-21) 직접 칠한다. 생활의 커피 답(caf 1)이 된다
    await next();
    await waitH1("불편이 특히 심한 때가 있나요?");
    await next();
    const saved = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.drafts") || "{}"))[0]?.clock);
    if (!saved?.edited) throw new Error("시계가 저장되지 않음 " + JSON.stringify(saved));
    return `${dz} / ${d2}`;
  });
  await step(`${S.name}: 생활 4화면 — 시계로 채운 수면 시간 · 커피는 미리 골라져 있고, '해당 없으면 한 번에'`, async () => {
    await waitH1("식사 · 소변"); // 원문 noStool :59082-59099
    const dA = await checkDesign("생활 1/4");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-12-life-a.png`, fullPage: true });
    await next();
    await waitH1("수면 · 운동 · 스트레스");
    const info = await ev(() => ({ src: document.querySelector(".check-sl-src")?.textContent || "", on: document.querySelector('.check-sl-btn[aria-pressed="true"]')?.textContent || "" }));
    if (!info.src.includes("하루 시계에서 가져왔어요") || !info.on) throw new Error("시계 값이 수면 막대에 없어요: " + JSON.stringify(info));
    const dB = await checkDesign("생활 2/4");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-13-life-b.png`, fullPage: true });
    await next();
    await waitH1("술 · 담배 · 최근 변화");
    const cafQ = await ev(() => { const f = [...document.querySelectorAll("main fieldset")].find((x) => x.querySelector("legend")?.textContent.startsWith("커피")); return { t: f?.querySelector("legend").textContent || "", on: f?.querySelector('[aria-pressed="true"]')?.textContent.trim() || "" }; });
    if (!cafQ.t.includes("하루 시계에서 가져왔어요") || !cafQ.on) throw new Error("시계 값이 커피 질문에 없어요: " + JSON.stringify(cafQ));
    const dC0 = await checkDesign("생활 3/4");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-14-life-c.png`, fullPage: true });
    await press("해당 없으면 한 번에 고르기", { exact: false });
    await p.waitForSelector("text=모두 답했어요", { state: "visible", timeout: 5000 });
    const life = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.drafts") || "{}"))[0]?.life);
    if (JSON.stringify(life) !== JSON.stringify({ alc: 0, smk: 0, chg: [5] })) throw new Error("한 번에 채운 값: " + JSON.stringify(life));
    await next();
    await waitH1("평소 몸의 경향");
    const dD = await checkDesign("생활 4/4");
    await next();
    return `${dA} / ${dB} / ${dC0} / ${dD}`;
  });
  await step(`${S.name}: 건강 · 질병(답해야 다음) → 안전 7문항(모두 답해야 다음 · 모두 아니요)`, async () => {
    await waitH1("진단받은 질환 · 해당하는 것 모두");
    if (!(await nextBtn()).disabled) throw new Error("질환을 안 골랐는데 다음이 열려 있어요");
    const dz = await checkDesign("건강 · 질병");
    await press("없음");
    await next();
    await waitH1("복용 · 안전 확인");
    if (!(await nextBtn()).disabled) throw new Error("안전 문항을 안 답했는데 다음이 열려 있어요");
    const rows = await ev(() => document.querySelectorAll("main fieldset.check-q").length);
    if (rows !== 6) throw new Error(`안전 문항 ${rows}개 (만 36세는 6개)`);
    // '예' → 창 → 고르기 → 확인 → 수 표시 → '아니요'로 바꾸면 지워짐 (원문 v13.69R)
    const yes = () => ev(() => { const r = document.querySelector("main fieldset.check-q"); const b = r.querySelector(".check-seg-yes"); return { n: b.querySelector(".check-seg-n")?.textContent ?? null, bg: getComputedStyle(b).backgroundColor, note: r.querySelector(".check-safe-note")?.textContent ?? null }; });
    const tapRow = (cls) => ev((c) => document.querySelector(`main fieldset.check-q ${c}`).click(), cls);
    await tapRow(".check-seg-yes");
    await p.waitForSelector(".ui-sheet-foot", { timeout: 5000 });
    await p.waitForTimeout(400);
    const dS = await checkDesign("'예' 창");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-15-safety-sheet.png` });
    await ev(() => { [...document.querySelectorAll(".check-sub-opt")].slice(1, 3).forEach((b) => b.click()); });
    await p.waitForTimeout(200);
    await ev(() => document.querySelector(".ui-sheet-foot button").click());
    await p.waitForTimeout(300);
    const y = await yes();
    if (!y.n || y.bg !== "rgb(194, 65, 45)" || y.note !== "상담 때 한약사가 꼭 여쭤봐요") throw new Error("'예' 모양: " + JSON.stringify(y));
    await tapRow(".check-seg-no");
    await p.waitForTimeout(200);
    if ((await yes()).n != null) throw new Error("'아니요'인데 고른 수가 남았어요");
    await press("남은 ", { exact: false }); // 원문 '남은 5개 모두 아니요'
    await p.waitForTimeout(800); // 줄이 하나씩 나타나는 움직임이 끝난 뒤 잰다
    const d2 = await checkDesign("안전 문항");
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-15-safety.png`, fullPage: true });
    await next();
    return `${dz} / ${dS} / ${d2}`;
  });
}

const SIZES = [
  { name: "휴대폰", key: "mobile", w: 390, h: 844, mobile: true },
  { name: "PC", key: "pc", w: 1440, h: 900, mobile: false },
];

/** 몸 그림 조각 위 한 점 (화면 좌표) — 조각 자르기 다각형 안을 훑어 그 점에서 실제로 맞는 것(elementFromPoint)이 그 조각인 곳. 없으면 null (#132) */
const partPoint = (k) => ev((k) => {
  const g = document.querySelector(`main svg.fig [data-part="${k}"]`);
  if (!g) return null;
  g.ownerSVGElement.scrollIntoView({ block: "center" });
  const id = g.querySelector("path").getAttribute("clip-path").match(/#([^)]+)\)/)[1];
  const pts = [...document.getElementById(id).querySelectorAll("polygon")].flatMap((pg) => pg.getAttribute("points").trim().split(/\s+/).map((q) => q.split(",").map(Number)));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.max(0, Math.min(...ys)), Math.min(490, Math.max(...ys))];
  const m = g.ownerSVGElement.getScreenCTM();
  const cand = [];
  for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) cand.push([x0 + ((x1 - x0) * i) / 20, y0 + ((y1 - y0) * j) / 20]);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  cand.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
  for (const [x, y] of cand) {
    const pt = new DOMPoint(x, y).matrixTransform(m);
    if (document.elementFromPoint(pt.x, pt.y)?.closest("[data-part]")?.getAttribute("data-part") === k) return { x: pt.x, y: pt.y };
  }
  return null;
}, k);
/** 조각을 손가락(마우스)으로 누른다 — 장식 층이 가로채면 실패 */
const tapPart = async (k) => {
  const pt = await partPoint(k);
  if (!pt) throw new Error(`조각 ${k}을(를) 누를 곳이 없어요 (다른 층이 가로챔)`);
  await p.mouse.click(pt.x, pt.y, { label: `${k} 조각 누르기` });
};

// ── 고민 분야로 시작 (#111) 도우미 ──
const sentAnswers = () => ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.sent") || "{}"))[0]?.answers);
/** 분야 추가 확인을 끝까지 넘긴다 — 칸 뒤의 번호 질문까지 화면 높이에 맞게 여러 화면으로 나뉜다 (사용자 결정 2026-12-18 · 2026-12-21). 화면마다 재고 찍는다. 질문은 답하지 않아도 넘어간다 */
const goalPages = async (S, goal) => {
  const now = () => ev(() => ["h1", ".check-eyebrow", ".check-sub", ".check-gsteps", ".check-body"].map((s) => document.querySelector("main " + s)?.textContent).join("|"));
  const seen = [];
  while ((await h1()) === goal) {
    seen.push(await checkDesign(`분야 추가 확인 ${seen.length + 1}`));
    await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-2-chk-${seen.length}.png`, fullPage: true });
    if (seen.length > 8) throw new Error("분야 추가 확인이 끝나지 않아요");
    const before = await now();
    await next();
    await p.waitForFunction((b) => ["h1", ".check-eyebrow", ".check-sub", ".check-gsteps", ".check-body"].map((s) => document.querySelector("main " + s)?.textContent).join("|") !== b, before, { timeout: 5000 });
  }
  return `${seen.length}화면 · ${seen.at(-1)}`;
};
/** 고른 증상 자세히 — 한 증상 한 화면 (사용자 결정 2026-12-21): 언제부터 · 며칠 · 얼마나를 한 화면에서 누르고 [다음] */
const deepPath = async (since, days, sev) => {
  await press(since);
  await press(days);
  await press(sev);
  await next();
};
/** 생리 · 임신 · 수유 한 화면: 생리 양 → 생리 자세히 창 → 임신 질문 n개 모두 아니요 → 확인 → 보내기 → 홈 '체크를 보냈어요' */
async function periodAndSend(S, pregQs) {
  await waitH1("생리 · 임신 · 수유");
  const d0 = await checkDesign("생리 · 임신 · 수유");
  if (!(await nextBtn()).disabled) throw new Error("답 없이 다음이 열려 있어요");
  await press("보통");
  await p.waitForSelector(".ui-sheet--drawer", { timeout: 5000 });
  const ds = await checkDesign("생리 자세히 창");
  await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-6-mens-sheet.png` });
  const inSheet = (t) => p.click(`.ui-sheet button:has-text("${t}")`, { label: t });
  for (const t of ["모름", "선홍색", "없음", "확인"]) await inSheet(t);
  await p.waitForFunction(() => !document.querySelector(".ui-sheet"), null, { timeout: 5000 });
  const more = await ev(() => document.querySelector("main .check-mens-more-state")?.textContent);
  if (more !== "입력 완료") throw new Error("생리 자세히 줄: " + more);
  const n = await ev(() => document.querySelectorAll("main .check-safe-row").length);
  if (n !== pregQs) throw new Error(`임신 질문 ${n}개`);
  if (!(await nextBtn()).disabled) throw new Error("임신 답 없이 다음이 열려 있어요");
  await press(`아래 ${pregQs}개 모두 아니요`);
  await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-7-period.png`, fullPage: true });
  await next();
  await waitH1("마지막으로 확인해 주세요");
  const d1 = await checkDesign("확인(분야)");
  await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-8-review.png`, fullPage: true });
  await next();
  await waitH1("체크를 보냈어요."); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21) → 홈으로
  await p.click('main a:has-text("처음 화면으로")');
  await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "sent", null, { timeout: 15000 });
  return `${d0} / ${ds} / ${d1}`;
}

try {
  // ── 휴대폰: 불편한 곳으로 시작 끝까지 ──
  if (run("mobile")) {
    const S = SIZES[0];
    await device(S.w, S.h, S.mobile);
    await bookAndApprove(S, "required");
    await basics(S, { consent: false });
    await step(`${S.name}: 몸 그림 — 건너뛸 수 없고, 부위 2곳 고름`, async () => {
      const b = await nextBtn();
      if (!b.disabled || !b.hint.includes("불편한 곳 없어요")) throw new Error(JSON.stringify(b));
      const regions = await ev(() => document.querySelectorAll("main .check-fig-rows .check-fig-row").length);
      if (regions !== 7) throw new Error(`부위 ${regions}개`);
      // 원문 목각인형 SVG (#132): 조각 12개가 단추(tabindex · 이름 · 눌림) — 조각을 누르면 그 부위를 고른다
      const parts = await ev(() => [...document.querySelectorAll('main svg.fig [role="button"]')].map((g) => `${g.getAttribute("aria-label")}|${g.tabIndex}|${g.getAttribute("aria-pressed")}`));
      if (parts.length !== 12 || parts[0] !== "머리 頭|0|false") throw new Error("몸 그림 조각: " + parts.join(","));
      // 작은 조각(얼굴)을 손가락으로 눌러 고르고 → 다시 눌러 끄고 → 키보드(Enter)로 다시 고른다
      await tapPart("face");
      await p.waitForFunction(() => document.querySelector('main svg.fig [data-part="head"]')?.getAttribute("aria-pressed") === "true", null, { timeout: 5000 });
      await tapPart("face");
      await p.waitForFunction(() => document.querySelector('main svg.fig [data-part="head"]')?.getAttribute("aria-pressed") === "false", null, { timeout: 5000 });
      await p.press('main svg.fig [data-part="face"]', "Enter");
      await p.waitForFunction(() => document.querySelector('main svg.fig [data-part="head"]')?.getAttribute("aria-pressed") === "true", null, { timeout: 5000 });
      // 고른 조각: 고른 색(--fig-picked) · 청록 선 2.4 (사용자 결정 2026-12-21 '고른 색이 보이게') · 키보드 초점: 그 조각만 밝게. 색은 토큰 값과 견준다
      await p.waitForTimeout(400); // 색 바뀜(--motion-duration)이 끝난 뒤
      const c = await ev(() => {
        const fig = document.querySelector("main svg.fig"), t = document.createElement("i"); fig.parentElement.append(t);
        const raw = getComputedStyle(fig), tok = (n) => { t.style.color = raw.getPropertyValue(n).trim(); return getComputedStyle(t).color; };
        const of = (k) => { const s = getComputedStyle(fig.querySelector(`[data-part="${k}"] path`)); return [s.fill, s.stroke, s.strokeWidth]; };
        const o = { head: of("head"), face: of("face"), chest: of("chest"), picked: tok("--fig-picked"), accent: tok("--color-accent"), focus: tok("--color-focus"), bg: tok("--color-bg") };
        t.remove(); return o;
      });
      if (c.head.join("|") !== `${c.picked}|${c.accent}|2.4px` || c.picked === c.bg) throw new Error("고른 조각 색: " + JSON.stringify(c));
      if (c.face[0] !== c.focus || c.chest[0] === c.focus) throw new Error("초점 조각 색: " + JSON.stringify(c));
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-4a-focus.png` });
      await press("마음", { exact: false });
      const pressed = await ev(() => [...document.querySelectorAll("main .check-fig-row[aria-pressed=true]")].map((e) => (e.querySelector(".ui-chip-mark svg") ? "✓" : "없음")).join(""));
      if (pressed !== "✓✓") throw new Error("고른 표시(✓)가 없어요: " + pressed);
      const foot = (await nextBtn()).text;
      if (foot !== "2곳 고름 · 증상 고르기") throw new Error("아래 단추: " + foot);
      const dz = await checkDesign("몸 그림");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-4-body.png`, fullPage: true });
      await next();
      await waitSub("머리 · 얼굴");
      return `부위 7개 · ${dz}`;
    });
    await step(`${S.name}: 부위 안 증상 고르기 → 두통 언제부터 · 며칠 · 강도 (답해야 다음)`, async () => {
      // 묶음은 그 자리에서 펼쳐지고 찾기 칸은 남는다 · 한 번에 한 묶음만 (사용자 결정 2026-12-21)
      const groups = () => ev(() => [...document.querySelectorAll("main details.check-group")].map((e) => (e.open ? 1 : 0)).join(""));
      for (const [n, want] of [[1, "01"], [0, "10"]]) {
        await p.click(`main details.check-group > summary >> nth=${n}`, { label: "묶음 펼치기" });
        await p.waitForFunction((w) => [...document.querySelectorAll("main details.check-group")].map((e) => (e.open ? 1 : 0)).join("") === w, want, { timeout: 5000 }).catch(async () => { throw new Error(`펼친 묶음 ${await groups()} — 기대 ${want}`); });
        await p.waitForSelector('main input[type="search"]', { state: "visible", timeout: 5000 });
      }
      const dOpen = await checkDesign("부위(묶음 펼침)");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-5a-group.png`, fullPage: true });
      await press("두통");
      await p.click("main details.check-group[open] > summary", { label: "묶음 접기" });
      await p.waitForFunction(() => !document.querySelector("main details.check-group[open]"), null, { timeout: 5000 });
      // 바로 진료 상자는 원문대로 없다 (사용자 결정(2026-12-30)) · 그 밖에 · 직접 쓰기
      if (await ev(() => /병원 진료가 먼저/.test(document.querySelector("main").textContent))) throw new Error("바로 진료 상자가 보여요");
      await press("+ 목록에 없는 증상 적기"); // 직접 쓰기는 접혀 있다 (사용자 결정 2026-12-21)
      await p.fill('main input[maxlength="200"]', "눈이 자주 시려요");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-5b-etc.png`, fullPage: true });
      const dEtc = await checkDesign("부위(직접 쓰기)");
      const dz = await checkDesign("증상 고르기");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-5-region.png`, fullPage: true });
      await next();
      await waitSub("두통");
      // 한 화면에 언제부터 · 며칠 · 얼마나 — 며칠 · 강도는 답해야 다음, 언제부터는 막지 않는다 (원문 must :55979)
      if ((await nextBtn()).disabled !== true) throw new Error("며칠 · 강도 답 없이 다음이 열려 있어요");
      await press("3~4일");
      await press("7");
      if ((await nextBtn()).disabled) throw new Error("언제부터가 다음을 막아요");
      await press("1달 안");
      const d2 = await checkDesign("증상 자세히 한 화면");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-6-deep.png`, fullPage: true });
      await next();
      await waitSub("마음");
      return `묶음 펼침 ${dOpen} / ${dz} / 직접 쓰기 ${dEtc} / 증상 자세히 ${d2}`;
    });
    await step(`${S.name}: 중간에 새로 고침해도 이어서 한다`, async () => {
      await press("잠들기 어려움");
      await next();
      await waitSub("잠들기 어려움");
      await press("1년 넘게");
      await p.reload({ timeout: 30000 });
      await waitSub("잠들기 어려움");
      const kept = await ev(() => [...document.querySelectorAll("main button[aria-pressed=true]")].map((b) => b.textContent.replace("✓", "")).join(","));
      if (!kept.includes("1년 넘게")) throw new Error("이어서 한 답: " + kept);
      return `${await h1()} · ${kept}`;
    });
    await step(`${S.name}: 부위를 다 마치면 '다른 부위는 어떠세요?' — 답한 조각 강도 색 · 자주 놓치는 것 · 더 없어요`, async () => {
      await press("매일");
      await press("9");
      await next();
      await p.waitForFunction(() => document.querySelector("main .check-more-title")?.textContent === "다른 부위는 어떠세요?", null, { timeout: 10000 });
      const head = await ev(() => document.querySelector('main svg.fig [data-part="head"]')?.getAttribute("aria-label"));
      if (head !== "머리 頭 · 가장 센 7") throw new Error("답한 조각: " + head);
      const rows = await ev(() => [...document.querySelectorAll("main .check-fig-row-done")].map((e) => e.textContent).join(","));
      if (rows !== "1가지 답함,1가지 답함") throw new Error("답한 부위: " + rows);
      const miss = await ev(() => [...document.querySelectorAll("main .check-miss-chip")].map((e) => e.textContent).join(","));
      if (miss !== "잠,대변,추위 · 더위,소변") throw new Error("자주 놓치는 것(남자): " + miss);
      if ((await nextBtn()).text !== "더 없어요 · 다음") throw new Error("아래 단추: " + (await nextBtn()).text);
      const dz = await checkDesign("다른 부위");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-6b-more.png`, fullPage: true });
      // 강도 색 칠한 조각(머리)을 손가락으로 누르면 답이 남은 채 고치러 들어가고, 끝까지 가면 다시 이 화면
      await tapPart("head");
      await waitSub("머리 · 얼굴");
      for (let i = 0; i < 2; i++) { await next(); await p.waitForTimeout(200); } // 부위 → 증상 자세히 한 화면
      await p.waitForFunction(() => document.querySelector("main .check-more-title")?.textContent === "다른 부위는 어떠세요?", null, { timeout: 10000 });
      const kept = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.drafts") || "{}"))[0]?.body?.picks?.["0.0.0"]);
      if (kept?.intensity !== 7 || kept?.days !== 2) throw new Error("고치러 다녀온 뒤 답: " + JSON.stringify(kept));
      // 새 부위를 고르면 'n곳 더 고름' + '없어요 · 몸 그림 확인' (새로 고른 부위는 빼고 넘어간다)
      await press("팔 · 손");
      if ((await nextBtn()).text !== "1곳 더 고름 · 증상 고르기") throw new Error("아래 단추: " + (await nextBtn()).text);
      const dAdd = await checkDesign("다른 부위 · 새로 고름");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-6c-more-add.png`, fullPage: true });
      await press("없어요 · 몸 그림 확인"); // 원문 b81None: 고른 부위는 남긴 채 넘어간다
      return `${dz} / ${dAdd}`;
    });
    await step(`${S.name}: (#134) 1순위에서 [이전] → 몸 그림 확인 '이렇게 보낼게요' — 강도 색 그림 · 부위 줄(막대 = 강도 색) · 범례 · 확인 칸 2개 · 진행 칸은 1순위 바로 앞`, async () => {
      await waitH1("가장 불편한 것 하나");
      const before = await ev(() => document.querySelector('main [role="progressbar"]')?.getAttribute("aria-valuetext") || "");
      await press("이전"); // 원문 아래 띠 '이전 / 다음' (#135)
      await p.waitForFunction(() => document.querySelector("main .check-more-title")?.textContent === "이렇게 보낼게요", null, { timeout: 10000 });
      const v = await ev(() => ({
        count: document.querySelector('main [role="progressbar"]')?.getAttribute("aria-valuetext") || "",
        rows: [...document.querySelectorAll("main .check-map-row")].map((e) => e.getAttribute("aria-label")),
        sw: [...document.querySelectorAll("main .check-legend-sw i")].map((e) => getComputedStyle(e).backgroundColor),
        bars: [...document.querySelectorAll("main .check-map-row")].map((e) => [Number(e.querySelector(".check-map-v")?.textContent), getComputedStyle(e.querySelector(".check-map-trk i")).backgroundColor]),
        checks: [...document.querySelectorAll("main .ui-check-label")].map((e) => e.textContent.trim()),
        done: document.querySelector("main .check-map-done")?.textContent || "",
        head: document.querySelector('main svg.fig [data-part="head"]')?.getAttribute("aria-label"),
      }));
      // 원문 posN: 1순위 고민은 제 칸 — 몸 그림 확인은 그 바로 앞 번호, N은 그대로
      const num = (t) => (t.match(/(\d+) \/ (\d+)/) || []).slice(1).map(Number);
      const [bn, bN] = num(before), [mn, mN] = num(v.count);
      if (mN !== bN || mn !== bn - 1) throw new Error(`진행 칸: ${before} → ${v.count}`);
      if (!v.bars.length || v.bars.some(([n, c]) => c !== v.sw[n - 1])) throw new Error("막대 색 ≠ 강도 색: " + JSON.stringify(v.bars));
      if (v.rows.length < 2 || !v.rows.some((r) => /가장 센 값 \d+ · 눌러서 답 고치기$/.test(r))) throw new Error("부위 줄: " + JSON.stringify(v.rows));
      if (v.sw.length !== 10 || new Set(v.sw).size !== 10) throw new Error("범례 10칸: " + JSON.stringify(v.sw));
      if (v.checks.join(",") !== "표시된 부위와 답이 맞아요,진단이 아닌 상담 참고임을 확인했어요") throw new Error("확인 칸: " + JSON.stringify(v.checks));
      if (v.done !== "확인했어요 · 아래 ‘다음’을 눌러 주세요") throw new Error("마친 확인: " + v.done);
      if (!/^머리 頭 · 가장 센 \d+$/.test(v.head || "")) throw new Error("강도 색 조각: " + v.head);
      const dz = await checkDesign("몸 그림 확인");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-6d-map.png`, fullPage: true });
      await next();
      await waitH1("가장 불편한 것 하나");
      return `${v.count} · 줄 ${v.rows.length} · ${dz}`;
    });
    await step(`${S.name}: 1순위 고민(값 = 몸 그림 강도) → 확인 → 보내기 → 홈 '체크를 보냈어요'`, async () => {
      await waitH1("가장 불편한 것 하나");
      if (!(await nextBtn()).disabled) throw new Error("고르지 않고 다음이 열려 있어요");
      await press("잠들기 어려움", { exact: false });
      await p.waitForSelector('main .check-pri .check-map-row[aria-pressed="true"][aria-label^="잠들기 어려움"]', { state: "visible", timeout: 5000 }); // 원문 ik-pri 막대 줄
      const dz = await checkDesign("1순위 고민");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-7-pri.png`, fullPage: true });
      await next();
      return dz;
    });
    await healthTail(S, "usual");
    await step(`${S.name}: 확인 → 보내기 → 홈 '체크를 보냈어요' · 핵심 18문항 · 불편 합계 · 안전 답`, async () => {
      await waitH1("마지막으로 확인해 주세요");
      if (await ev(() => /바로 진료가 먼저/.test(document.querySelector("main").textContent))) throw new Error("확인 화면에 바로 진료 안내가 보여요"); // 원문대로 숨김 (사용자 결정(2026-12-30))
      const dz = "";
      const d2 = await checkDesign("확인");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-8-review.png`, fullPage: true });
      await next();
      await waitH1("체크를 보냈어요."); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21) → 홈으로
  await p.click('main a:has-text("처음 화면으로")');
  await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "sent", null, { timeout: 15000 });
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-9-sent.png`, fullPage: true });
      const sent = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.sent") || "{}"))[0]?.answers?.priority);
      if (!sent || sent.id !== "6.1.0" || sent.value !== 9) throw new Error("보낸 1순위: " + JSON.stringify(sent));
      const all = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.sent") || "{}"))[0]?.answers);
      if (all.core?.sum !== 4 || all.core?.scores?.K05 !== 4) throw new Error("핵심 18문항 · 불편 합계: " + JSON.stringify(all.core));
      if ((all.body.urgent || []).length !== 0 || all.body.etc?.["0"] !== "눈이 자주 시려요") throw new Error("위험 신호 · 직접 쓰기: " + JSON.stringify(all.body));
      if (all.life?.sleepH5 !== 4 || all.life?.caf !== 1) throw new Error("시계로 채운 생활: " + JSON.stringify(all.life));
      if (Object.keys(all.health?.safety || {}).length !== 6) throw new Error("안전 답: " + JSON.stringify(all.health));
      return `${dz} / ${d2} · 보낸 1순위 ${JSON.stringify(sent)} · 합계 ${all.core.sum} · 안전 ${Object.keys(all.health.safety).length}문항 · 홈 ${await checkDesign("보낸 홈")}`;
    });
  }

  // ── PC: 가운데 한 칸 · 불편한 곳 없어요 · 내 정보 선택 동의 ──
  if (run("pc")) {
    const S = SIZES[1];
    await device(S.w, S.h, S.mobile);
    await bookAndApprove(S, "required");
    await basics(S, { consent: false });
    await step(`${S.name}: 체크는 가운데 한 칸`, async () => {
      const r = await ev(() => {
        const c = document.querySelector("main .check").getBoundingClientRect(), m = document.querySelector("main").getBoundingClientRect();
        return { w: Math.round(c.width), center: Math.round(c.left + c.width / 2), mainCenter: Math.round(m.left + m.width / 2) };
      });
      if (r.w > 560 || Math.abs(r.center - r.mainCenter) > 2) throw new Error(JSON.stringify(r));
      return `폭 ${r.w}px · 가운데 ${r.center} = ${r.mainCenter}`;
    });
    await step(`${S.name}: '불편한 곳 없어요' → 따로 저장 → 확인 → 보내기`, async () => {
      await press("불편한 곳 없어요");
      const dz = await checkDesign("몸 그림 PC");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-4-body-none.png`, fullPage: true });
      await next();
      return dz;
    });
    await healthTail(S, "touch");
    await step(`${S.name}: 확인 → 보내기`, async () => {
      const dz = "";
      await waitH1("마지막으로 확인해 주세요");
      const draft = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.drafts") || "{}"))[0]?.body);
      if (!draft?.none) throw new Error("없어요가 저장되지 않음 " + JSON.stringify(draft));
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-8-review.png`, fullPage: true });
      await next();
      await waitH1("체크를 보냈어요."); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21) → 홈으로
  await p.click('main a:has-text("처음 화면으로")');
  await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "sent", null, { timeout: 15000 });
      return `${dz} · 저장 ${JSON.stringify(draft)}`;
    });
    await step(`${S.name}: 내 정보 '앱 동의' 한 줄 → 동의 화면에서 선택 동의(광고성 정보) 스위치 켜기`, async () => {
      await p.goto(APP + "/me", { timeout: 30000 }); // 주소로 연다 (탭 '내 정보'도 있다, #122)
      await waitH1("내 정보");
      // 내 정보에는 '앱 동의' 한 줄만 → 동의 화면(/me/consent)에서 선택 동의 스위치를 켠다
      await p.click(tid("consent-row"), { label: "앱 동의" });
      await waitH1("앱 동의");
      await p.click('loc=role:switch[name="광고성 정보 받기"]', { label: "광고성 정보 받기" });
      await p.waitForSelector("text=광고성 정보 받기: 동의로 바꿨어요", { state: "visible", timeout: 5000 });
      const mkt = await ev(() => JSON.parse(localStorage.getItem("pharmacy-web:link.consent")).opt.mkt);
      if (mkt !== true) throw new Error("저장 안 됨");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-10-me.png`, fullPage: true });
      return await checkDesign("앱 동의");
    });
  }
  // ── 고민 분야로 시작 (#111) 휴대폰: 여자 · 소화 — 끝까지 ──
  if (run("goal-mobile")) {
    const S = SIZES[0];
    await device(S.w, S.h, S.mobile);
    await bookAndApprove(S, "required");
    await basics(S, { consent: false, sex: "여자", start: "상담하고 싶은 분야는?" });
    await step(`${S.name}(분야): 분야 카드 6칸 · 짧은 예 한 줄(원문 EX :59140) → 소화·숙취`, async () => {
      const b = await nextBtn();
      if (!b.disabled) throw new Error("분야를 안 골랐는데 다음이 열려 있어요");
      const r = await ev(() => [...document.querySelectorAll("main .check-goal-grid .check-choice")].map((e) => ({ t: e.querySelector(".check-choice-title")?.textContent, ex: e.querySelector(".check-choice-desc")?.textContent || "" })));
      if (r.length !== 6 || r.some((x) => x.ex.split(" · ").length !== 3)) throw new Error("카드: " + JSON.stringify(r));
      const dz = await checkDesign("분야 카드");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-1-cards.png`, fullPage: true });
      await press("소화·숙취", { exact: false });
      await next();
      await waitH1("분야 추가 확인"); // 본문에 '[분야]' (원문 ik-chk · 사용자 결정(2026-12-30))
      return `${r.map((x) => x.t).join(" · ")} / ${dz}`;
    });
    await step(`${S.name}(분야): 분야 체크 — 칸 · '어느 쪽이에요?' → 고른 증상 자세히 둘`, async () => {
      await press("식후 더부룩함");
      await press("트림·신물이 올라옴"); // 갈래 칸은 체크하면 '어느 쪽이에요?'가 열린다 (원문 g06 꼴 · 사용자 결정 2026-12-18)
      await press("신물");
      const dz = await goalPages(S, "분야 추가 확인");
      await waitH1("고른 증상 자세히");
      await waitSub("식후 더부룩함");
      await deepPath("1달 안", "3~4일", "4");
      await waitSub("신물이 올라옴");
      await deepPath("1주 안", "매일", "8");
      await waitH1("그 밖에 불편한 곳");
      return dz;
    });
    await step(`${S.name}(분야): 그 밖에 불편한 곳에 분야 체크 증상이 표시 → '더 이상 없어요' → 1순위`, async () => {
      // 원문 v1.5 preMap: '앞에서 답한 불편 n개' + 부위마다 가장 센 것 · 그 부위 조각에 색 (#132)
      const row = await ev(() => document.querySelector("main .check-pre")?.textContent || "");
      if (!row.includes("앞에서 답한 불편 2개") || !row.includes("가슴 · 배 · 트림·신물이 올라옴 · 8/10")) throw new Error("표시 없음: " + row);
      const tint = await ev(() => getComputedStyle(document.querySelector('main svg.fig [data-part="belly"] path')).fill);
      if (tint !== "rgb(229, 83, 61)") throw new Error("분야 체크 답 색: " + tint);
      await press("더 이상 불편한 곳이 없어요", { exact: false });
      const dz = await checkDesign("그 밖에 불편한 곳");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-3-body.png`, fullPage: true });
      await next();
      await waitH1("가장 불편한 것 하나");
      await press("신물이 올라옴", { exact: false });
      await next();
      return `${row} / ${dz}`;
    });
    await healthTail(S, "usual");
    await step(`${S.name}(분야): 소화는 추가 안전 확인 없음 → 생리 양 → 임신 5문항 → 확인 → 보내기`, async () => {
      const r = await periodAndSend(S, 5);
      const a = await sentAnswers();
      if (a?.goal !== "소화" || a.mens !== 2 || !a.body.picks["2.3.3"]?.fromGoalCheck || a.priority?.value !== 8) throw new Error("보낸 답: " + JSON.stringify(a));
      return `${r} · 보낸 분야 ${a.goal} · 증상 ${Object.keys(a.body.picks).join(",")}`;
    });
  }

  // ── 고민 분야로 시작 (#111) PC: 여자 · 다이어트 — 추가 안전 확인(먹고 토함) ──
  if (run("goal-pc")) {
    const S = SIZES[1];
    await device(S.w, S.h, S.mobile);
    await bookAndApprove(S, "required");
    await basics(S, { consent: false, sex: "여자", start: "상담하고 싶은 분야는?" });
    await step(`${S.name}(분야): 다이어트 → 분야 체크(체크만 하는 칸 포함) → 자세히 → 그 밖에`, async () => {
      await press("다이어트", { exact: false });
      await next();
      await waitH1("분야 추가 확인");
      await press("체중이 잘 늘어남");
      await press("살이 단단하지 않고 처지는 편");
      const dz = await goalPages(S, "분야 추가 확인");
      await waitSub("체중이 잘 늘어남");
      await deepPath("1년 넘게", "매일", "5");
      await waitH1("그 밖에 불편한 곳");
      await press("더 이상 불편한 곳이 없어요", { exact: false });
      await next();
      return dz;
    });
    await healthTail(S, "touch");
    await step(`${S.name}(분야): 추가 안전 확인(먹고 토함) → 생리 · 임신 → 보내기`, async () => {
      await waitH1("추가 안전 확인");
      if (!(await nextBtn()).disabled) throw new Error("답 없이 다음이 열려 있어요");
      const q = await ev(() => document.querySelector("main .check-extra-q")?.textContent || "");
      if (!q.startsWith("먹고 나서 일부러 토하거나")) throw new Error("질문: " + q);
      await press("아니요");
      const dz = await checkDesign("추가 안전 확인");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-goal-5-extra.png`, fullPage: true });
      await next();
      const r = await periodAndSend(S, 5);
      const a = await sentAnswers();
      if (a?.goal !== "다이어트" || a.extra?.purge !== 0 || !a.chk.includes("dt.soft") || !a.body.picks["6.7.0"]?.fromGoalCheck) throw new Error("보낸 답: " + JSON.stringify(a));
      return `${dz} / ${r} · 보낸 칸 ${a.chk.join(",")}`;
    });
  }

  // ── 다른 분이 방문할 거예요 (#130) 휴대폰: 이름 · 번호('-' 저절로) → 사전 체크 전달하기 → 예약자가 그분으로 → 보낸 뒤 → 앱 홈 잠긴 칸 ──
  if (run("other")) {
    const S = SIZES[0];
    await device(S.w, S.h, S.mobile);
    await bookAndApprove(S, "required");
    await step(`${S.name}(다른 분): 카드 → 칸이 카드 바로 아래 · [다음]이 '사전 체크 전달하기'(막힘) → 번호 치면 '-'`, async () => {
      await p.click(`a${tid("check-card")}`, { label: "체크 시작하기" });
      await waitH1("누가 상담받으세요?");
      await press("다른 분이 방문할 거예요", { exact: false });
      const under = await ev(() => document.querySelector("main .who-card[aria-pressed='true']")?.nextElementSibling?.className || "");
      if (under !== "who-form") throw new Error("칸 자리: " + under);
      const b0 = await nextBtn();
      if (b0.text !== "사전 체크 전달하기" || !b0.disabled || b0.hint !== "이름과 휴대폰 번호(010으로 시작)를 넣어 주세요") throw new Error("아래 단추 " + JSON.stringify(b0));
      await p.fill("loc=role:textbox[name='방문하실 분 이름']", "이민수");
      // 번호는 한 글자씩 친다 (치는 동안 '-'가 들어가는지)
      await ev(() => document.querySelector("main .who-form input[inputmode='numeric']").scrollIntoView({ block: "center" })); // 사람처럼: 아래 띠에 가린 칸은 올려서 누른다
      await p.click("loc=role:textbox[name='방문하실 분 휴대폰 번호']", { label: "방문하실 분 휴대폰 번호" });
      await p.keyboard.type("0109876543");
      const v10 = await ev(() => document.querySelector("main input[inputmode='numeric']").value);
      await p.keyboard.type("2");
      const v11 = await ev(() => document.querySelector("main input[inputmode='numeric']").value);
      if (v10 !== "010-987-6543" || v11 !== "010-9876-5432") throw new Error(`번호 ${v10} · ${v11}`);
      const b1 = await nextBtn();
      if (b1.disabled) throw new Error("다 넣었는데 막힘 " + JSON.stringify(b1));
      const dz = await checkDesign("다른 분 칸");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-other-1-form.png`, fullPage: true });
      return `${v10} → ${v11} · ${dz}`;
    });
    await step(`${S.name}(다른 분): [사전 체크 전달하기] → 보낸 뒤 화면 · 예약자 바뀜 → 앱 홈으로 → 잠긴 칸`, async () => {
      await next();
      await p.waitForSelector("text=✓ 사전 체크를 보냈어요", { state: "visible", timeout: 10000 });
      const b = await nextBtn();
      if (!b.disabled || b.hint !== "보냈어요 · ‘앱 홈으로’를 눌러 주세요") throw new Error("보낸 뒤 [다음] " + JSON.stringify(b));
      const list = await ev(() => JSON.parse(localStorage.getItem("pharmacy-web:booking.list") || "[]"));
      if (!list.some((x) => x.target === "다른 분" && x.name === "이민수" && x.phone === "01098765432")) throw new Error("예약 " + JSON.stringify(list));
      const dz = await checkDesign("보낸 뒤");
      await p.screenshot({ path: `${SHOTS}/check-${S.key}-other-2-sent.png`, fullPage: true });
      // 다시 열어도 보낸 뒤 화면 그대로 (원문 :23952-23957 · :23970)
      await p.reload({ timeout: 30000 });
      await p.waitForSelector("text=✓ 사전 체크를 보냈어요", { state: "visible", timeout: 10000 });
      const b2 = await nextBtn();
      if (!b2.disabled || b2.hint !== "보냈어요 · ‘앱 홈으로’를 눌러 주세요") throw new Error("다시 연 뒤 [다음] " + JSON.stringify(b2));
      await press("앱 홈으로", { kind: "link" });
      await p.waitForFunction(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "locked", null, { timeout: 10000 });
      const why = await ev(() => document.querySelector('[data-testid="check-card"]')?.textContent || "");
      if (!why.includes("이민수 님 휴대폰에서 앱을 연결하면")) throw new Error("잠긴 칸 " + why);
      return dz;
    });
  }
} finally {
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
