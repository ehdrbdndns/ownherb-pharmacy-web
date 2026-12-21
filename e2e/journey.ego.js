// ego-browser e2e: 전체 여정 + 접근성 실측 (티켓 #118). 시연 페이지(두 번째 탭 /demo)로 2 · 6단계를 끝까지 간다.
//   (#120 · #123 · #124 · #126 · #127) 앱 시작 → 시연 페이지 '네이버 예약 들어옴'(이름 · 번호) → [알림톡 링크 열기] 주소(/r/예약코드) → 앱 시작 → 이름 · 번호(인증번호 없음) → 앱 동의(본인: 필수 3 · 아이 예약: 전체 동의) → '상담까지 n일' · 체크 칸 열림
//   2단계 상담 전 체크 → 보내기 (불편한 곳으로 시작 · 고민 분야로 시작 두 갈래, 맨 앞 '누가 상담받으세요?'(#130)에서 아이를 고르면 아이 이름 → '만 14세 미만' → 보호자 동의(휴대폰 요청 → 시연 페이지 동의 · 곁에서 동의))
//   6단계 시연 페이지 '수령 완료'(14일치) → 2일 넘김 = 3일째 첫 반응 점검: 새 증상 '검은 변' → 안전 신호 119 · 경보 → 시연 페이지 '연락 완료' → 경보 사라짐
//         → 한약사에게 묻기 → 시연 페이지 '답 넣기' → 답 읽음 → 9일 넘김 = 12일째 '이어서 받기'(받을게요 · 맞춤 한약 이어서 받기 = 네이버 예약 새 탭)
//         → 9일 넘김 = 21일째 다 드신 뒤 점검 → (홈 알림 카드 없음) → 내 경과 리포트
//   실행 5번: 휴대폰 · PC × 글자 보통, 휴대폰 · PC × 글자 크게(앱 연결 뒤 내 정보 '글자 크게 보기' — 앱 시작 · 연결 · 동의는 보통 크기로 잼), PC 키보드만(Tab · Shift+Tab · Enter · Space · 글자 입력)
//   화면이 바뀔 때마다 고객 탭을 잰다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 대비 ≥ 4.5 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 가로 넘침 없음 · 끝없이 도는 애니메이션 0
//   키보드 실행은 멈춘 곳마다 포커스 표시(:focus-visible + 외곽선 2px 이상)와 고정 띠(아래 탭 · [다음] 띠)에 가리지 않는지도 잰다.
// 실행: e2e/run-e2e.sh journey   (다른 worktree가 5180을 쓰면 APP=http://localhost:51xx)
//       일부 실행만: JOURNEY_RUNS=mobile,pc-keyboard e2e/run-e2e.sh journey   (키: mobile · pc · mobile-large · pc-large · pc-keyboard)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://localhost:5180";
const SHOTS = CFG.shots || "/tmp";

const RUNS = [
  { key: "mobile", name: "휴대폰", w: 390, h: 844, mobile: true, who: "self", start: "body" },
  { key: "pc", name: "PC", w: 1440, h: 900, mobile: false, who: "kid", guardian: "phone", start: "goal" },
  { key: "mobile-large", name: "휴대폰 · 글자 크게", w: 390, h: 844, mobile: true, large: true, who: "kid", guardian: "here", start: "goal" },
  { key: "pc-large", name: "PC · 글자 크게", w: 1440, h: 900, mobile: false, large: true, who: "self", start: "body" },
  { key: "pc-keyboard", name: "PC · 키보드만", w: 1440, h: 900, mobile: false, kb: true, who: "kid", guardian: "phone", start: "body" },
];
const want = (CFG.runs || "").split(",").map((s) => s.trim()).filter(Boolean);
const runs = want.length ? RUNS.filter((r) => want.includes(r.key)) : RUNS;

const task = await taskSpace(`pharmacy-web e2e journey ${Date.now()}`);
const p = (await task.pages())[0] ?? (await task.newPage());
// 시연 조정 페이지 — 같은 작업 공간의 두 번째 탭(d). 고객 화면 위에는 시연 판이 없다 (2026-12-15). 여기서 누르면 고객 탭(p)이 새로 고침 없이 바뀐다.
// 시연 페이지는 내부용이라 키보드만 실행에서도 그냥 누르고, 재지 않는다
const d = await task.newPage();
await d.goto(APP + "/demo", { timeout: 30000 });
const log = [];
let failed = false;
let R; // 지금 실행
const ev = (fn, a = null) => p.evaluate(fn, a);
const tid = (id) => `[data-testid="${id}"]`;
const device = async (w, h, mobile) => {
  await p.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, mobile });
  await p.cdp("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
};
const h1 = () => ev(() => document.querySelector("main h1")?.textContent || "");
const title = async () => (await h1()).replace(/^아이: /, "");
const mainText = () => ev(() => document.querySelector("main")?.textContent.replace(/\s+/g, " ") || "");
const waitFn = (fn, arg, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms });
const waitH1 = (t) => waitFn((t) => document.querySelector("main h1")?.textContent === t, t);
const waitText = (t, ms) => waitFn((t) => (document.querySelector("main")?.textContent || "").replace(/\s+/g, " ").includes(t), t, ms);
const waitSel = (s) => p.waitForSelector(s, { state: "visible", timeout: 15000 });
const shot = (name) => p.screenshot({ path: `${SHOTS}/journey-${R.key}-${name}.png`, fullPage: true }).catch(() => {});

/** 한 단계. 앞 단계가 실패한 실행은 건너뛴다 (화면이 어긋나 줄줄이 실패하지 않게) */
const phase = async (name, fn) => {
  const label = `${R.name}: ${name}`;
  if (R.broken) { log.push("SKIP " + label); R.table.push([name, "건너뜀"]); return; }
  try {
    const r = await fn();
    log.push("OK   " + label + (r ? " :: " + r : ""));
    R.table.push([name, "통과"]);
  } catch (e) {
    failed = true;
    R.broken = true;
    const msg = String(e.message || e).split("\n")[0];
    log.push("FAIL " + label + " :: " + msg + ` (화면: ${await h1().catch(() => "?")})`);
    R.table.push([name, "실패"]);
    await shot("FAIL");
  }
};

// ───────────── 누르기 · 쓰기: 마우스(터치) 또는 키보드만 ─────────────
let mark = 0;
/** 화면 안 요소 하나에 표시를 단다. pick = 페이지 안에서 요소를 고르는 함수의 몸(글자) */
const markBy = (pick, arg) => ev(([pick, arg, id]) => {
  const label = (b) => b.textContent.replace("✓", "").replace(/\s+/g, " ").trim();
  const el = new Function("arg", "label", pick)(arg, label);
  if (!el) return null;
  el.setAttribute("data-e2e", id);
  return { id, text: label(el).slice(0, 30) || el.getAttribute("aria-label") || el.tagName, disabled: !!el.disabled, tag: el.tagName, type: el.type || "" };
}, [pick, arg, `e${++mark}`]);

/** 키보드만: Tab · Shift+Tab으로 표시한 요소까지 포커스를 옮긴다. 멈춘 곳마다 포커스 표시 · 가림을 잰다 */
async function kbFocus(id) {
  for (let i = 0; i < 200; i++) {
    const s = await ev((id) => {
      const t = document.querySelector(`[data-e2e="${id}"]`);
      const a = document.activeElement;
      if (!t) return { gone: true };
      const onBody = !a || a === document.body || a === document.documentElement;
      let stop = null;
      if (!onBody) {
        const st = getComputedStyle(a);
        const ring = (s) => s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
        let visible = (a.matches(":focus-visible") || a.matches('input[type="date"]')) && (ring(st) || st.boxShadow !== "none");
        // 몸 그림 조각(#132)은 테 대신 그 조각을 밝게 칠한다 — 칠이 초점 색인지 본다
        if (!visible && a.matches(".fig-part:focus-visible")) visible = getComputedStyle(a.querySelector("path")).fill === "rgb(243, 235, 218)";
        // 투명 체크 칸(.ui-check-input)은 옆 상자가 포커스를 보인다
        if (!visible && a.matches(".ui-check-input") && a.nextElementSibling) { const b = getComputedStyle(a.nextElementSibling); visible = ring(b) || b.boxShadow !== "none"; }
        const r = a.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const obscured = !!hit && !a.contains(hit) && !hit.contains(a) && !!hit.closest('[data-testid="main-nav"], .check-foot') && !a.closest('[data-testid="main-nav"], .check-foot');
        const named = (a.textContent.trim() || a.getAttribute("aria-label") || [...(a.labels || [])].map((l) => l.textContent).join(" ") || `${a.tagName}.${a.className}[${a.type || ""}]`).replace(/\s+/g, " ").slice(0, 24);
        stop = { visible, obscured, name: visible ? named : `${named} (${st.outlineStyle} ${st.outlineWidth}${a.matches(":focus-visible") ? "" : " · focus-visible 아님"})` };
      }
      if (a === t) return { at: true, stop };
      const fwd = onBody || !!(a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { at: false, fwd, stop };
    }, id);
    if (s.gone) throw new Error("누를 요소가 사라졌어요");
    if (s.stop) {
      R.focusStops++;
      if (!s.stop.visible && R.focusHidden.length < 20) R.focusHidden.push(s.stop.name);
      if (s.stop.obscured && R.focusObscured.length < 20) R.focusObscured.push(s.stop.name);
    }
    if (s.at) return i;
    await p.keyboard.press(s.fwd ? "Tab" : "Shift+Tab");
    R.keys++;
  }
  throw new Error("키보드로 닿지 않아요 (Tab 200번)");
}

/** 표시한 요소 누르기: 마우스(터치)는 click, 키보드는 포커스 옮긴 뒤 Enter(체크 칸은 Space) */
async function activate(m, label) {
  if (!m) throw new Error(`'${label}'이(가) 없어요 (화면: ${await h1()})`);
  if (m.disabled) throw new Error(`'${m.text}'이(가) 꺼져 있어요 (화면: ${await h1()})`);
  const sel = `[data-e2e="${m.id}"]`;
  if (!R.kb) {
    await ev((sel) => document.querySelector(sel)?.scrollIntoView({ block: "center" }), sel); // 아래 띠에 반쯤 가린 단추는 올려서 누른다
    await p.click(sel, { label: (label || m.text || "누르기").slice(0, 30) });
    return;
  }
  await kbFocus(m.id);
  await p.keyboard.press(m.type === "checkbox" || m.type === "radio" ? "Space" : "Enter");
  R.keys++;
}
/** scope 안에서 글이 같은(exact) · 앞부분이 같은 단추(kind=button) · 링크(kind=link) */
const tapText = async (text, { exact = true, kind = "button", scope = "main" } = {}) =>
  activate(await markBy(`const els=[...document.querySelectorAll(arg.scope+" "+(arg.kind==="link"?"a":"button"))];
    return els.find((e)=>{const t=label(e);return arg.exact?t===arg.text:t.startsWith(arg.text);});`, { text, exact, kind, scope }), text);
/** CSS로 고른 n번째 요소 */
const tapSel = async (css, n = 0, label) => activate(await markBy(`return [...document.querySelectorAll(arg.css)][arg.n] || null;`, { css, n }), label || css);
/** 이름(label 글)에 글이 든 체크 칸 */
const tapCheckbox = async (name) => activate(await markBy(`return [...document.querySelectorAll("main input[type=checkbox], header input[type=checkbox]")].find((i)=>[...(i.labels||[])].some((l)=>l.textContent.includes(arg))) || null;`, name), name);
const tapTab = (t) => tapText(t, { scope: '[data-testid="main-nav"]', kind: "link" });

/** 입력 칸에 글쓰기. 키보드는 Tab으로 가서 지우고 친다 */
async function typeInto(css, value) {
  const m = await markBy(`return document.querySelector(arg) || [...document.querySelectorAll("main input, main textarea")].find((i)=>[...(i.labels||[])].some((l)=>l.textContent.trim()===arg)) || null;`, css);
  if (!m) throw new Error(`입력 칸 ${css}이(가) 없어요 (화면: ${await h1()})`);
  const sel = `[data-e2e="${m.id}"]`;
  if (!R.kb) { await p.fill(sel, value); return; }
  await kbFocus(m.id);
  await p.keyboard.press("ControlOrMeta+A");
  await p.keyboard.press("Backspace");
  await p.keyboard.type(value);
  R.keys += value.length + 2;
}

// ───────────── 시연 페이지 (두 번째 탭) ─────────────
const demo = async (testid) => {
  await d.click(tid(testid), { label: testid });
  return await d.evaluate(() => document.querySelector('[data-testid="demo-result"]')?.textContent || "");
};
/** 시연 페이지 '날짜 넘기기'. 고객 탭은 storage 이벤트로 조금 뒤 바뀐다 — 홈 날짜가 있으면 바뀔 때까지, 없으면 잠깐 기다린다 */
const advance = async (n) => {
  const before = await p.evaluate(() => document.querySelector('[data-testid="today"]')?.textContent ?? null);
  await d.fill(tid("demo-days"), String(n));
  await d.click(tid("demo-advance"), { label: "날짜 넘기기" });
  if (before === null) await p.waitForTimeout(400);
  else await p.waitForFunction((b) => document.querySelector('[data-testid="today"]')?.textContent !== b, before, { timeout: 10000 });
};

// ───────────── 실측 (check.ego.js 잣대 + 끝없는 애니메이션 · 글자 크게 확인) ─────────────
const measure = () => ev(() => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0)) return c.slice(0, 3); } return [255, 255, 255]; };
  const folded = (el) => { const d = el.closest("details:not([open])"); return !!d && !el.closest("summary"); };
  const visible = (el) => { const st = getComputedStyle(el), r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden" && !folded(el); };
  const mine = (el) => !el.closest(".ui-visually-hidden");
  let minFont = 99, minInputFont = 99, minTap = 999, minContrast = 99, fontWorst = "", worst = "", tapWorst = "", inputWorst = "";
  const all = [...document.body.querySelectorAll("*")].filter((el) => mine(el) && visible(el));
  for (const el of all) {
    const st = getComputedStyle(el);
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      const fs = parseFloat(st.fontSize);
      if (fs < minFont) { minFont = fs; fontWorst = `${el.className || el.tagName} "${el.textContent.trim().slice(0, 12)}"`; }
      const c = ratio(rgb(st.color).slice(0, 3), bgOf(el));
      if (c < minContrast) { minContrast = c; worst = `${el.className || el.tagName} "${el.textContent.trim().slice(0, 12)}"`; }
    }
    if (el.matches("input:not([type=checkbox]):not([type=radio]), textarea, select")) { const fs = parseFloat(st.fontSize); if (fs < minInputFont) { minInputFont = fs; inputWorst = el.className || el.tagName; } }
    if (el.matches("button, a[href], input, select, textarea, summary")) {
      const r = el.getBoundingClientRect(), t = Math.min(r.height, r.width);
      if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.getAttribute("aria-label") || el.tagName; }
    }
  }
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"], .check-foot, .start-actions--sticky')];
  const reachable = (el) => {
    if (overlays.some((o) => o.contains(el))) return true;
    const r = el.getBoundingClientRect();
    return !overlays.some((o) => { const q = o.getBoundingClientRect(), m = 8; return r.left < q.right + m && r.right > q.left - m && r.top < q.bottom + m && r.bottom > q.top - m; });
  };
  const taps = all.filter((e) => e.matches("button, a[href], input, select, textarea, summary") && !e.matches(".ui-check-input") && reachable(e)).map((e) => Object.assign(e.getBoundingClientRect().toJSON(), { n: (e.textContent.trim() || e.getAttribute("aria-label") || e.tagName).slice(0, 10) }));
  let minGap = 999, gapPair = "";
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) {
    const a = taps[i], b = taps[j];
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (dx < 0 && dy < 0) continue;
    const gap = dx < 0 ? dy : dy < 0 ? dx : Math.max(dx, dy);
    if (gap < 40 && gap < minGap) { minGap = gap; gapPair = `${a.n} ↔ ${b.n}`; }
  }
  // 깜빡임: 끝없이 도는 애니메이션 (Web Animations + CSS animation-iteration-count)
  const infinite = document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).length
    + all.filter((el) => getComputedStyle(el).animationIterationCount.split(",").some((v) => v.trim() === "infinite") && getComputedStyle(el).animationName !== "none").length;
  return {
    minFont, fontWorst, minInputFont: minInputFont === 99 ? null : minInputFont, inputWorst, minTap: Math.round(minTap), tapWorst,
    minGap: Math.round(minGap), gapPair, minContrast: +minContrast.toFixed(2), worst, overflowX: document.documentElement.scrollWidth > innerWidth,
    infinite, large: document.documentElement.getAttribute("data-text-size") === "large",
  };
});
/** 지금 화면을 재어 실행 최솟값에 더하고, 기준 위반은 적어 둔다 (여정은 멈추지 않는다) */
async function checkDesign(label) {
  await p.waitForTimeout(200);
  const m = await measure();
  const S = R.stats;
  S.screens++;
  if (m.minFont < S.minFont) { S.minFont = m.minFont; S.fontAt = `${label} · ${m.fontWorst}`; }
  if (m.minInputFont !== null && m.minInputFont < S.minInput) { S.minInput = m.minInputFont; S.inputAt = label; }
  if (m.minTap < S.minTap) { S.minTap = m.minTap; S.tapAt = `${label} · ${m.tapWorst}`; }
  if (m.minGap < S.minGap) { S.minGap = m.minGap; S.gapAt = `${label} · ${m.gapPair}`; }
  if (m.minContrast < S.minContrast) { S.minContrast = m.minContrast; S.contrastAt = `${label} · ${m.worst}`; }
  S.infinite = Math.max(S.infinite, m.infinite);
  const bad = [];
  if (m.minFont < 14) bad.push(`글자 ${m.minFont} ${m.fontWorst}`);
  if (m.minInputFont !== null && m.minInputFont < 16) bad.push(`입력 글자 ${m.minInputFont} ${m.inputWorst}`);
  if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
  if (m.minGap < 8) bad.push(`누르는 곳 사이 ${m.minGap} (${m.gapPair})`);
  if (m.minContrast < 4.5) bad.push(`대비 ${m.minContrast} ${m.worst}`);
  if (m.overflowX) bad.push("가로 넘침");
  if (m.infinite) bad.push(`끝없는 애니메이션 ${m.infinite}`);
  // 글자 크게 보기는 내 정보에 있어 앱 연결 뒤에야 켤 수 있다 (탭 없는 틀 머리는 로고 한 줄, 2026-12-15) — 크게 실행은 켠 뒤부터 잰다 (R.preLarge 동안은 보통 크기)
  if (!!R.large && !R.preLarge !== m.large) bad.push(`글자 크게 ${m.large ? "켜짐" : "꺼짐"}`);
  if (bad.length) R.violations.push(`${label}: ${bad.join(" · ")}`);
}
let lastKey = "";
const screenKey = () => ev(() => [
  location.pathname,
  document.querySelector("main h1")?.textContent || "",
  ...[...document.querySelectorAll("main legend")].map((l) => l.textContent),
  document.querySelector('[data-testid="checkin-count"]')?.textContent || "",
].join("|"));
/** 화면이 바뀌었으면 잰다 */
async function seen(label) {
  const k = await screenKey();
  if (k === lastKey) return;
  lastKey = k;
  await checkDesign(label || k.split("|").slice(1, 3).join(" · "));
}

// ───────────── 체크 · 점검 화면 공통: [다음] 띠 ─────────────
const nextInfo = () => ev(() => { const b = document.querySelector(".check-foot .ui-btn--primary"); return b ? { text: b.textContent, disabled: !!b.disabled } : null; });
async function next() {
  const b = await nextInfo();
  if (!b) throw new Error(`[다음]이 없어요 (화면: ${await h1()})`);
  if (b.disabled) throw new Error(`[${b.text}]가 막혀 있어요 (화면: ${await h1()})`);
  const before = await screenKey();
  await tapSel(".check-foot .ui-btn--primary", 0, b.text);
  if (b.text === "다음" || b.text === "보호자 동의 완료" || /고름 · 증상 고르기$|^더 없어요 · 다음$|^증상 없음$|^이 부위 끝 · 다음$|^다음 · /.test(b.text)) await waitFn((k) => {
    const now = [location.pathname, document.querySelector("main h1")?.textContent || "", ...[...document.querySelectorAll("main legend")].map((l) => l.textContent), document.querySelector('[data-testid="checkin-count"]')?.textContent || ""].join("|");
    return now !== k;
  }, before, 10000);
}
const PREF = ["아니요", "없어요", "없었어요", "없음", "거의 안 빠뜨림", "보통", "비슷함", "비슷", "괜찮아요", "1달 안", "3~4일", "5"];
/** 답하지 않은 질문 묶음(fieldset) 하나에 답한다 — 고르는 순서 PREF, 없으면 첫 단추 */
const answerOne = async () => {
  const m = await markBy(`const main=document.querySelector("main");
    const vis=(e)=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&!e.closest("details:not([open])");};
    const sets=[...main.querySelectorAll("fieldset")].filter((f)=>vis(f)&&!f.querySelector("fieldset"));
    for(const f of sets){const bs=[...f.querySelectorAll("button")].filter((b)=>!b.disabled&&vis(b));
      if(!bs.length||bs.some((b)=>b.getAttribute("aria-pressed")==="true"))continue;
      return arg.map((t)=>bs.find((b)=>label(b)===t)).find(Boolean)||bs[0];}
    return null;`, PREF);
  if (!m) throw new Error(`답할 질문이 없는데 [다음]이 막혀 있어요 (화면: ${await h1()} · ${(await ev(() => document.querySelector(".check-hint")?.textContent || "")) })`);
  await activate(m);
};
/** [다음]이 열릴 때까지 답하고 넘어간다 */
async function answerAndNext() {
  for (let i = 0; i < 12; i++) {
    const b = await nextInfo();
    if (b && !b.disabled) return next();
    await answerOne();
  }
  throw new Error(`[다음]이 안 열려요 (화면: ${await h1()})`);
}

// ───────────── 2단계: 네이버 예약 들어옴 → 알림톡 링크 → 앱 연결 ─────────────
async function resetAndBook() {
  let booked = "";
  await phase("처음으로 → 앱 시작 → 시연 페이지 '네이버 예약 들어옴' → 알림톡 링크 → 앱 시작 → 이름 · 번호 → 앱 동의 → '상담까지 n일'" + (R.large ? " → 내 정보 '글자 크게 보기' 켜기" : ""), async () => {
    await p.goto(APP + "/", { timeout: 30000 });
    await waitSel("main");
    await ev(() => localStorage.removeItem("pharmacy-web.textSize"));
    await p.reload({ timeout: 30000 });
    await waitSel("main");
    lastKey = "";
    R.preLarge = !!R.large;
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await waitSel(tid("start"));
    await seen("앱 시작");
    await shot("0-start");
    // 네이버 예약이 들어와 약국이 확인 → 예약 확정 알림톡 대신 시연 페이지의 링크 단추 (#127)
    await d.fill(tid("demo-naver-name"), "김지수");
    await d.fill(tid("demo-naver-phone"), "010-1234-5678");
    booked = await demo("demo-naver-booking");
    if (!/확정/.test(booked)) throw new Error("네이버 예약 " + booked);
    await d.waitForSelector(tid("demo-naver-link"), { state: "visible", timeout: 5000 });
    const href = await d.evaluate(() => document.querySelector('[data-testid="demo-naver-link"]').getAttribute("href"));
    // 아이는 체크 맨 앞 '누가 상담받으세요?'에서 고른다 (#130 — 예약자 바꾸기로 예약이 아이로 바뀐다)
    await p.goto(APP + href, { timeout: 30000 });
    await waitSel(tid("start"));
    await tapText("이름 · 전화번호로 시작", { kind: "link" });
    await waitH1("예약하신 이름과 전화번호를 넣어 주세요");
    await typeInto('input[autocomplete="name"]', "김지수");
    await typeInto('input[type="tel"]', "010-1234-5678");
    await seen("이름 · 번호");
    await tapText("확인하고 시작");
    await waitFn(() => /동의 설정을 해 주세요/.test(document.querySelector("main h1")?.textContent || ""), null);
    await seen("앱 동의");
    if (R.who === "kid") await tapCheckbox("전체 동의 (선택 포함)");
    else for (const n of ["만 14세 이상입니다", "앱 이용 · 개인정보 수집", "건강 관련 민감정보"]) await tapCheckbox(n);
    await seen("앱 동의 고름");
    await tapText("동의하고 시작");
    // 확정된 예약의 링크로 연결했으니 동의 뒤 바로 '상담까지 n일' — 탭 넷
    await waitH1("상담까지 1일");
    await waitSel(tid("main-nav"));
    await seen("상담까지 n일 홈");
    if (R.large) {
      // 글자 크게 보기는 내 정보 · 6단계 홈에 있다. 연결 · 동의 뒤부터 탭 넷이라 내 정보 탭으로 가서 켜고 홈 탭으로 돌아온다
      await tapTab("내 정보");
      await waitH1("내 정보");
      await tapCheckbox("글자 크게 보기");
      await waitFn(() => document.documentElement.getAttribute("data-text-size") === "large", null, 5000);
      R.preLarge = false;
      await seen("내 정보 · 글자 크게");
      await shot("0-me-large");
      await tapTab("홈");
      await waitH1("상담까지 1일");
      await seen("상담까지 n일 홈 · 글자 크게");
    }
    // 내 정보 '앱 동의' 한 줄 → 앱 동의 화면(필수 글 · 선택 스위치 · 자세히 펼침)을 잰다. 스위치는 켰다 끄고 원래대로 둔다
    await tapTab("내 정보");
    await waitH1("내 정보");
    await seen("내 정보");
    await tapSel(tid("consent-row"), 0, "앱 동의");
    await waitH1("앱 동의");
    await seen("앱 동의 (필수 · 선택 스위치)");
    await shot("0-consent");
    await tapSel(tid("consent-mkt") + " .consent-expander", 0, "광고성 정보 자세히");
    await waitSel(tid("consent-mkt") + " .consent-detail");
    await checkDesign("앱 동의 · 자세히 펼침");
    await shot("0-consent-detail");
    const swState = () => ev(() => document.querySelector('[data-testid="consent-mkt"] [role="switch"]').getAttribute("aria-checked"));
    const before = await swState();
    await tapSel(tid("consent-mkt") + " [role=\"switch\"]", 0, "광고성 정보 스위치");
    await waitFn((b) => document.querySelector('[data-testid="consent-mkt"] [role="switch"]').getAttribute("aria-checked") !== b, before, 10000);
    await tapSel(tid("consent-mkt") + " [role=\"switch\"]", 0, "광고성 정보 스위치(되돌리기)");
    await waitFn((b) => document.querySelector('[data-testid="consent-mkt"] [role="switch"]').getAttribute("aria-checked") === b, before, 10000);
    await tapText("‹ 내 정보", { kind: "link" });
    await waitH1("내 정보");
    await tapTab("홈");
    return R.large ? "html data-text-size=large · 저장됨" : "";
  });
  await phase(`'상담까지 n일'(${R.who === "kid" ? "휴대폰 없는 아이" : "본인"}) · 체크 칸 열림 · 바꾸기 · 취소는 네이버 예약`, async () => {
    await waitFn(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "open", null);
    await waitH1("상담까지 1일");
    // 탭 넷 · 잠긴 탭 없음 · 바꾸기 · 취소는 네이버 예약으로 (원문 :18624)
    const home = await ev(() => { const a = document.querySelector('[data-testid="stage-confirmed"] .stage-change'); return { tabs: [...document.querySelectorAll('[data-testid="main-nav"] a')].map((a) => a.textContent.trim()).join(","), locked: document.querySelectorAll('[data-testid="main-nav"] [aria-disabled]').length, change: a && a.textContent.trim(), target: a?.target }; });
    if (home.tabs !== "홈,상담,내 경과,내 정보" || home.locked || home.change !== "네이버 예약에서 바꾸기 · 취소" || home.target !== "_blank") throw new Error("상담까지 n일 홈 " + JSON.stringify(home));
    await seen("상담까지 n일 홈");
    await shot("2-home-booked");
    return booked;
  });
}

// ───────────── 2단계: 상담 전 체크 ─────────────
async function guardianScreen() {
  if (R.guardian === "phone") {
    await tapText("보호자 없이 왔어요", { exact: false });
    await typeInto("보호자 이름", "김보호");
    await typeInto("보호자 휴대폰 번호", "01022223333");
    await seen("보호자 번호 넣기");
    await tapText("보호자 휴대폰으로 동의 요청 보내기");
    await waitText("보호자 동의를 기다리는 중이에요");
    await seen("보호자 동의 기다림");
    const r = await demo("demo-guardian-agree");
    await waitText("✓ 보호자 동의 완료").catch(() => { throw new Error("시연 페이지 동의 뒤 완료가 안 보여요: " + r); });
  } else {
    // 원문 :28197 — 보호자가 위 [필수] 보호자(법정대리인) 동의를 직접 누른다
    await tapText("보호자가 함께 있어요", { exact: false });
    await tapCheckbox("[필수] 보호자(법정대리인) 동의");
    await waitFn(() => !!document.querySelector("main .guardian-item input:checked"), null);
  }
  await seen("보호자 동의 완료");
  await shot("3-guardian");
}
const BIRTH_KID = `${new Date(Date.now() + 9 * 3600e3).getUTCFullYear() - 10}0301`;
async function runCheck() {
  await tapSel(`a${tid("check-card")}`, 0, "체크 시작하기");
  await waitFn(() => !!document.querySelector("main h1.check-title"), null);
  const path = [];
  let stuck = 0, prev = "";
  for (let i = 0; i < 120; i++) {
    if (await ev(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "sent")) return path;
    const t = await title();
    const k = await screenKey();
    if (k === prev) { if (++stuck > 3) throw new Error("같은 화면에서 못 넘어가요: " + k); } else { stuck = 0; prev = k; }
    await seen("체크 · " + t);
    if (!path.includes(t)) path.push(t);
    if (t === "누가 상담받으세요?") {
      // #130: 아이 길 = '휴대폰 없는 아이예요' → 아이 이름 → [아이 이름으로 시작하기](예약이 아이로) → 같은 화면 '만 14세 미만인가요?' 예
      if (R.who === "kid") {
        if (!(await mainText()).includes("님 상담으로 진행해요")) {
          await tapText("휴대폰 없는 아이예요", { exact: false });
          await typeInto("아이 이름", "김하준");
          await seen("체크 · 아이 이름");
          await next();
          await waitText("님 상담으로 진행해요");
        }
        await tapText("예 · 만 14세 미만", { exact: false });
        await seen("체크 · 대상 아이 · 만 14세 미만");
      }
      await next();
    }
    else if (t === "정보 이용에 동의해 주세요") {
      // #135 보호자 동의는 동의 화면 안 (원문 :28274). 앱 동의는 앱 시작에서 받으니 보통은 보호자 동의만 (#120)
      if (await ev(() => !!document.querySelector("main .guardian-item") && !document.querySelector("main .guardian-item input:checked"))) await guardianScreen();
      if (await ev(() => [...document.querySelectorAll("main .ui-check")].some((c) => c.textContent.includes("만 14세 이상입니다")))) {
        for (const n of ["만 14세 이상입니다", "앱 이용 · 개인정보 수집", "건강 관련 민감정보"]) await tapCheckbox(n);
        await seen("체크 · 앱 동의 고름");
      }
      await next();
    } else if (t === "생년월일") {
      await typeInto('main input[inputmode="numeric"]', R.who === "kid" ? BIRTH_KID : "19900501");
      await waitText("만 ", 5000);
      await seen("체크 · 생년월일 넣음");
      await next();
    } else if (t === "기본정보" || t === "아이의 기본정보") { // #133 (아이 대상은 '아이의 기본정보') 성별 · 키 · 몸무게 한 화면 — 몸무게는 소수로
      await tapText("남자");
      await typeInto("키", R.who === "kid" ? "140" : "174");
      await typeInto("몸무게", R.who === "kid" ? "35.5" : "72.5");
      await seen("체크 · 기본정보 넣음");
      await next();
    }
    else if (t === "무엇부터 이야기할까요?" && (await ev(() => !!document.querySelector("main .check-goal-grid")))) { await tapSel("main .check-goal-grid .check-choice", 0, "첫 분야"); await next(); } // 분야 카드 — 문 화면과 같은 제목 (원문 ik-goal)
    else if (t === "무엇부터 이야기할까요?") { await tapText(R.start === "goal" ? "상담하고 싶은 분야는?" : "어디가 아프신가요?", { exact: false }); await next(); } // 원문 문 두 개 (#135)
    else if (await ev(() => !!document.querySelector("main .check-gchk"))) { await tapSel("main fieldset button.check-choice, main .check-choice", 0, "첫 칸"); await answerAndNext(); } // 분야 추가 확인 — 제목은 고른 분야 (사용자 결정 2026-12-21)
    else if (await ev(() => !!document.querySelector("main .check-more-title"))) { await seen("체크 · 다른 부위는 어떠세요?"); await next(); } // #132 부위를 다 마친 뒤
    else if (t === "어디가 불편하세요?") { await tapText("머리 · 얼굴", { exact: false }); await seen("체크 · 몸 그림 고름"); await next(); }
    else if (t === "그 밖에 불편한 곳") { await tapText("더 이상 불편한 곳이 없어요", { exact: false }); await next(); }
    else if (t === "가장 불편한 것 하나") { await tapSel("main .check-pri .check-map-row", 0, "첫 고민"); await seen("체크 · 1순위 고름"); await next(); }
    else if (t === "보통 몇 시에 자고 몇 시에 일어나세요?") { await next(); } // 하루 시계는 비워도 넘어간다 (질문 4개 · 사용자 결정 2026-12-21)
    else if (t === "진단받은 질환 · 해당하는 것 모두") { await tapText("없음"); await next(); }
    else if (t === "마지막으로 확인해 주세요") { await shot("4-review"); await next(); await waitFn(() => document.querySelector("main h1")?.textContent === "체크를 보냈어요.", null); await tapText("처음 화면으로", { kind: "link" }); await waitFn(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "sent", null); }
    else if (await ev(() => !!document.querySelector("main details.check-group"))) {
      // 부위 화면: 첫 묶음을 펼쳐 첫 증상을 고른다
      if (await ev(() => !document.querySelector("main details.check-group").open)) await tapSel("main details.check-group summary", 0, "묶음 펼치기");
      await tapSel("main details.check-group[open] button", 0, "첫 증상");
      await seen("체크 · 증상 고름");
      await next();
    } else if ((await nextInfo()) && !(await nextInfo()).disabled) {
      // 생활 3/4처럼 '해당 없으면 한 번에'가 있으면 먼저
      const all = await markBy(`return [...document.querySelectorAll("main button")].find((b)=>/^(해당 없으면 한 번에 고르기|아래 \\d+개 모두 아니요)/.test(label(b))&&!b.disabled) || null;`);
      if (all && !(await mainText()).includes("모두 답했어요")) { await activate(all); await seen(); }
      await next();
    } else {
      const all = await markBy(`return [...document.querySelectorAll("main button")].find((b)=>/^(해당 없으면 한 번에 고르기|아래 \\d+개 모두 아니요)/.test(label(b))&&!b.disabled) || null;`);
      if (all) await activate(all);
      await answerAndNext();
    }
  }
  throw new Error("체크가 120화면 안에 끝나지 않아요");
}

// ───────────── 6단계: 점검 ─────────────
/** 오늘의 점검을 끝까지. alert = 새 증상 '검은 변'(안전 신호 119) */
async function runCheckIn({ alert }) {
  await tapSel(tid("today-check"), 0, "오늘의 점검"); // 원문처럼 점검 날 칩이 링크
  await waitSel(tid("checkin-count"));
  let signal = "", n = 0;
  for (let i = 0; i < 60; i++) {
    if ((await h1()) === "점검을 보냈어요") return { n, signal };
    await seen("점검 · " + (await ev(() => document.querySelector('[data-testid="checkin-count"]')?.textContent || "")));
    if (alert && !signal && (await markBy(`return [...document.querySelectorAll("main button")].find((b)=>label(b)==="있어요") || null;`))) {
      await tapText("있어요");
      await next();
      await seen("점검 · 새 증상 고르기");
      await tapText("검은 변");
      await waitSel(tid("safety-signal"));
      signal = await ev(() => document.querySelector('[data-testid="safety-signal"]').dataset.level + " · " + document.querySelector('[data-testid="safety-signal"]').textContent.replace(/\s+/g, " ").slice(0, 30));
      await seen("점검 · 안전 신호 119");
      await shot("6-signal");
      await next();
    } else await answerAndNext();
    n++;
  }
  throw new Error("점검이 60문항 안에 끝나지 않아요");
}
const notices = () => ev(() => [...document.querySelectorAll("main article")].map((a) => a.textContent.replace(/\s+/g, " ")));

async function journey() {
  await resetAndBook();
  await phase(`2단계 상담 전 체크(${R.start === "goal" ? "고민 분야로 시작" : "불편한 곳으로 시작"}${R.who === "kid" ? ` · 아이 · 보호자 ${R.guardian === "phone" ? "휴대폰 요청" : "곁에서"} 동의` : ""}) → 보내기`, async () => {
    const path = await runCheck();
    await seen("체크 보낸 홈");
    await shot("5-sent");
    const sent = await ev(() => Object.values(JSON.parse(localStorage.getItem("pharmacy-web:check.sent") || "{}"))[0]?.answers);
    if (!sent) throw new Error("보낸 답이 없어요");
    if (R.who === "kid" && sent.target !== "kid") throw new Error("대상: " + sent.target);
    if ((sent.start === "goal") !== (R.start === "goal")) throw new Error("갈래: " + sent.start);
    return `${path.length}화면 · ${path.slice(0, 4).join(" → ")} …`;
  });
  await phase("6단계 시연 페이지 '수령 완료'(14일치 · 오늘) → 복약 중 홈 → 2일 넘김 = 3일째 첫 반응", async () => {
    const r = await demo("demo-pickup-done");
    await waitSel(tid("course-home"));
    await seen("복약 중 홈 1일째");
    await advance(2);
    await waitSel(tid("today-check"));
    const t = await ev(() => document.querySelector('[data-testid="today-check"]').textContent);
    if (!/3일째 · 첫 반응/.test(t)) throw new Error(t);
    await seen("점검 날 홈");
    await shot("5b-course-home");
    return r;
  });
  await phase("점검: 새 증상 '검은 변' → 안전 신호 119 → 보내기 → 경보 · 홈에 경보", async () => {
    const { n, signal } = await runCheckIn({ alert: true });
    if (!signal.startsWith("119")) throw new Error("안전 신호: " + signal);
    const alert = await ev(() => document.querySelector('[data-testid="alert-notice"]')?.textContent.replace(/\s+/g, " ") || "");
    if (!/경보 · 약국이 연락드릴게요/.test(alert)) throw new Error("경보: " + alert);
    await seen("점검 보낸 뒤(경보)");
    await shot("7-alert");
    await tapText("홈으로", { kind: "link" });
    await waitSel(tid("course-home"));
    if (!(await ev(() => !!document.querySelector('[data-testid="course-home"] [data-testid="alert-notice"]')))) throw new Error("홈에 경보가 없어요");
    await seen("경보 홈");
    return `${n}화면 · ${signal}`;
  });
  await phase("시연 페이지 '연락 완료' → 홈 경보 사라짐", async () => {
    const r = await demo("demo-contact");
    if (!/경보 1건 연락 완료/.test(r)) throw new Error(r);
    await waitFn(() => !document.querySelector('[data-testid="course-home"] [data-testid="alert-notice"]'), null, 10000);
    await seen("연락 완료 뒤 홈");
    return r;
  });
  await phase("한약사에게 묻기 → 시연 페이지 '답 넣기' → 상담 '답변 완료' → 답 읽었어요 (홈 알림 카드 없음)", async () => {
    await tapTab("상담");
    await waitH1("상담");
    await waitText("질문 남기기");
    await seen("상담");
    await tapText("질문 남기기", { kind: "link" });
    await waitText("1 / 2");
    await seen("질문 1/2");
    await tapText("생활 · 식사");
    await tapText("다음");
    await waitText("2 / 2");
    await tapText("커피 마셔도 되나요?");
    await seen("질문 2/2");
    await tapText("질문 보내기");
    await waitH1("질문을 받았어요");
    await seen("질문 보냄");
    await tapText("질문 목록 보기", { kind: "link" });
    await waitText("답변 대기");
    await demo("demo-answer");
    await tapTab("홈");
    await waitSel(tid("course-home"));
    if (await ev(() => /한약사가 질문에 답했어요/.test(document.querySelector("main").textContent) || !!document.querySelector('[aria-label="알림"]'))) throw new Error("홈에 알림 카드가 있어요 (#123: 원문은 알림톡)");
    await seen("답 넣은 뒤 홈");
    await tapTab("상담");
    await waitText("답변 완료");
    await seen("답 도착 상담");
    await shot("8-answer");
    await tapText("답 읽었어요");
    await waitFn(() => !/답 읽었어요/.test(document.querySelector("main").textContent), null, 10000);
    await seen("답 읽음");
    return "질문 → 답 → 읽음";
  });
  await phase("9일 넘김 = 12일째 '이어서 받기' → 받을게요 → 맞춤 한약 이어서 받기 = 네이버 예약", async () => {
    await tapTab("홈");
    await waitSel(tid("course-home"));
    await advance(9);
    await waitSel(tid("continue-card"));
    await waitFn(() => /약이 2일 뒤에 끝나요/.test(document.querySelector('[data-testid="continue-card"]').textContent), null, 10000);
    await seen("이어서 받기 홈");
    await shot("9-continue");
    // 앱 동의에서 '전체 동의'(알림 선택 동의 포함)를 한 실행은 이어 받기 알림이 이미 켜져 있다 (#120)
    const already = await ev(() => /언제든 끌 수 있어요/.test(document.querySelector('[data-testid="continue-card"]').textContent));
    if (!already) await tapText("받을게요", { scope: tid("continue-card") });
    else if (R.who !== "kid") throw new Error("필수 동의만 했는데 알림이 켜져 있어요");
    await waitFn(() => /언제든 끌 수 있어요/.test(document.querySelector('[data-testid="continue-card"]').textContent), null, 10000);
    // 네이버 예약을 새 탭으로 연다 — 누르지 않고 주소만 본다 (ADR 0003)
    const link = await ev(() => { const a = [...document.querySelectorAll('[data-testid="continue-card"] a')].find((e) => e.textContent.trim() === "맞춤 한약 이어서 받기"); return a && { href: a.getAttribute("href"), target: a.target }; });
    if (!link || !/^https:\/\/booking\.naver\.com\//.test(link.href) || link.target !== "_blank") throw new Error("맞춤 한약 이어서 받기 " + JSON.stringify(link));
    return (already ? "알림 동의로 이미 켜짐 · " : "받을게요 · ") + link.href;
  });
  await phase("9일 넘김 = 21일째 다 드신 뒤 점검 → 내 경과 리포트 (홈 알림 카드 없음)", async () => {
    await advance(9);
    await waitSel(tid("today-check"));
    const t = await ev(() => document.querySelector('[data-testid="today-check"]').textContent);
    if (!/21일째 · 다 드신 뒤/.test(t)) throw new Error(t);
    await seen("다 드신 뒤 점검 날 홈");
    const { n } = await runCheckIn({ alert: false });
    if (await ev(() => !!document.querySelector('[data-testid="alert-notice"]'))) throw new Error("경보가 났어요");
    await seen("다 드신 뒤 점검 보냄");
    await tapText("홈으로", { kind: "link" });
    await waitSel(tid("course-home"));
    const ns = await notices();
    if (ns.some((x) => /경과 리포트가 왔어요/.test(x))) throw new Error("홈에 알림 카드가 있어요: " + ns.join(" / "));
    await seen("리포트 보낸 뒤 홈");
    await tapTab("내 경과");
    await waitH1("내 경과");
    await waitSel(".pg-report");
    await seen("내 경과 리포트");
    await shot("10-report");
    return `${n}화면 · 리포트`;
  });
}

const fmt = (S) => `글자 ${S.minFont} · 입력 ${S.minInput === 99 ? "-" : S.minInput} · 대비 ${S.minContrast} · 누르는 곳 ${S.minTap} · 사이 ${S.minGap} · 끝없는 애니메이션 ${S.infinite}`;
const results = [];
try {
  for (const run of runs) {
    R = { ...run, broken: false, table: [], violations: [], focusStops: 0, focusHidden: [], focusObscured: [], keys: 0,
      stats: { screens: 0, minFont: 99, minInput: 99, minTap: 999, minGap: 999, minContrast: 99, infinite: 0 } };
    lastKey = "";
    await device(R.w, R.h, R.mobile);
    const t0 = Date.now();
    await journey();
    R.sec = Math.round((Date.now() - t0) / 1000);
    const S = R.stats;
    const vOk = R.violations.length === 0;
    if (!vOk) failed = true;
    log.push(`${vOk ? "OK  " : "FAIL"} ${R.name}: 기준 위반 ${R.violations.length}건 · ${S.screens}화면 · ${fmt(S)}` + (vOk ? "" : " :: " + R.violations.slice(0, 6).join(" / ")));
    log.push(`     최솟값 위치: 글자 ${S.fontAt} | 대비 ${S.contrastAt} | 누르는 곳 ${S.tapAt} | 사이 ${S.gapAt}`);
    if (R.kb) {
      const kOk = !R.focusHidden.length && !R.focusObscured.length && !R.broken;
      if (!kOk) failed = true;
      log.push(`${kOk ? "OK  " : "FAIL"} ${R.name}: 포커스 멈춤 ${R.focusStops}곳 · 키 ${R.keys}번 · 포커스 안 보임 ${R.focusHidden.length} · 띠에 가림 ${R.focusObscured.length}` +
        (R.focusHidden.length ? " :: 안 보임 " + R.focusHidden.join(", ") : "") + (R.focusObscured.length ? " :: 가림 " + R.focusObscured.join(", ") : ""));
    }
    results.push(R);
  }
} finally {
  await ev(() => { localStorage.removeItem("pharmacy-web.textSize"); document.documentElement.removeAttribute("data-text-size"); }).catch(() => {});
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  // 노트용 통과표
  console.log("\nTABLE | 실행 | " + (results[0]?.table.map(([n]) => n.split(" ")[0] + " " + (n.split(" ")[1] || "")).join(" | ") || "") + " | 걸린 시간");
  for (const r of results) console.log(`TABLE | ${r.name} | ${r.table.map(([, v]) => v).join(" | ")} | ${r.sec}s`);
  for (const r of results) console.log(`MIN | ${r.name} | ${r.stats.screens}화면 | ${fmt(r.stats)}${r.kb ? ` | 포커스 ${r.focusStops}곳 · 키 ${r.keys}번` : ""}`);
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
