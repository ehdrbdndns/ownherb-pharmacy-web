// 6단계 e2e(course · course-cases)가 같이 쓰는 도구 (티켓 #147): 누르기(손가락 · 마우스 · 키보드만) · 시연 페이지 · 화면마다 재기와 스크린샷.
//   재는 것은 원문 견주기의 잣대(compare/capture.inpage.js)를 그대로 쓴다: 가로 넘침 · 잘린 글자 = 실패,
//   글자 14px · 누르는 곳 44px · 대비 4.5에 못 미치는 것 = 보고만 (원문 값이라 고치지 않는다 — 설계서 #137).
//   오류(잡히지 않은 오류 · console.error)와 'undefined' 같은 글도 실패다.
const fs = await import("node:fs/promises");

/** 화면 속 도우미 — 문서가 열릴 때마다 들어간다 */
const INPAGE = `(() => {
  window.__errs = [];
  addEventListener("error", (e) => __errs.push("오류 " + e.message));
  addEventListener("unhandledrejection", (e) => __errs.push("잡히지 않은 오류 " + (e.reason?.message || e.reason)));
  const ce = console.error; console.error = (...a) => { __errs.push("console.error " + String(a[0]).slice(0, 160)); ce.apply(console, a); };
  const clean = (t) => (t || "").replace(/\\s+/g, " ").trim();
  window.__name = (el) => clean(el.getAttribute("aria-label") || (el.getAttribute("aria-labelledby") || "").split(" ").map((i) => i && document.getElementById(i)?.textContent).join(" ") || [...(el.labels || [])].map((l) => l.textContent).join(" ") || el.textContent);
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  const CSS = { button: "button:not([role])", link: "a[href]", radio: "[role=radio]", switch: "[role=switch]", radiogroup: "[role=radiogroup]", textbox: "textarea, input:not([type=checkbox])", checkbox: "input[type=checkbox], [role=checkbox]" };
  window.__find = ({ role, name, starts, group, scope }) => {
    let root = [...document.querySelectorAll(scope || "main")].find(shown) || document;
    if (group) root = [...root.querySelectorAll(CSS.radiogroup)].find((g) => shown(g) && __name(g) === group);
    return root ? [...root.querySelectorAll(CSS[role])].filter((e) => shown(e) && (starts ? __name(e).startsWith(name) : __name(e) === name)) : [];
  };
})()`;

/**
 * 원문 모양이라 고치지 못하는 잘린 글자 — 실패 대신 '사용자에게 물을 것'으로 보고한다. 보통 글자일 때만, 이 칸에서만.
 * 모양을 바꾸기로 하면 이 목록에서 뺀다
 */
const KNOWN_CLIPS = [
  { sel: ".s6-consult-q", why: "상담 탭의 내 질문은 한 줄 뒤 '…' (원문 v13.37R .h37-qa)" },
];

/** 서울 날짜 'YYYY-MM-DD' */
const kst = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
/** 지금 물으면 영업시간(10:30~20:00) 안에 need분을 다 채워 답할 수 있나 — 실제 시계로 돌므로 때에 따라 화면 글이 다르다 (사용자 결정(2026-12-23)) */
export const answersInTime = (need) => { const t = new Date(Date.now() + 9 * 3600e3), m = t.getUTCHours() * 60 + t.getUTCMinutes(); return m >= 630 && m + need <= 1200; };

export async function makeKit({ task, CFG, prefix }) {
  const APP = CFG.app || "http://127.0.0.1:5211", SHOTS = CFG.shots || "/tmp";
  const p = (await task.pages())[0] ?? (await task.newPage()); // 고객 탭
  const d = await task.newPage(); // 시연 페이지 탭 — 상담실이 할 일. 누르면 고객 탭이 새로 고침 없이 바뀐다
  await p.cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
  const capture = await fs.readFile(CFG.dir + "/compare/capture.inpage.js", "utf8");
  for (const source of [INPAGE, capture]) await p.cdp("Page.addScriptToEvaluateOnNewDocument", { source });
  await d.goto(APP + "/demo", { timeout: 30000 });

  const log = [], small = { font: new Map(), contrast: new Map(), tap: new Map() }, asks = new Map();
  const K = { p, d, APP, log, failed: false, R: null };
  const ev = (K.ev = (fn, a = null) => p.evaluate(fn, a));
  const waitFn = (K.waitFn = (fn, a = null, ms = 8000) => p.waitForFunction(fn, a, { timeout: ms }));
  const text = (K.text = (sel = "main") => ev((s) => [...document.querySelectorAll(s)].map((e) => e.textContent).join(" | ").replace(/\s+/g, " ").trim(), sel));
  K.path = () => ev(() => location.pathname);
  /** 글이 보일 때까지 — 안 보이면 지금 화면의 글과 함께 실패 */
  const see = (K.see = async (t, sel = "main") => {
    for (const x of [t].flat())
      await waitFn(([x, s]) => [...document.querySelectorAll(s)].some((e) => e.textContent.replace(/\s+/g, " ").includes(x)), [x, sel]).catch(async () => { throw new Error(`'${x}'이(가) 안 보여요 — 보이는 글: ${(await text(sel)).slice(0, 160)}`); });
  });
  K.gone = async (t) => { const now = await text(); for (const x of [t].flat()) if (now.includes(x)) throw new Error(`'${x}'이(가) 보여요`); };
  const h1 = (K.h1 = (t) => see(t, "main h1"));
  const equal = (K.equal = (what, got, want) => { const [g, w] = [got, want].map((x) => JSON.stringify(x)); if (g !== w) throw new Error(`${what}: ${g} — 기대 ${w}`); });

  // ───────────── 실행 · 단계 ─────────────
  /** 한 실행(크기 · 글자 크기 · 키보드)을 시작한다: 저장된 것을 지우고 배율 100%를 확인한다 */
  K.begin = async (run) => {
    K.R = { focus: 0, keys: 0, hidden: new Set(), n: 0, start: Date.now(), broken: false, ...run };
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: run.w, height: run.h, deviceScaleFactor: 2, mobile: !!run.mobile });
    await p.cdp("Emulation.setTouchEmulationEnabled", run.mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
    await d.click('[data-testid="demo-reset"]', { label: "처음으로" });
    await p.goto(APP + "/", { timeout: 30000 });
    await K.clearSize();
    await p.reload({ timeout: 30000 });
    const z = await ev(() => [innerWidth, devicePixelRatio, visualViewport.scale]);
    equal("브라우저 배율(폭 · 화소 · 확대)", z, [run.w, 2, 1]);
  };
  /** 글자 크게는 시연 '처음으로'가 지우지 않는 기기 설정이라 따로 지운다 */
  K.clearSize = () => ev(() => localStorage.removeItem("pharmacy-web.textSize")).catch(() => {});
  /** 한 단계. 앞 단계가 실패한 실행의 나머지는 건너뛴다 */
  K.phase = async (name, fn) => {
    const label = `${K.R.name}: ${name}`;
    if (K.R.broken) return void log.push("SKIP " + label);
    try {
      const r = await fn();
      log.push("OK   " + label + (r ? " :: " + r : ""));
    } catch (e) {
      K.failed = K.R.broken = true;
      log.push(`FAIL ${label} :: ${String(e.message || e).split("\n")[0]} (주소 ${await K.path().catch(() => "?")})`);
      await p.screenshot({ path: `${SHOTS}/${prefix}-${K.R.key}-FAIL.png` }).catch(() => {});
    }
  };
  K.end = async () => {
    const R = K.R;
    if (R.kb && !R.broken) {
      if (R.hidden.size) { K.failed = true; log.push(`FAIL ${R.name}: 포커스 표시가 안 보이는 곳 :: ${[...R.hidden].join(" · ")}`); }
      else log.push(`OK   ${R.name}: 멈춘 곳마다 포커스 표시 :: ${R.focus}곳 · 키 ${R.keys}번`);
    }
    log.push(`== ${R.name} ${Math.round((Date.now() - R.start) / 1000)}초`);
  };
  K.finish = async () => {
    await K.clearSize();
    await p.cdp("Emulation.clearDeviceMetricsOverride", {}).catch(() => {});
    console.log(log.join("\n"));
    K.report();
    console.log("RESULT " + (K.failed ? "FAIL" : "PASS"));
    await task.finish({ keep: [] });
  };
  /** 원문 값이라 실패로 치지 않고 보고만 하는 것 */
  K.report = () => {
    for (const [k, label] of [["font", "글자 14px 미만"], ["contrast", "대비 4.5 미만"], ["tap", "누르는 곳 44px 미만"]]) {
      console.log(`보고 ${label}: ${small[k].size}`);
      for (const [what, where] of small[k]) console.log(`       ${what}  (${where})`);
    }
    console.log(`보고 잘린 글자 (원문 모양 — 사용자에게 물을 것): ${asks.size}`);
    for (const [why, what] of asks) console.log(`       ${why} :: ${what}`);
  };

  // ───────────── 화면 재기 · 스크린샷 ─────────────
  /** 지금 화면을 재고 찍는다. 본문이 스크롤되면 맨 아래도 찍는다 */
  K.seen = async (name) => {
    await ev(() => document.fonts.ready.then(() => 1));
    // 한 번 도는 움직임은 끝으로 보낸다 — 다 그려진 화면을 재고 찍는다 (끝없이 숨 쉬는 푸른빛 번짐은 그대로)
    await ev(() => document.getAnimations().forEach((a) => { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); }));
    await ev(() => document.querySelectorAll("[data-tap]").forEach((e) => delete e.dataset.tap)); // 누른 자리의 번지는 빛 — 앱도 끝나면 지운다
    await ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))));
    const m = await ev((known) => {
      const f = document.querySelector(".s6-frame");
      if (!f) return { none: true };
      const c = window.__capture(f), b = f.querySelector(".s6-body");
      const lum = (c) => { const g = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * g(c[0]) + 0.7152 * g(c[1]) + 0.0722 * g(c[2]); };
      const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      const runs = [];
      for (const q of c.chars) { const l = runs.at(-1), k = [q.fs, q.color, q.bg].join("|"); if (l && l.k === k && Math.abs(l.y - q.y) < 4) l.t += q.ch; else runs.push({ k, t: q.ch, y: q.y, fs: q.fs, r: Math.round(cr(q.color, q.bg) * 100) / 100 }); }
      const doc = document.documentElement, big = doc.dataset.textSize === "large";
      const knownOf = (t) => (big ? undefined : known.find((k) => [...f.querySelectorAll(k.sel)].some((e) => e.textContent.trim().startsWith(t.split(" → ")[0])))?.why);
      return {
        asks: c.clipped.map((t) => [t, knownOf(t)]).filter(([, why]) => why),
        overflow: [...c.overflow, ...(doc.scrollWidth > innerWidth ? [`문서 ${doc.scrollWidth}>${innerWidth}`] : [])], clipped: c.clipped.filter((t) => !knownOf(t)), errs: window.__errs.splice(0),
        split: [...f.querySelectorAll("*")].filter((e) => !e.children.length && /^\d+$/.test(e.textContent.trim()) && e.getClientRects().length).filter((e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((r) => Math.round(r.y))).size > 1; }).map((e) => e.textContent.trim()),
        odd: (f.innerText.match(/undefined|NaN|null|\[object|시연/) || [])[0],
        font: runs.filter((r) => r.fs < 13.99).map((r) => `${r.t.slice(0, 24)} ${r.fs}px`),
        contrast: runs.filter((r) => r.r < 4.5).map((r) => `${r.t.slice(0, 24)} ${r.r}`),
        tap: c.taps.filter((t) => Math.min(t.w, t.h) < 43.9).map((t) => `${t.text} ${Math.round(t.w)}×${Math.round(t.h)}`),
        scroll: b ? b.scrollHeight - b.clientHeight : 0, at: b?.scrollTop ?? 0,
      };
    }, KNOWN_CLIPS);
    if (m.none) throw new Error(`${name}: 6단계 화면이 아니에요`);
    for (const k of Object.keys(small)) for (const x of m[k]) if (!small[k].has(x)) small[k].set(x, `${K.R.key} · ${name}`);
    const file = `${SHOTS}/${prefix}-${K.R.key}-${String(++K.R.n).padStart(2, "0")}-${name.replace(/[ ·/]+/g, "-")}`;
    const clip = await ev(() => { const r = document.querySelector(".s6-frame").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    const shot = async (path) => fs.writeFile(path, Buffer.from((await p.cdp("Page.captureScreenshot", { format: "png", ...(K.R.whole ? {} : { clip: { ...clip, scale: 1 } }) })).data, "base64"));
    await shot(file + ".png");
    for (const [t, why] of m.asks) if (!asks.has(why)) asks.set(why, `${t} · ${file}.png`);
    if (m.scroll > 4) {
      await ev(() => { document.querySelector(".s6-body").scrollTop = 1e5; });
      await shot(file + ".bottom.png");
      await ev((y) => { document.querySelector(".s6-body").scrollTop = y; }, m.at);
    }
    const bad = [...m.overflow.map((x) => "가로 넘침 " + x), ...m.clipped.map((x) => "잘린 글자 " + x), ...m.split.map((x) => `두 줄로 갈라진 숫자 ${x}`), ...m.errs, ...(m.odd ? [`이상한 글 '${m.odd}'`] : [])];
    if (bad.length) throw new Error(`${name}: ${bad.join(" / ")}`);
  };
  /** 이 글이 두 줄로 갈라지지 않았는가 (본문의 글 한 덩이 안에서) */
  K.oneLine = async (t) => {
    const n = await ev((t) => {
      const w = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
      for (let x = w.nextNode(); x; x = w.nextNode()) {
        const i = x.data.replace(/\u00a0/g, " ").indexOf(t);
        if (i < 0 || !x.parentElement.getClientRects().length) continue;
        const r = document.createRange();
        r.setStart(x, i);
        r.setEnd(x, i + t.length);
        return new Set([...r.getClientRects()].map((q) => Math.round(q.y))).size;
      }
      return 0;
    }, t);
    if (n !== 1) throw new Error(n ? `'${t}'이(가) ${n}줄로 갈라져요` : `'${t}'이(가) 안 보여요`);
  };
  /** 새로 고쳐도 같은 글이 보이는가 */
  K.survives = async () => {
    const before = await text("#main .s6-body");
    await p.reload({ timeout: 30000 });
    await waitFn((t) => document.querySelector("#main .s6-body")?.textContent.replace(/\s+/g, " ").trim() === t, before).catch(async () => { throw new Error(`새로 고침 뒤 달라요: ${(await text()).slice(0, 200)} — 앞: ${before.slice(0, 200)}`); });
  };

  // ───────────── 누르기 ─────────────
  let mark = 0;
  /** 이름으로 하나를 찾아 표시를 단다 (조금 늦게 나오면 기다린다) */
  const find = async (q) => {
    await waitFn((q) => window.__find(q).length > 0, q).catch(async () => { throw new Error(`${q.role} '${q.name}'이(가) 없어요 — 보이는 글: ${(await text()).slice(0, 160)}`); });
    const id = "e" + ++mark;
    const r = await ev(([q, id]) => { const all = window.__find(q); all[0].dataset.e2e = id; if (all[0].closest(".s6-body")) all[0].scrollIntoView({ block: "nearest" }); /* 아래 탭 밑에 있으면 손님처럼 밀어 올린다 */ return { n: all.length, off: !!all[0].disabled }; }, [q, id]);
    if (r.n !== 1) throw new Error(`${q.role} '${q.name}'이(가) ${r.n}개예요`);
    return { sel: `[data-e2e="${id}"]`, off: r.off };
  };
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); K.R.keys++; } };
  /** 키보드만: Tab · Shift+Tab으로 옮긴다. 멈춘 곳마다 포커스 표시가 보이는지 본다 */
  const tabTo = async (sel) => {
    for (let i = 0; i < 80; i++) {
      const s = await ev((sel) => {
        const t = document.querySelector(sel), a = document.activeElement, none = !a || a === document.body;
        if (!t) return { gone: true };
        // 화면이 바뀐 뒤 초점을 받아 두는 제목 · 판(tabindex=-1)은 누르는 곳이 아니라 테두리가 없다
        const c = none || a.tabIndex < 0 || !a.closest(".s6-shell") ? null : getComputedStyle(a); // 6단계 화면만 — 앞 단계는 journey가 잰다
        return { at: a === t, stop: !!c, ring: !c || (c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2) || c.boxShadow !== "none", name: none ? "" : window.__name(a).slice(0, 24), fwd: none || !!(a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) };
      }, sel);
      if (s.gone) throw new Error("누를 곳이 사라졌어요");
      if (s.stop) { K.R.focus++; if (!s.ring) K.R.hidden.add(s.name); }
      if (s.at) return;
      await key(s.fwd ? "Tab" : "Shift+Tab");
    }
    throw new Error("키보드로 닿지 않아요 (Tab 80번)");
  };
  const tap = (K.tap = async (name, { role = "button", ...q } = {}) => {
    const t = await find({ role, name, ...q });
    if (t.off) throw new Error(`'${name}'이(가) 막혀 있어요`);
    if (!K.R.kb) return void (await p.click(t.sel, { label: name.slice(0, 30) }));
    await tabTo(t.sel);
    await key(role === "switch" || role === "checkbox" ? "Space" : "Enter");
  });
  /** 막혀 있는가 */
  K.off = async (name) => { if (!(await find({ role: "button", name })).off) throw new Error(`'${name}'이(가) 눌려요`); };
  /** 라디오 묶음에서 하나 고르기. 키보드는 묶음에 Tab으로 들어가 화살표로 (첫 칸은 Space) */
  K.pick = async (group, name) => {
    const want = String(name), t = await find({ role: "radio", group, name: want });
    if (!K.R.kb) await p.click(t.sel, { label: want });
    else {
      const [from, to] = await ev((sel) => {
        const t = document.querySelector(sel), all = [...t.closest("[role=radiogroup]").querySelectorAll("[role=radio]")], at = all.findIndex((r) => r.tabIndex === 0);
        document.querySelectorAll("[data-e2e-in]").forEach((e) => e.removeAttribute("data-e2e-in"));
        all[at].setAttribute("data-e2e-in", "");
        return [at, all.indexOf(t)];
      }, t.sel);
      await tabTo("[data-e2e-in]");
      if (from === to) await key("Space"); else await key(to > from ? "ArrowRight" : "ArrowLeft", Math.abs(to - from));
    }
  };
  K.picked = (group) => ev((group) => window.__find({ role: "radiogroup", name: group })[0] && [...window.__find({ role: "radiogroup", name: group })[0].querySelectorAll("[role=radio]")].find((r) => r.getAttribute("aria-checked") === "true")?.textContent, group);
  K.write = async (name, value) => {
    const t = await find({ role: "textbox", name });
    if (!K.R.kb) return void (await p.fill(t.sel, value));
    await tabTo(t.sel);
    await key("End");
    await key("Backspace", await ev((sel) => document.querySelector(sel).value.length, t.sel)); // 앞에 쓴 것은 지우고 다시
    await p.keyboard.type(value);
  };
  K.isOn = (name) => ev((name) => window.__find({ role: "switch", name })[0]?.getAttribute("aria-checked") === "true", name);
  /** 켜기 단추를 누르고 바뀔 때까지 */
  K.flip = async (name, on) => {
    equal(`'${name}' 누르기 전`, await K.isOn(name), !on);
    await tap(name, { role: "switch" });
    await waitFn(([n, on]) => window.__find({ role: "switch", name: n })[0]?.getAttribute("aria-checked") === String(on), [name, on]);
  };
  const TAB_H1 = { 홈: "님 · ", 상담: "상담", "내 경과": "내 경과", "내 정보": "내 정보" };
  K.tab = async (name) => { await tap(name, { role: "link", scope: K.R.mobile ? 'nav[aria-label="아래 메뉴"]' : '[data-testid="main-nav"]' }); await h1(TAB_H1[name]); };

  // ───────────── 시연 페이지 ─────────────
  const demo = (K.demo = async (id) => { await d.click(`[data-testid="${id}"]`, { label: id }); return d.evaluate(() => document.querySelector('[data-testid="demo-result"]').textContent); });
  /** n일째로 (홈에서). 고객 탭이 새로 고침 없이 따라온다 */
  K.toDay = async (n) => {
    await d.fill('[data-testid="demo-days"]', String(n - K.day));
    await demo("demo-advance");
    K.day = n;
  };
  /** 수령 완료 (오늘 = 1일째). 14일치면 점검 날은 3 · 7 · 21일째 */
  K.pickup = async ({ preset = "tang-2", child = "", noDosing = false } = {}) => {
    await d.selectOption('[data-testid="demo-pickup-preset"]', { value: preset });
    await d.fill('[data-testid="demo-pickup-child"]', child);
    await d.selectOption('[data-testid="demo-pickup-dosing"]', { value: noDosing ? "none" : "set" });
    const r = await demo("demo-pickup-done");
    if (!r.includes("수령 ·")) throw new Error(r);
    K.day = 1;
    K.started = Date.now();
  };
  /** 다른 탭(시연)에서 저장소를 채운다 — 화면으로는 #148이 지나가는 앞 단계(연결 · 상담 전 체크)를 끝낸 손님으로 시작할 때만 */
  K.seed = (values) => d.evaluate((v) => { for (const [k, x] of Object.entries(v)) localStorage.setItem("pharmacy-web:" + k, JSON.stringify(x)); }, values);
  K.stored = (k) => ev((k) => JSON.parse(localStorage.getItem("pharmacy-web:" + k)), k);
  /** n일째의 날짜 '12/24' */
  K.dateOf = (n) => { const [, m, dd] = kst(K.started + (n - 1) * 864e5).split("-").map(Number); return `${m}/${dd}`; };

  // ───────────── 6단계 화면에서 되풀이하는 것 ─────────────
  /** 홈의 '내 현재 상태': [①아침 얼굴 붓기9/10, …] */
  K.scores = () => ev(() => [...document.querySelectorAll('main section[aria-label="내 현재 상태"] li')].map((x) => x.textContent.replace(/\s+/g, " ").trim()));
  K.D = ["① 아침 얼굴 붓기", "② 식후 더부룩"];
  K.scoresAre = async (a, b) => {
    const want = [`①아침 얼굴 붓기${a}/10`, `②식후 더부룩${b}/10`];
    await waitFn((w) => [...document.querySelectorAll('main section[aria-label="내 현재 상태"] li')].map((x) => x.textContent.replace(/\s+/g, " ").trim()).join() === w, want.join()).catch(async () => equal("홈의 현재 점수", await K.scores(), want));
  };
  K.openAnswer = async () => { await h1("님 · "); await tap("오늘 상태 답하기"); };
  K.progressAt = (n, total) => waitFn(([n, t]) => document.querySelector("[role=progressbar]")?.getAttribute("aria-valuetext") === `${t} 가운데 ${n}`, [n, total]).catch(async () => { throw new Error(`점검 ${n} / ${total}이 아니에요: ${await ev(() => document.querySelector("[role=progressbar]")?.getAttribute("aria-valuetext"))}`); });
  /** 고르고 다음 문항으로. 처음 고르면 저절로 넘어가고, 키보드 화살표로 고르면 [다음]을 누른다 */
  K.choose = async (group, v, n, total) => {
    await K.progressAt(n, total);
    await K.pick(group, v);
    if (K.R.kb && v !== 0 && v !== "편해졌어요" && v !== "대체로 그랬어요") await tap("다음");
    await K.progressAt(n + 1, total);
  };
  /** 앞말은 첫 점검이면 '약을 드신 뒤로', 아니면 '지난 점검 뒤로' */
  K.OVERALL = "전체적으로 어떠세요?";
  K.chooseOverall = async (v, n, total) => {
    await h1(K.OVERALL);
    await K.choose(await ev(() => document.querySelector("main h1").textContent), v, n, total);
  };
  K.ON_TIME = "정해진 때에 챙겨 드셨나요?";
  K.chooseOnTime = async (v, n, total) => {
    await h1(K.ON_TIME);
    await K.choose(K.ON_TIME, v, n, total);
  };
  K.SAFETY = { new: "새로 생긴 이상 증상이 있었나요?", dia: "하루 3번 이상 묽은 변을 본 날이 있었나요?", med: "새로 먹기 시작한 약 · 건강기능식품이 있나요?", pg: "생리 예정일이 지났거나 임신 가능성이 생겼나요?" };
  /** 전반 답 → 정한 때 → 안전 확인([모두 아니요] 뒤 yes만 예)까지. 보내기는 누르지 않는다 */
  K.toSafety = async (overall, yes = [], onTime = "대체로 그랬어요") => {
    await K.chooseOverall(overall, 3, 5);
    await K.chooseOnTime(onTime, 4, 5);
    await K.off("보내기");
    await tap("모두 아니요");
    for (const k of yes) await K.pick(K.SAFETY[k], "예");
  };
  return K;
}
