// ego-browser e2e: 전체 여정 + 접근성 실측 (티켓 #118). 시연 페이지(두 번째 탭 /demo)로 2 · 6단계를 끝까지 간다.
//   (#120 · #123 · #124 · #126 · #127) 앱 시작 → 시연 페이지 '네이버 예약 들어옴'(이름 · 번호) → [알림톡 링크 열기] 주소(/r/예약코드) → 앱 시작 → 이름 · 번호(인증번호 없음) → 앱 동의(본인: 필수 3 · 아이 예약: 전체 동의) → '상담까지 n일' · 체크 칸 열림
//   2단계 상담 전 체크 → 보내기 (불편한 곳으로 시작 · 고민 분야로 시작 두 갈래, 맨 앞 '누가 상담받으세요?'(#130)에서 아이를 고르면 아이 이름 → '만 14세 미만' → 보호자 동의(휴대폰 요청 → 시연 페이지 동의 · 곁에서 동의))
//   6단계 시연 페이지 '수령 완료' → 6단계 홈 → 3일째 점검 → 다시 '네이버 예약 들어옴' → 홈의 [상담 전 체크하기] → 두 번째 체크 보내기 → 6단계 홈 (티켓 #148)
//   색 · 모서리 · 글꼴: 수령 전과 상담 전 체크는 지금 디자인(각진 모서리), 6단계 화면은 원문 v13.37R(둥근 모서리)만 쓰는지 화면마다 실제 값으로 잰다 (styleOf)
//   6단계 화면의 자세한 여정은 course · course-cases, 원문 견주기는 compare. 여기서는 이어짐 · 디자인 경계 · 동의를 다시 묻지 않는 것을 본다
//   실행 5번: 휴대폰 · PC × 글자 보통, 휴대폰 · PC × 글자 크게(앱 연결 뒤 내 정보 '글자 크게 보기' — 앱 시작 · 연결 · 동의는 보통 크기로 잼), PC 키보드만(Tab · Shift+Tab · Enter · Space · 글자 입력)
//   6단계 전의 화면(다시 연 상담 전 체크 포함)은 바뀔 때마다 고객 탭을 잰다: 가장 작은 글자 ≥ 11(원문 값, 14 밑은 목록) · 입력 글자 ≥ 16 · 대비 ≥ 4.5 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 가로 넘침 없음 · 끝없이 도는 애니메이션 0
//     (6단계 화면은 원문 값이라 course/kit.mjs의 잣대 — 넘침 · 잘림은 실패, 글자 · 대비 · 누르는 곳은 보고)
//   키보드 실행은 멈춘 곳마다 포커스 표시(외곽선 · 초점 색 밑줄 · 시계 칸 테 — 실제로 그려진 두께 2px 이상)와 고정 띠(아래 탭 · [다음] 띠)에 가리지 않는지도 잰다.
// 실행: e2e/run-e2e.sh journey   (다른 포트: APP=http://127.0.0.1:52xx)
//       일부 실행만: JOURNEY_RUNS=mobile,pc-keyboard e2e/run-e2e.sh journey   (키: mobile · pc · mobile-large · pc-large · pc-keyboard)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://127.0.0.1:5211";
const SHOTS = CFG.shots || "/tmp";

const RUNS = [
  { key: "mobile", name: "휴대폰", w: 390, h: 844, mobile: true, who: "self", start: "body" },
  { key: "pc", name: "PC", w: 1440, h: 900, mobile: false, who: "kid", guardian: "here", start: "goal" },
  { key: "mobile-large", name: "휴대폰 · 글자 크게", w: 390, h: 844, mobile: true, large: true, who: "kid", guardian: "here", start: "goal" },
  { key: "pc-large", name: "PC · 글자 크게", w: 1440, h: 900, mobile: false, large: true, who: "self", start: "body" },
  { key: "pc-keyboard", name: "PC · 키보드만", w: 1440, h: 900, mobile: false, kb: true, who: "kid", guardian: "here", start: "body" },
];
const want = (CFG.runs || "").split(",").map((s) => s.trim()).filter(Boolean);
const runs = want.length ? RUNS.filter((r) => want.includes(r.key)) : RUNS;

const task = await taskSpace(`pharmacy-web e2e journey ${Date.now()}`);
const { makeKit } = await import(CFG.dir + "/course/kit.mjs?t=" + Date.now()); // 6단계 화면을 누르고 재는 도구 (course.ego.js와 같은 것)
const K = await makeKit({ task, CFG, prefix: "journey" });
// p = 고객 탭, d = 시연 조정 페이지(같은 작업 공간의 두 번째 탭). 고객 화면 위에는 시연 판이 없다 (2026-12-15). d에서 누르면 p가 새로 고침 없이 바뀐다.
// 시연 페이지는 내부용이라 키보드만 실행에서도 그냥 누르고, 재지 않는다
const { p, d } = K;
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
const file = (name) => `${SHOTS}/journey-${R.key}-${String(++R.n).padStart(2, "0")}-${name.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`;
const shot = async (name) => { const f = file(name); await p.screenshot({ path: f, fullPage: true }).catch(() => {}); return f; };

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
      // 외곽선이 없으면 실제로 그려진 다른 표시를 잰다: 초점 색(--color-focus)이고 2px 이상이며, 초점이 없을 때(같은 자리에 잠깐 넣은 복제본)와 달라야 한다
      // 색이 바뀌는 짧은 움직임은 끝난 모습으로 잰다
      for (const x of document.getAnimations()) if (x.effect?.getComputedTiming().endTime !== Infinity) x.finish();
      const FOCUS = (() => { const t = document.createElement("i"); t.style.color = "var(--color-focus)"; document.body.append(t); const v = getComputedStyle(t).color; t.remove(); return v; })();
      const rest = (e, get) => { const c = e.cloneNode(true); e.after(c); const v = get(getComputedStyle(c)); c.remove(); return v; };
      const drawn = (a) => {
        // 밑줄 — 입력 칸 자신(.ui-field-input), 또는 그 줄(.check-hw) (사용자 결정 2026-12-18)
        const line = (s) => [s.borderBottomStyle, s.borderBottomWidth, s.borderBottomColor].join(" ");
        for (const e of [a, a.parentElement]) { const s = getComputedStyle(e); if (s.borderBottomStyle !== "none" && parseFloat(s.borderBottomWidth) >= 2 && s.borderBottomColor === FOCUS && rest(e, line) !== line(s)) return true; }
        // 하루 시계 칸 — SVG 테 (사용자 결정 2026-12-21). 그림 배율을 곱한 화면 두께로 잰다
        if (a instanceof SVGGraphicsElement) { const s = getComputedStyle(a), m = a.getScreenCTM(), ink = (s) => s.stroke + s.strokeWidth; return s.stroke === FOCUS && parseFloat(s.strokeWidth) * Math.hypot(m.a, m.b) >= 2 && rest(a, ink) !== ink(s); }
        return false;
      };
      const onBody = !a || a === document.body || a === document.documentElement;
      let stop = null;
      if (!onBody) {
        const st = getComputedStyle(a);
        const ring = (s) => s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
        let visible = (a.matches(":focus-visible") || a.matches('input[type="date"]')) && (ring(st) || st.boxShadow !== "none");
        // 몸 그림 조각(#132)은 테 대신 그 조각을 밝게 칠한다 — 칠이 초점 색인지 본다
        if (!visible && a.matches(".fig-part:focus-visible")) visible = getComputedStyle(a.querySelector("path")).fill === FOCUS;
        // 투명 체크 칸(.ui-check-input)은 옆 상자가 포커스를 보인다
        if (!visible && a.matches(".ui-check-input") && a.nextElementSibling) { const b = getComputedStyle(a.nextElementSibling); visible = ring(b) || b.boxShadow !== "none"; }
        const r = a.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const obscured = !!hit && !a.contains(hit) && !hit.contains(a) && !!hit.closest('[data-testid="main-nav"], .check-foot') && !a.closest('[data-testid="main-nav"], .check-foot');
        if (!visible) visible = drawn(a);
        if (a.matches('h1.check-title[tabindex="-1"]')) visible = true; // 화면이 바뀔 때 읽기용으로 초점만 옮긴 제목 — 누르는 곳이 아니라 테두리가 없다 (원문에도 없음)
        const named = (a.textContent.trim() || a.getAttribute("aria-label") || [...(a.labels || [])].map((l) => l.textContent).join(" ") || `${a.tagName}.${a.className}[${a.type || ""}]`).replace(/\s+/g, " ").slice(0, 24);
        stop = { visible, obscured, name: visible ? named : `${named} (${st.outlineStyle} ${st.outlineWidth}${a.matches(":focus-visible") ? "" : " · focus-visible 아님"})` };
      }
      if (a === t) return { at: true, stop };
      const fwd = onBody || !!(a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { at: false, fwd, stop };
    }, id);
    if (s.gone) throw new Error("누를 요소가 사라졌어요");
    if (s.stop) {
      R.focus++;
      if (!s.stop.visible && !R.hidden.has(s.stop.name)) { R.hidden.add(s.stop.name); R.hiddenShots.push(await shot("포커스-안-보임")); }
      if (s.stop.obscured) R.obscured.add(s.stop.name);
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
      const ten = el.closest(".check-gq-seg--c10") && el.getBoundingClientRect(); // 1~10 한 줄 10칸은 원문 폭이라 높이 44 · 폭 28로 낮춰 봄 (2026-12-30 개발 판단 — 사용자 확인 전)
      if (ten ? ten.height >= 44 && ten.width >= 28 : false) { /* 원문 값 */ } else if (t < minTap) { minTap = t; tapWorst = el.textContent.trim().slice(0, 12) || el.getAttribute("aria-label") || el.tagName; }
    }
  }
  const overlays = [...document.querySelectorAll('[data-testid="main-nav"], .check-foot, .start-actions--sticky')];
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
  // 깜빡임: 끝없이 도는 애니메이션 (Web Animations + CSS animation-iteration-count)
  const infinite = document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).length
    + all.filter((el) => getComputedStyle(el).animationIterationCount.split(",").some((v) => v.trim() === "infinite") && getComputedStyle(el).animationName !== "none").length;
  return {
    minFont, fontWorst, minInputFont: minInputFont === 99 ? null : minInputFont, inputWorst, minTap: Math.round(minTap), tapWorst,
    minGap: Math.round(minGap), gapPair, minContrast: +minContrast.toFixed(2), worst, overflowX: document.documentElement.scrollWidth > innerWidth,
    infinite, large: document.documentElement.getAttribute("data-text-size") === "large",
  };
});
// ───────────── 디자인 경계: 색 · 모서리 · 글꼴 (#148) ─────────────
// 두 디자인의 값은 토큰 파일에서 읽는다. 한쪽에만 있는 색이 다른 쪽 화면에 그려지면 섞인 것
const fs = await import("node:fs/promises");
const SRC = CFG.dir + "/../src/";
const css = { now: await fs.readFile(SRC + "styles/tokens.css", "utf8"), s6: await fs.readFile(SRC + "app/stage6/tokens.css", "utf8") };
const rgba = (hex) => { const n = hex.length < 5 ? [...hex].map((c) => c + c).join("") : hex; const v = n.match(/../g).map((x) => parseInt(x, 16)); return [...v.slice(0, 3), v[3] ?? 255].join(); };
const tokensOf = (text, prefix) => Object.fromEntries([...text.matchAll(new RegExp(`(--${prefix}[\\w-]+):\\s*#([0-9A-Fa-f]{3,8});`, "g"))].map((m) => [m[1], rgba(m[2])]));
const NOW = tokensOf(css.now, "color-"), S6 = tokensOf(css.s6, "s6-");
// 6단계가 일부러 같이 쓰는 지금 토큰 (tokens.css 머리말 '값이 같은 것은 그대로 쓴다') — 6단계 스타일이 부르는 것
const s6Files = (await fs.readdir(SRC + "app/stage6", { recursive: true })).filter((f) => f.endsWith(".css"));
const s6Css = (await Promise.all(s6Files.map((f) => fs.readFile(SRC + "app/stage6/" + f, "utf8")))).join("\n");
const shared = new Set([...s6Css.matchAll(/var\((--color-[\w-]+)/g)].map((m) => NOW[m[1]]));
const onlyNow = Object.entries(NOW).filter(([, v]) => !shared.has(v) && !Object.values(S6).includes(v)), onlyS6 = Object.entries(S6).filter(([, v]) => !Object.values(NOW).includes(v));
// 6단계 스타일의 border-radius가 부르는 값
if (!onlyNow.length || !onlyS6.length) throw new Error("한쪽에만 있는 색이 없어요 — 토큰 파일을 못 읽음");
const S6_RADII = new Set([...s6Css.matchAll(/border-radius:\s*var\((--s6-[\w-]+)\)/g)].map((m) => css.s6.match(new RegExp(`${m[1]}:\\s*([^;]+);`))?.[1]));
const NOW_FONTS = new Set(["Noto Sans KR", "Gothic A1"]), S6_FONTS = new Set(["Noto Sans KR S6", "IBM Plex Sans KR"]); // IBM Plex = 내 경과의 종이 (원문)
const NOW_RADII = new Set(["0px", "16px", "999px", "50%"]); // tokens.css --radius-sm · md · lg = 0, cta 16, 알약 999 + 동그라미
/** 화면에 실제로 그려진 색 · 모서리 · 글꼴. PC의 왼쪽 메뉴는 6단계에서도 지금 디자인이라(설계서 #137) 따로 잰다 */
const styleOf = (scope) => ev((scope) => {
  const roots = [...document.querySelectorAll(scope)];
  const rgba = (c) => { const v = (c.match(/[\d.]+/g) || []).map(Number); return v.length < 3 || v[3] === 0 ? "" : [...v.slice(0, 3), Math.round((v[3] ?? 1) * 255)].join(); };
  const colors = {}, radii = {}, fonts = {}, note = (o, k, e) => { if (k) o[k] ??= (e.textContent.replace(/\s+/g, " ").trim() || e.getAttribute("aria-label") || e.tagName).slice(0, 16); };
  const at = []; // 네모 테두리 단추의 글
  let square = 0, round = 0;
  for (const e of roots.flatMap((r) => [r, ...r.querySelectorAll("*")])) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width < 2 || r.height < 2 || s.visibility === "hidden" || e.closest(".ui-visually-hidden")) continue;
    if (scope !== '[data-testid="main-nav"]' && e.closest('[data-testid="main-nav"]')) continue;
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { note(colors, rgba(s.color), e); note(fonts, s.fontFamily.split(",")[0].replace(/"/g, ""), e); }
    note(colors, rgba(s.backgroundColor), e);
    const line = ["Top", "Right", "Bottom", "Left"].filter((k) => s[`border${k}Style`] !== "none" && parseFloat(s[`border${k}Width`]) > 0 && rgba(s[`border${k}Color`]));
    for (const k of line) note(colors, rgba(s[`border${k}Color`]), e);
    if (e instanceof SVGElement) for (const k of ["fill", "stroke"]) if (s[k] !== "none") note(colors, rgba(s[k]), e);
    // 칸(바탕이나 네 변 선이 있는 24px 이상의 것)과 단추의 모서리
    if (!(e instanceof SVGElement) && (rgba(s.backgroundColor) || line.length === 4) && r.width >= 24 && r.height >= 24 && !e.matches("main, .shell, .s6-frame, .s6-body, .s6-top, .s6-tabs")) {
      const c = s.borderTopLeftRadius;
      note(radii, c, e);
      if (e.matches(".s6-card") && c === "0px") square++, at.push("칸 " + e.textContent.trim().slice(0, 12)); // 6단계의 칸은 늘 둥글다 (20px)
      if (e.matches("button, a")) c !== "0px" ? round++ : line.length === 4 && (square++, at.push(e.textContent.trim().slice(0, 16)));
    }
  }
  return { colors, radii, fonts, square, at, round, s6: document.querySelectorAll(".s6").length };
}, scope);
const mixed = (label, side, st) => {
  const bad = [], other = side === "now" ? onlyS6 : onlyNow;
  for (const [name, v] of other) if (st.colors[v]) bad.push(`${name} 색 '${st.colors[v]}'`);
  for (const [c, at] of Object.entries(st.radii)) if (!(side === "now" ? NOW_RADII.has(c) : S6_RADII.has(c) || c === "50%" || c === "999px" || c === "0px")) bad.push(`모서리 ${c} '${at}'`);
  for (const [f, at] of Object.entries(st.fonts)) if (!(side === "now" ? NOW_FONTS : S6_FONTS).has(f)) bad.push(`글꼴 ${f} '${at}'`);
  if (side === "now" && st.s6) bad.push(`6단계 틀(.s6) ${st.s6}개`);
  if (side === "s6" && st.square) bad.push(`각진 네모 ${st.at.join(", ")}`);
  if (bad.length) R.mixed.push(`${label}: ${[...new Set(bad)].slice(0, 6).join(" · ")}`);
};
/** 지금 디자인 화면인가. 같은 제목의 화면을 6단계에서 다시 열면 첫 방문 때와 모서리 · 글꼴이 같고 새 색이 없어야 한다 */
async function nowDesign(label) {
  const st = await styleOf("body");
  mixed(label, "now", st);
  const t = await title();
  R.nowScreens++;
  R.square += st.square;
  if (!R.second) { for (const k of ["colors", "radii", "fonts"]) Object.assign(R.first[k], st[k]); return; }
  R.nowAgain++;
  const extra = ["colors", "radii", "fonts"].flatMap((k) => Object.keys(st[k]).filter((v) => !(v in R.first[k])).map((v) => `${v} '${st[k][v]}'`));
  if (extra.length) R.mixed.push(`두 번째 · ${t}: 처음 방문 때 없던 것 ${extra.slice(0, 4).join(" · ")}`);
}
/** 6단계 화면인가 (kit의 잣대로 재고 찍은 뒤). 지금 디자인의 표인 각진 네모(테두리 단추 · 칸)가 없어야 한다. (점검 아래의 [보내기] · [처음으로]는 원문도 각진 단추다 — 테두리가 아니라 안쪽 그림자라 여기 세지 않는다. compare가 원문과 견준다) PC 왼쪽 메뉴는 지금 디자인 */
async function s6Design(name) {
  await K.seen(name);
  const st = await styleOf(".s6-frame");
  mixed(name, "s6", st);
  R.s6Screens++;
  R.round += st.round;
  for (const c of Object.keys(st.radii)) R.s6Radii.add(c);
  if (!R.mobile) mixed(`${name} · 왼쪽 메뉴`, "now", { ...(await styleOf('[data-testid="main-nav"]')), s6: 0 });
}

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
  // 사용자 결정(2026-12-28): 원문 v13.69R 값이면 글자 14 · 사이 8 · 대비 4.5에 못 미쳐도 고치지 않고 '옛 기준 밑' 목록으로만 알린다(원문 값인지는 사람이 확인). 글자 11 · 누르는 곳 44 · 사이 4 · 대비 4 밑이면 실패
  const low = [m.minFont < 14 && `글자 ${m.minFont}`, m.minGap < 8 && `누르는 곳 사이 ${m.minGap}`, m.minContrast < 4.5 && `대비 ${m.minContrast} ${m.worst}`].filter(Boolean);
  if (low.length) console.log(`  · 옛 기준 밑 — ${label}: ${low.join(" · ")}`);
  if (m.minFont < 11) bad.push(`글자 ${m.minFont} ${m.fontWorst}`);
  if (m.minInputFont !== null && m.minInputFont < 16) bad.push(`입력 글자 ${m.minInputFont} ${m.inputWorst}`);
  if (m.minTap < 44) bad.push(`누르는 곳 ${m.minTap} (${m.tapWorst})`);
  if (m.minGap < 4) bad.push(`누르는 곳 사이 ${m.minGap} (${m.gapPair})`);
  if (m.minContrast < 4) bad.push(`대비 ${m.minContrast} ${m.worst}`);
  if (m.overflowX) bad.push("가로 넘침");
  // 끝없는 움직임은 원문 그대로 둔다(사용자 결정 2026-12-28) — 실행 요약에 수만 적는다. '동작 줄이기'에서 멈추는지는 motion.ego.js가 본다
  // 글자 크게 보기는 내 정보에 있어 앱 연결 뒤에야 켤 수 있다 (탭 없는 틀 머리는 로고 한 줄, 2026-12-15) — 크게 실행은 켠 뒤부터 잰다 (R.preLarge 동안은 보통 크기)
  if (!!R.large && !R.preLarge !== m.large) bad.push(`글자 크게 ${m.large ? "켜짐" : "꺼짐"}`);
  await nowDesign(label);
  const f = await shot(label);
  if (bad.length) R.violations.push(`${label}: ${bad.join(" · ")} (${f})`);
}
let lastKey = "";
const screenKey = () => ev(() => [
  location.pathname,
  document.querySelector("main h1")?.textContent || "",
  ...[...document.querySelectorAll("main legend")].map((l) => l.textContent),
  document.querySelector("main .check-eyebrow, main .check-sub, main .check-gsteps")?.textContent || "",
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
    const now = [location.pathname, document.querySelector("main h1")?.textContent || "", ...[...document.querySelectorAll("main legend")].map((l) => l.textContent), document.querySelector("main .check-eyebrow, main .check-sub, main .check-gsteps")?.textContent || ""].join("|");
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
    K.equal("브라우저 배율(폭 · 화소 · 확대)", await ev(() => [innerWidth, devicePixelRatio, visualViewport.scale]), [R.w, R.mobile ? 3 : 1, 1]); // 100%가 아니면 잰 값이 틀리다
    await d.click(tid("demo-reset"), { label: "처음으로" });
    await waitSel(tid("start"));
    await seen("앱 시작");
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
    await tapSel(tid("consent-mkt") + " .consent-expander", 0, "광고성 정보 자세히");
    await waitSel(tid("consent-mkt") + " .consent-detail");
    await checkDesign("앱 동의 · 자세히 펼침");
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
    return booked;
  });
}

// ───────────── 2단계: 상담 전 체크 ─────────────
async function guardianScreen() {
  // 원문 :28197 — 보호자가 위 [필수] 보호자(법정대리인) 동의를 직접 누른다 (보호자 휴대폰 문자 동의는 뺌 — 사용자 결정 2026-12-21)
  await tapCheckbox("[필수] 보호자(법정대리인) 동의");
  await waitFn(() => !!document.querySelector("main .guardian-item input:checked"), null);
  await seen("보호자 동의 완료");
}
const BIRTH_KID = `${new Date(Date.now() + 9 * 3600e3).getUTCFullYear() - 10}0301`;
/** 상담 전 체크를 끝까지 보낸다. 6단계(again)에서는 홈의 [상담 전 체크하기]로 열고 6단계 홈으로 돌아온다. 지나온 제목을 돌려준다 */
async function runCheck({ again = false } = {}) {
  if (again) await K.tap("상담 전 체크하기");
  else await tapSel(`a${tid("check-card")}`, 0, "체크 시작하기");
  await waitFn(() => !!document.querySelector("main h1.check-title"), null);
  const path = [];
  let stuck = 0, prev = "";
  for (let i = 0; i < 120; i++) {
    if (path.at(-1) === "보냄") return path;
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
      R.appAsked += await ev(() => [...document.querySelectorAll("main .ui-check")].filter((c) => /만 14세 이상입니다|앱 이용 · 개인정보 수집|건강 관련 민감정보/.test(c.textContent)).length);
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
    else if (t === "무엇부터 이야기할까요?" && (await ev(() => !!document.querySelector("main .check-goal-grid")))) {
      // 아이는 '아이 성장'이 미리 골라져 있다 — 그대로 간다. 골라진 것이 없으면 첫 분야
      const on = await ev(() => document.querySelector('main .check-goal-grid .check-choice[aria-pressed="true"]')?.textContent || "");
      if (R.who === "kid" && !on.includes("아이 성장")) throw new Error(`아이인데 '아이 성장'이 골라져 있지 않아요: '${on}'`);
      if (!on) await tapSel("main .check-goal-grid .check-choice", 0, "첫 분야");
      await seen("체크 · 분야 고름");
      await next();
    } // 분야 카드 — 문 화면과 같은 제목 (원문 ik-goal)
    else if (t === "무엇부터 이야기할까요?") { // 분야 탭을 누르면 [다음] 없이 바로 분야 카드 (사용자 결정 2026-12-18)
      if (R.start === "goal") { await tapText("상담하고 싶은 분야는?", { exact: false }); await waitSel("main .check-goal-grid"); }
      else { await tapText("어디가 아프신가요?", { exact: false }); await next(); } } // 원문 문 두 개 (#135)
    // 분야 추가 확인 — 칸을 하나 고르고, 이어지는 번호 질문은 답하지 않아도 넘어간다 (사용자 결정 2026-12-18 · 2026-12-21)
    else if (t === "분야 추가 확인") {
      if (await ev(() => !!document.querySelector("main .check-gchk-cell") && !document.querySelector('main .check-gchk-cell[aria-pressed="true"], main .check-gchk-cell[aria-checked="true"]'))) { await tapSel("main .check-gchk-cell", 0, "첫 칸"); await seen("체크 · 분야 첫 칸 고름"); }
      await next();
    }
    else if (await ev(() => !!document.querySelector("main .check-more-title"))) { await seen("체크 · 다른 부위는 어떠세요?"); await next(); } // #132 부위를 다 마친 뒤
    else if (t === "어디가 불편하세요?" && !(await ev(() => !!document.querySelector("main .check-sub")))) { await tapText("머리 · 얼굴", { exact: false }); await seen("체크 · 몸 그림 고름"); await next(); }
    else if (t === "그 밖에 불편한 곳" && !(await ev(() => !!document.querySelector("main .check-sub")))) { await tapText("더 이상 불편한 곳이 없어요", { exact: false }); await next(); }
    else if (t === "가장 불편한 것 하나") { await tapSel("main .check-pri .check-map-row", 0, "첫 고민"); await seen("체크 · 1순위 고름"); await next(); }
    else if (t === "보통 몇 시에 자고 몇 시에 일어나세요?") { await next(); } // 하루 시계는 비워도 넘어간다 (질문 4개 · 사용자 결정 2026-12-21)
    else if (t === "진단받은 질환 · 해당하는 것 모두") { await tapText("없음"); await next(); }
    else if (t === "마지막으로 확인해 주세요") { await next(); await waitFn(() => document.querySelector("main h1")?.textContent === "체크를 보냈어요.", null); await seen("체크를 보냈어요"); await tapText("처음 화면으로", { kind: "link" });
      if (again) await K.see("상담 전 체크 완료"); else await waitFn(() => document.querySelector('[data-testid="check-card"]')?.dataset.state === "sent", null);
      path.push("보냄"); }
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

// ───────────── 6단계: 수령 완료 → 점검 → 다시 예약 → 두 번째 체크 ─────────────
const store = (k) => K.stored(k);
const CONSENT = "정보 이용에 동의해 주세요";
async function journey() {
  await resetAndBook();
  const name = R.who === "kid" ? "김하준" : "김지수";
  let first, consent;
  await phase(`2단계 상담 전 체크(${R.start === "goal" ? "고민 분야로 시작" : "불편한 곳으로 시작"}${R.who === "kid" ? ` · 아이 · 보호자 곁에서 동의` : ""}) → 보내기`, async () => {
    first = await runCheck();
    await seen("체크 보낸 홈");
    const sent = Object.values((await store("check.sent")) || {})[0]?.answers;
    if (!sent) throw new Error("보낸 답이 없어요");
    if (R.who === "kid" && sent.target !== "kid") throw new Error("대상: " + sent.target);
    if ((sent.start === "goal") !== (R.start === "goal")) throw new Error("갈래: " + sent.start);
    if ((R.who === "kid") !== first.includes(CONSENT)) throw new Error(`첫 체크의 동의 화면: ${first.join(" → ")}`); // 아이는 보호자 동의, 본인은 앱 동의로 충분
    consent = await store("link.consent");
    return `${first.length}화면 · ${first.slice(0, 4).join(" → ")} …`;
  });
  await phase(`상담 · 수령 완료 → 6단계 홈 '${name}님 · 오늘 1일째' (디자인이 바뀐다)`, async () => {
    if (await ev(() => !!document.querySelector(".s6"))) throw new Error("수령 전인데 6단계 틀이 있어요");
    await K.pickup({ child: R.who === "kid" ? name : "" });
    await K.h1(`${name}님 · 오늘 1일째`);
    await K.see(["잡힌 예약이 없어요", "내 현재 상태 · 상담 날 기준"]);
    await s6Design("6단계 홈 1일째");
    if (R.large && !(await ev(() => document.documentElement.dataset.textSize === "large"))) throw new Error("글자 크게가 꺼졌어요");
  });
  await phase("6단계 탭 상담 · 내 경과 · 내 정보 — 동의를 다시 묻지 않고 받은 동의가 켜진 채", async () => {
    for (const t of ["상담", "내 경과", "내 정보"]) { await K.tab(t); await s6Design(t); }
    await K.gone("동의 내용을 한 번만 확인해 주세요"); // 동의 기록이 없는 손님에게만 뜨는 칸
    if (R.who !== "kid") await K.flip("점검 알림 받기", true); // 필수만 동의한 손님은 꺼져 있다 — 켜야 점검을 답한다 (전체 동의한 아이 실행은 이미 켜짐)
    else if (!(await K.isOn("점검 알림 받기"))) throw new Error("처음에 받은 알림 동의가 꺼져 보여요");
    await K.tap("동의 내역");
    await K.see("정보 동의 관리", ".s6-top");
    const rows = await ev(() => [...document.querySelectorAll("main .s6-body li button[aria-pressed]")].map((b) => [b.textContent.replace(/\s+/g, " ").trim().slice(0, 24), b.getAttribute("aria-pressed") === "true"]));
    const need = rows.filter(([t]) => t.startsWith("필수"));
    if (!need.length || need.some(([, on]) => !on)) throw new Error("필수 동의가 꺼져 보여요: " + JSON.stringify(rows));
    if (need.some(([t]) => t.includes("보호자")) !== (R.who === "kid")) throw new Error("보호자 동의 줄: " + JSON.stringify(rows));
    await s6Design("동의 내역");
    await K.tap("뒤로"); // 휴대폰의 동의 내역에는 아래 탭이 없다 (원문)
    await K.h1("내 정보");
    await K.tab("홈");
    return `필수 ${need.length}줄 켜짐${R.who === "kid" ? " (보호자 동의 포함)" : ""}`;
  });
  await phase("3일째 점검: 답하기 → 보내기 → 홈의 현재 상태에 보인다", async () => {
    await K.toDay(3);
    await K.h1("오늘 3일째");
    await K.openAnswer();
    await K.h1(K.D[0]);
    await s6Design("점검 불편");
    await K.choose(K.D[0], 6, 1, 5);
    await K.choose(K.D[1], 2, 2, 5);
    await K.toSafety("편해졌어요");
    await s6Design("점검 안전 확인");
    await K.tap("보내기");
    await K.h1("답변 고마워요");
    await s6Design("점검 완료");
    await K.tap("홈으로");
    await K.h1("님 · ");
    await K.scoresAre(6, 2);
    await s6Design("점검 뒤 홈");
  });
  await phase("다시 '네이버 예약 들어옴' → 6단계 홈의 내 예약에 [상담 전 체크하기]", async () => {
    await d.fill(tid("demo-naver-name"), "김지수");
    await d.fill(tid("demo-naver-phone"), "010-1234-5678");
    const r = await demo("demo-naver-booking");
    if (!/확정/.test(r)) throw new Error("네이버 예약 " + r);
    await K.see("상담 전 체크하기");
    await s6Design("다시 예약한 홈");
    return r;
  });
  await phase("홈의 [상담 전 체크하기] → 상담 전 체크는 지금 디자인 → 두 번째 체크 보내기 → 6단계 홈 '상담 전 체크 완료'", async () => {
    R.second = true;
    R.appAsked = 0;
    lastKey = "";
    const again = await runCheck({ again: true });
    R.second = false;
    if (!R.nowAgain) throw new Error("두 번째 체크를 재지 못했어요");
    await K.h1(`${name}님 · 오늘 3일째`);
    await K.scoresAre(6, 2); // 두 번째 체크를 보내도 복약 기록은 그대로
    await s6Design("두 번째 체크 보낸 홈");
    const sent = Object.keys((await store("check.sent")) || {});
    if (sent.length !== 2) throw new Error(`보낸 체크 ${sent.length}건`);
    const now = await store("link.consent");
    K.equal("앱 동의 기록(다시 받지 않음)", [now.req, now.at], [consent.req, consent.at]);
    R.again = again;
    return `${again.length - 1}화면 · ${again.slice(0, 5).join(" → ")} …`;
  });
  await phase("처음에 한 앱 동의를 6단계에서 다시 묻지 않는다", async () => {
    if (R.appAsked) throw new Error(`앱 동의 ${R.appAsked}줄을 다시 물어요`);
    if (R.who !== "kid" && R.again.includes(CONSENT)) throw new Error(`'${CONSENT}'가 다시 나와요`);
  });
  // 사용자가 맡겨 정함(2026-12-23): 보호자 동의는 예약마다 새로 받는다 (src/client/index.ts check.guardian = 예약 id별 · #130) — 한 번 받은 동의를 다음 예약에 이어 써도 되는지 담당자가 확인하기 전까지
  if (R.who === "kid") await phase("같은 아이라도 두 번째 예약에서 보호자 동의를 새로 받는다", async () => {
    if (!R.again.includes(CONSENT)) throw new Error("두 번째 예약에서 보호자 동의를 받지 않았어요");
  });
}

const fmt = (S) => `글자 ${S.minFont} · 입력 ${S.minInput === 99 ? "-" : S.minInput} · 대비 ${S.minContrast} · 누르는 곳 ${S.minTap} · 사이 ${S.minGap} · 끝없는 애니메이션 ${S.infinite}`;
const results = [];
try {
  for (const run of runs) {
    R = { ...run, broken: false, table: [], violations: [], n: 0, focus: 0, keys: 0, hidden: new Set(), hiddenShots: [], obscured: new Set(),
      mixed: [], appAsked: 0, first: { colors: {}, radii: {}, fonts: {} }, nowScreens: 0, nowAgain: 0, s6Screens: 0, square: 0, round: 0, s6Radii: new Set(), whole: !run.mobile,
      stats: { screens: 0, minFont: 99, minInput: 99, minTap: 999, minGap: 999, minContrast: 99, infinite: 0 } };
    K.R = R; // 6단계 도구도 같은 실행에 센다
    lastKey = "";
    await device(R.w, R.h, R.mobile);
    const t0 = Date.now();
    await journey();
    R.sec = Math.round((Date.now() - t0) / 1000);
    const S = R.stats;
    const vOk = R.violations.length === 0;
    if (!vOk) failed = true;
    log.push(`${vOk ? "OK  " : "FAIL"} ${R.name}: 기준 위반 ${R.violations.length}건 · ${S.screens}화면 · ${fmt(S)}` + (vOk ? "" : " :: " + R.violations.join(" / ")));
    log.push(`     최솟값 위치: 글자 ${S.fontAt} | 대비 ${S.contrastAt} | 누르는 곳 ${S.tapAt} | 사이 ${S.gapAt}`);
    if (R.nowScreens && !R.square) R.mixed.push("지금 디자인에 네모 테두리 단추가 하나도 없어요"); // 잣대가 헛돌지 않는지
    if (R.s6Screens && !(R.s6Radii.has("20px") && R.s6Radii.has("28px") && R.round)) R.mixed.push("6단계에 둥근 칸 20px · 큰 단추 28px가 없어요");
    const mOk = !R.mixed.length && R.nowAgain > 0; // 두 번째 체크까지 가야 다 잰 것
    if (!mOk) failed = true;
    log.push(`${mOk ? "OK  " : "FAIL"} ${R.name}: 디자인 안 섞임 — 지금 디자인 ${R.nowScreens}화면(6단계에서 다시 연 체크 ${R.nowAgain}) 네모 테두리 단추 ${R.square} · 6단계 ${R.s6Screens}화면 둥근 단추 ${R.round} · 모서리 ${[...R.s6Radii].join(" ")}` + (R.mixed.length ? " :: " + R.mixed.join(" / ") : ""));
    if (R.kb) {
      const kOk = !R.hidden.size && !R.obscured.size && !R.broken;
      if (!kOk) failed = true;
      log.push(`${kOk ? "OK  " : "FAIL"} ${R.name}: 포커스 멈춤 ${R.focus}곳 · 키 ${R.keys}번 · 포커스 안 보임 ${R.hidden.size} · 띠에 가림 ${R.obscured.size}` +
        (R.hidden.size ? ` :: 안 보임 ${[...R.hidden].join(", ")} (${R.hiddenShots.join(" ")})` : "") + (R.obscured.size ? " :: 가림 " + [...R.obscured].join(", ") : ""));
    }
    results.push(R);
  }
} finally {
  await ev(() => { localStorage.removeItem("pharmacy-web.textSize"); document.documentElement.removeAttribute("data-text-size"); }).catch(() => {});
  await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
  console.log(log.join("\n"));
  K.report();
  // 노트용 통과표
  console.log("\nTABLE | 실행 | " + (results[0]?.table.map(([n]) => n.split(" ")[0] + " " + (n.split(" ")[1] || "")).join(" | ") || "") + " | 걸린 시간");
  for (const r of results) console.log(`TABLE | ${r.name} | ${r.table.map(([, v]) => v).join(" | ")} | ${r.sec}s`);
  for (const r of results) console.log(`MIN | ${r.name} | ${r.stats.screens}화면 | ${fmt(r.stats)}${r.kb ? ` | 포커스 ${r.focus}곳 · 키 ${r.keys}번` : ""}`);
  console.log("RESULT " + (failed ? "FAIL" : "PASS"));
  await task.finish({ keep: [] });
}
