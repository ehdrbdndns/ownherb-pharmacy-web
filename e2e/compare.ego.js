// ego-browser e2e: 6단계 원문 견주기 (티켓 #144). 원문 파일과 우리 모음(/stage6/<화면>/<상태>)을 나란히 열어 '칠해진 것'을 재고 견준다.
//   견주는 것: 문구 · 순서 · 자리 · 크기 · 글자 크기와 굵기 · 색 · 모서리 · 간격(자리로) · 그림 + 마지막에 화면 그림(8px 칸 평균 색)
//   compare/allow.mjs(설계서 항목 · 결정 번호가 붙은 허락 목록) 밖의 차이는 실패. 가로 넘침 · 잘린 글자도 실패.
//   글자 14px · 누르는 곳 44px · 대비 4.5에 못 미치는 것은 보고만 한다 (원문 값이라 고치지 않는다).
// 실행: ORIGINAL=/…/ownherb-pharmacy-v13.69R.html e2e/run-e2e.sh compare      (원문 파일은 저장소의 raw/에 있다. 앱 폴더에는 두지 않는다)
//       <상태>.red.png = 겹쳐서 다른 점을 빨갛게 칠한 그림
//       STATES=home,ask-1$ 처럼 이름(정규식, 쉼표)으로 일부만 · APP=http://127.0.0.1:5207
// 결과: $SHOTS/compare/<상태>.orig.png · .ours.png(스크롤되면 .bottom도) · <상태>.json · small.json(작은 글자 · 단추 · 대비 목록)
const CFG = globalThis.E2E || {};
const APP = CFG.app || "http://127.0.0.1:5211", OUT = (CFG.shots || "/tmp") + "/compare", DIR = CFG.dir, ORIGINAL = CFG.original;
const fs = await import("node:fs/promises"), { existsSync } = await import("node:fs");
const stop = (why) => { console.log("FAIL " + why + "\nRESULT FAIL"); };

if (!ORIGINAL) stop("원문 파일 경로가 없어요 — ORIGINAL=/…/ownherb-pharmacy-v13.69R.html 을 주세요. 견주지 않았습니다");
else if (!existsSync(ORIGINAL)) stop(`원문 파일이 없어요: ${ORIGINAL} — 견주지 않았습니다`);
else await main();

async function main() {
  const bust = "?t=" + Date.now();
  const { compare, everyTime, shiftOriginal, decodePng, redOverlay, hotCells, hotAreas } = await import(DIR + "/compare/diff.mjs" + bust);
  const { ALLOW, NO_TWIN, OURS_ONLY, PIXEL } = await import(DIR + "/compare/allow.mjs" + bust);
  const lib = await fs.readFile(DIR + "/compare/capture.inpage.js", "utf8"), back = await fs.readFile(DIR + "/compare/copyback.inpage.js", "utf8"), driver = await fs.readFile(DIR + "/compare/original.inpage.js", "utf8");
  await fs.mkdir(OUT, { recursive: true });
  const only = (CFG.states || "").split(",").filter(Boolean).map((s) => new RegExp("^" + s));

  const task = await taskSpace(`pharmacy-web e2e compare ${APP.split(":").pop()} ${Date.now()}`);
  const A = (await task.pages())[0] ?? (await task.newPage()), B = await task.newPage(); // 원문 · 우리
  let failed = false;
  const used = new Set(), small = {}, copied = new Set(); let copyKeys = [];
  const bad = (m) => { failed = true; console.log("FAIL " + m); };
  // 알림 글은 2.2초 뒤 사라진다 → 재는 동안 붙잡아 둔다 (양쪽 똑같이)
  const HOLD = `(() => { const t = window.setTimeout; window.setTimeout = function (f, ms, ...a) { return ms === 2200 && window.__holdToast !== false ? 0 : t.call(window, f, ms, ...a); }; })()`;
  // 원문(v13.57~)은 오늘 날짜를 따라 화면 날짜를 옮기고 2027-01-08에 동작이 바뀐다 → 원문 탭의 오늘을 2026-12-28로 고정한다 (흐르는 시간은 그대로)
  const PIN = `(() => { const D = Date, t0 = D.now(), base = new D(2026, 11, 28, 14, 32).getTime(), now = () => base + (D.now() - t0); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }; })()`;
  const size = async (p, w, h) => { await p.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: false }); await p.cdp("Emulation.setScrollbarsHidden", { hidden: true }); };
  /** 브라우저 배율 100%인지 — 아니면 잰 값이 모두 틀린다 */
  const zoom100 = async (p, w, who) => { const z = await p.evaluate(() => [innerWidth, devicePixelRatio]); if (z[0] !== w || z[1] !== 2) throw new Error(`${who} 브라우저 배율이 100%가 아님 (폭 ${z[0]}/${w} · dpr ${z[1]}/2)`); };
  const shot = async (p, clip) => Buffer.from((await p.cdp("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } })).data, "base64");

  try {
    await size(A, 1600, 1100); await size(B, 390, 800);
    // 뒤에 있는 탭은 화면 갱신과 시계가 느려져 원문의 색 손보기가 다르게 돈다 → 둘 다 앞에 있는 탭처럼 돌린다
    for (const p of [A, B]) await p.cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
    // 뒤의 고리는 그림 안에서 움직여 멈춰 세울 수 없다 → '동작 줄이기'로 양쪽 다 멈춘 그림을 견준다. 움직임은 motion.ego.js가 견준다
    for (const p of [A, B]) await p.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await A.cdp("Page.addScriptToEvaluateOnNewDocument", { source: PIN });
    await A.cdp("Page.addScriptToEvaluateOnNewDocument", { source: HOLD }); await B.cdp("Page.addScriptToEvaluateOnNewDocument", { source: HOLD });
    await A.goto("file://" + ORIGINAL, { timeout: 60000 });
    await A.waitForFunction(() => typeof renderKq === "function" && !!window.H37, undefined, { timeout: 30000 });
    await A.waitForTimeout(1500);
    // '다음에 누를 곳'을 알리는 시연용 테(동작 줄이기일 때 멈춘 3px)는 앱의 것이 아니다
    await A.evaluate(() => { const s = document.createElement("style"); s.textContent = "#kq .ph-foot * { outline: none !important; }"; document.head.append(s); });
    await A.evaluate(lib); await A.evaluate(driver);
    await zoom100(A, 1600, "원문");
    await B.goto(APP + "/stage6", { timeout: 30000 });
    await B.waitForSelector(".stage6-board", { timeout: 15000 });
    await zoom100(B, 390, "우리");
    const fps = await A.evaluate(() => new Promise((r) => { const t = performance.now(); let n = 0; (function f() { if (performance.now() - t > 500) r(n * 2); else { n++; requestAnimationFrame(f); } })(); setTimeout(() => r(n * 2), 900); }));
    if (fps < 25) throw new Error(`원문 탭의 화면 갱신이 느림 (초당 ${fps}) — 색 손보기 차례가 달라져 견줄 수 없음`);

    // 견줄 상태 = 모음에 있는 것 모두. 글자 크게는 이름에 -big이 있는 것 + 아래 더함(모음은 ?big=1로 본다)
    const urls = await B.evaluate(() => [...document.querySelectorAll(".stage6-row a")].map((a) => a.getAttribute("href")).filter((h) => /^\/stage6\/[^/]+\/[^/]+$/.test(h)).map((h) => h.split("/").slice(2)));
    const list = urls.filter(([s, id]) => s !== "parts" && !/-pc(-|$)/.test(id) && !OURS_ONLY[id]) /* PC 배치는 원문에 없다 */.map(([screen, id]) => ({ screen, id, ours: id, orig: id.replace(/-big(?=-|$)/, ""), big: /-big/.test(id) }));
    const add = (screen, id, base) => list.push({ screen, id, ours: base, orig: base, big: true });
    add("home", "home-big", "home-default"); add("home", "home-big-four", "home-four"); add("consult", "consult-big", "consult-default"); add("consult", "consult-big-herbs-open", "consult-herbs-open"); add("consult", "consult-big-taking", "consult-taking"); add("checkin", "checkin-big-timing", "checkin-timing");
    add("ask", "ask-big-1", "ask-1"); add("ask", "ask-big-2", "ask-2-filled");
    const BIG = { "me-consent-card": "me-consent-card", me: "me-default", progress: "progress-default", "progress-four": "progress-four", "checkin-score": "checkin-score-1", condition: "condition-picked", consents: "consents" };
    for (const s of list) { if (s.big && BIG[s.orig]) s.orig = BIG[s.orig]; if (NO_TWIN[s.id]) s.orig = NO_TWIN[s.id].base; }
    const [part, parts] = (CFG.part || "1/1").split("/").map(Number); // PART=1/2 — 나눠 같이 돌린다 (같은 SHOTS). 마지막에 끝난 쪽이 '안 쓰인 허락'을 합쳐서 본다
    const todo = list.filter((s) => !only.length || only.some((r) => r.test(s.id))).filter((_, i) => i % parts === part - 1);
    if (!todo.length) throw new Error("견줄 상태가 없음");

    const hit = (rule, v) => rule === undefined || (rule instanceof RegExp ? rule.test(v) : rule === v);
    /** 허락 목록에 있는 차이인가 → 그 줄 번호 */
    const allowed = (s, d) => {
      const i = ALLOW.findIndex((w) => w.states.test(s.id) && hit(w.kind, d.kind) && hit(w.what, d.what) && hit(w.orig, d.orig) && hit(w.ours, d.ours));
      return i < 0 ? null : "A" + i;
    };

    // 원문은 같은 상태도 두 모습으로 그린다: 천천히 가서 그린 것(0) → 간격을 바꿔 가며(ms) 다시 그린 것. 우리 것이 그 가운데 하나와 같으면 같은 것이다
    const DRAWS = [0, 60, 30, 110, 200, 0, 16, 320, 0, 60, 45, 0, 90, 60, 0].slice(0, +CFG.draws || undefined); // DRAWS=1 — 값을 뽑아 볼 때만. 성패는 전부 그려서 가른다
    let pass = 0; const mixed = [];
    for (const s of todo) {
      try {
        // ── 우리
        await B.goto(`${APP}/stage6/${s.screen}/${s.ours}${s.big ? "?big=1" : ""}`, { timeout: 30000 });
        await B.waitForSelector(".s6-frame", { timeout: 15000 });
        await B.evaluate(lib);
        await B.evaluate(() => document.fonts.ready.then(() => 1));
        await B.waitForTimeout(450);
        await zoom100(B, 390, "우리");
        // 점검 · 질문 화면은 글을 다듬었다 (결정 20): 새 글 그대로 넘침 · 잘림을 먼저 재고, 원문 글로 되돌려 모양을 견준다
        let copy = null;
        if (s.screen === "checkin" || s.screen === "ask") {
          await B.evaluate(back);
          copy = await B.evaluate(() => { __freeze(); return __capture(document.querySelector(".s6-frame")); });
          await fs.writeFile(`${OUT}/${s.id}.copy.png`, await shot(B, { x: 0, y: 0, width: 390, height: 800 }));
          (await B.evaluate(() => __copyBack())).forEach((k) => copied.add(k));
          copyKeys = await B.evaluate(() => __COPY_KEYS);
          await B.evaluate(() => document.fonts.ready.then(() => 1));
          await B.waitForTimeout(150);
        }
        const b = await B.evaluate(() => { __freeze(); for (const x of [...document.documentElement.children, ...document.body.children]) if (!/^(HEAD|BODY|SCRIPT)$/.test(x.tagName) && x.id !== "root") x.style.setProperty("display", "none", "important"); /* 브라우저가 얹은 번역 단추는 앱이 아니다 */ const f = document.querySelector(".s6-frame"), m = f.querySelector(".s6-body"); return { cap: __capture(f), scroll: [m.clientHeight, m.scrollHeight], large: document.documentElement.dataset.textSize === "large" }; });
        if (b.large !== s.big) throw new Error("글자 크게가 안 맞음");
        const full = { x: 0, y: 0, width: 390, height: 800 }, pb = [await shot(B, full)], over = b.scroll[1] - b.scroll[0];
        if (over > 2) { await B.evaluate(() => { document.querySelector(".s6-body").scrollTop = 1e5; }); await B.waitForTimeout(80); pb.push(await shot(B, full)); }

        // ── 원문
        const draws = [], cells = [];
        let diffs, rule, left, pix, best; // best: 우리와 가장 덜 다른 그림 — 저장해서 눈으로 볼 것
        for (const gap of DRAWS) {
          if (gap) await A.evaluate((ms) => window.__redraw(ms), gap); else await A.evaluate(([n, big]) => window.__reach(n, big), [s.orig, s.big]);
          await A.waitForTimeout(900);
          const a = await A.evaluate(() => {
            __freeze(); const q = document.getElementById("kq"), m = q.querySelector(".ph-main"), w = document.getElementById("w-kq"); m.scrollTop = 0;
            // 화면이 반 px에 걸치면 글자가 다르게 그려진다 → 정수 자리로
            w.style.position = "relative"; w.style.left = w.style.top = "0px"; const g = q.getBoundingClientRect(); w.style.left = Math.round(g.x + scrollX) - g.x - scrollX + "px"; w.style.top = Math.round(g.y + scrollY) - g.y - scrollY + "px";
            scrollTo(0, scrollY + q.getBoundingClientRect().bottom - innerHeight + 10); const r = q.getBoundingClientRect();
            return { cap: __capture(w, q), clip: { x: r.x + scrollX, y: r.y + scrollY + 44, width: 390, height: 800 }, scroll: [m.clientHeight, m.scrollHeight] };
          });
          const orig = shiftOriginal(a.cap), pa = [await shot(A, a.clip)], so = a.scroll[1] - a.scroll[0];
          if (so > 2) { await A.evaluate(() => { document.querySelector("#kq .ph-main").scrollTop = 1e5; }); await A.waitForTimeout(80); pa.push(await shot(A, a.clip)); }
          const now = compare(orig, b.cap, { loose: s.big }), add = (kind, what, o, u) => now.push({ kind, what, orig: o, ours: u, x: 0, y: 0, at: [], units: [{ key: kind + what }] });
          if (!s.big && Math.abs(so - over) > 2) add("스크롤", "본문 넘침", String(so), String(over));
          for (const o of copy?.overflow ?? []) if (!b.cap.overflow.includes(o)) add("넘침", o, "", "가로로 넘침 (새 글)");
          for (const o of copy?.clipped ?? []) if (!b.cap.clipped.includes(o)) add("잘림", o, "", "글자 잘림 (새 글)");
          b.cap.overflow.forEach((o) => add("넘침", o, "", "가로로 넘침"));
          b.cap.clipped.forEach((o) => add("잘림", o, a.cap.clipped.some((c) => c.split(" → ")[0] === o.split(" → ")[0]) ? "원문도 잘림" : "", "글자 잘림"));
          const own = now.filter((d) => !allowed(s, d)), n = own.length; if (!best || n < best.n) best = { a, orig, pa, n, own };
          draws.push(now); for (const down of gap ? [0, 2] : [0]) cells.push(s.big ? [] : pa.slice(0, pb.length).map((x, i) => hotCells(decodePng(x), decodePng(pb[i]), { down }))); // 글자 크게는 자리가 밀려 그림으로는 견주지 못한다
          diffs = everyTime(draws); rule = diffs.map((d) => allowed(s, d)); left = diffs.filter((_, i) => !rule[i]);
          const skip = diffs.flatMap((d, i) => (rule[i] ? d.at : []));
          pix = [0, 1].flatMap((i) => (cells.every((c) => c[i]) ? hotAreas(cells.map((c) => c[i]), i ? skip.map((q) => [q[0], q[1] - so, q[2], q[3]]) : skip).map((q) => ({ ...q, i })) : []));
          pix = pix.filter((q) => { const k = PIXEL.findIndex((w) => w.states.test(s.id) && q.x >= w.box[0] && q.y >= w.box[1] && q.x + q.w <= w.box[2] && q.y + q.h <= w.box[3] && q.max <= w.max); if (k >= 0) used.add("P" + k); return k < 0; });
          // 여러 번을 겹쳐 같다고 하기 전에, 한 번에 통째로 같은 그림이 나오는지 여섯 번까지는 더 그려 본다
          if (!left.length && !pix.length && (!best.n || draws.length >= 6)) break;
        }
        rule.forEach((r) => r && used.add(r));
        const { orig, pa } = best;
        for (const [n, l] of [["orig", pa], ["ours", pb]]) for (let i = 0; i < l.length; i++) await fs.writeFile(`${OUT}/${s.id}${i ? ".bottom" : ""}.${n}.png`, l[i]);
        const red = redOverlay(decodePng(pa[0]), decodePng(pb[0])); await fs.writeFile(`${OUT}/${s.id}.red.png`, red.png);
        small[s.id] = smallOf(b.cap);
        await fs.writeFile(`${OUT}/${s.id}.json`, JSON.stringify({ ...s, tries: draws.length, single: best.own, scroll: [best.a.scroll, b.scroll], diffs, left, pix, rule, orig, ours: b.cap }));
        if (!left.length && !pix.length) { pass++; if (best.n) mixed.push(`${s.id}(${best.n})`); console.log(`OK   ${s.id}${diffs.length ? ` :: 허락된 차이 ${diffs.length}` : ""}${best.n ? ` :: 한 번에 같은 그림은 없음 (가장 가까운 것 ${best.n}곳)` : ""}`); continue; }
        bad(`${s.id} :: 다름 ${left.length} · 그림 ${pix.length} · 다른 점 ${red.share}%`);
        left.slice(0, 40).forEach((d) => console.log(`       ${d.kind} (${d.x},${d.y}) ${d.what}: ${d.orig} → ${d.ours}`));
        if (left.length > 40) console.log(`       … ${left.length - 40}개 더 (${s.id}.json)`);
        pix.slice(0, 12).forEach((q) => console.log(`       그림${q.i ? "(맨 아래)" : ""} (${q.x},${q.y} ${q.w}×${q.h}) 색 차이 ${q.max}`));
      } catch (e) { bad(`${s.id} :: ${String(e.message || e).split("\n")[0]}`); }
    }
    if (parts > 1) await fs.writeFile(`${OUT}/used-${part}.json`, JSON.stringify([[...used], [...copied], copyKeys]));
    let all = true;
    for (let i = 1; i <= parts; i++) if (i !== part) {
      const o = await fs.readFile(`${OUT}/used-${i}.json`, "utf8").then(JSON.parse, () => null);
      if (!o) { all = false; continue; }
      o[0].forEach((k) => used.add(k)); o[1].forEach((k) => copied.add(k)); if (o[2].length) copyKeys = o[2];
    }
    if (parts > 1) console.log(all ? "== 나눈 것을 모두 합쳐 안 쓰인 허락을 본다" : "== 다른 쪽이 아직 돌고 있다 — 안 쓰인 허락은 마지막에 끝난 쪽이 본다");
    if (!only.length && all) { const stale = [...ALLOW.map((w, i) => ["A" + i, w.why + " " + (w.what ?? "")]), ...PIXEL.map((w, i) => ["P" + i, w.why])].filter(([k]) => !used.has(k)); stale.forEach(([, w]) => bad(`안 쓰인 허락: ${w}`)); copyKeys.filter((k) => !copied.has(k)).forEach((k) => bad(`안 쓰인 글 되돌리기: ${k}`)); }
    await fs.writeFile(`${OUT}/small${parts > 1 ? "-" + part : ""}.json`, JSON.stringify(small, null, 1));
    reportSmall(small);
    console.log(`보고 여러 번 그린 것을 겹쳐야 같은 상태: ${mixed.length} ${mixed.join(" ")}`);
    console.log(`== 견준 상태 ${todo.length} · 통과 ${pass} · 실패 ${todo.length - pass} · 허락 ${ALLOW.length + PIXEL.length}줄`);
  } catch (e) { bad(String(e.message || e).split("\n")[0]); } finally {
    console.log("RESULT " + (failed ? "FAIL" : "PASS"));
    await task.finish({ keep: [] });
  }

  /** 글자 14 · 누르는 곳 44 · 대비 4.5 미만 (보고만) */
  function smallOf(cap) {
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const runs = []; for (const c of cap.chars) { const p = runs[runs.length - 1], k = [c.fs, c.color, c.bg].join("|"); if (p && p.k === k && Math.abs(p.y - c.y) < 4) p.text += c.ch; else runs.push({ k, text: c.ch, y: c.y, fs: c.fs, ratio: Math.round(cr(c.color, c.bg) * 100) / 100 }); }
    return { font: runs.filter((r) => r.fs < 13.99).map((r) => [r.text, r.fs]), contrast: runs.filter((r) => r.ratio < 4.5).map((r) => [r.text, r.ratio]), tap: cap.taps.filter((t) => Math.min(t.w, t.h) < 43.9).map((t) => [t.text, Math.round(t.w), Math.round(t.h)]) };
  }
  function reportSmall(all) {
    for (const [key, label] of [["font", "글자 14px 미만"], ["contrast", "대비 4.5 미만"], ["tap", "누르는 곳 44px 미만"]]) {
      const seen = new Map(); for (const [id, v] of Object.entries(all)) for (const e of v[key]) { const k = e.join(" "); if (!seen.has(k)) seen.set(k, id); }
      console.log(`보고 ${label}: ${seen.size}`); [...seen].slice(0, 60).forEach(([k, id]) => console.log(`       ${k}  (${id})`));
    }
  }
}
