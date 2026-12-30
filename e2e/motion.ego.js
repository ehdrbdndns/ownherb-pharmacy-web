// ego-browser e2e: 효과 견주기 — 원문과 우리 앱의 같은 효과를 붙잡아, 시작부터 끝까지 열한 시점(0 · 10 · … · 100%)으로 옮겨 가며 그려진 값을 견준다.
//   견주는 것: 시간 · 반복 횟수 · 투명도 · 크기(scale) · 빛(filter) · 드러남(clip-path) + 누른 뒤 언제 시작하는지(보고만)
//   뒤의 고리와 물결은 그림 파일이 원문과 같은지는 brand.test.ts가 보고, 여기서는 고리가 화면에서 정말 움직이고 동작 줄이기에서 멈추는지를 본다.
// 실행: ORIGINAL=/…/ownherb-pharmacy-v13.69R.html e2e/run-e2e.sh motion      결과: $SHOTS/motion.json
const CFG = globalThis.E2E || {}, APP = CFG.app || "http://127.0.0.1:5211";
const fs = await import("node:fs/promises"), { existsSync } = await import("node:fs");
if (!CFG.original || !existsSync(CFG.original)) console.log("FAIL 원문 파일이 없어요 — ORIGINAL을 주세요\nRESULT FAIL");
else await main();

async function main() {
  const { decodePng, hotCells } = await import(CFG.dir + "/compare/diff.mjs?t=" + Date.now());
  const driver = await fs.readFile(CFG.dir + "/compare/original.inpage.js", "utf8");
  const task = await taskSpace(`pharmacy-web e2e motion ${APP.split(":").pop()} ${Date.now()}`);
  const A = (await task.pages())[0] ?? (await task.newPage()), B = await task.newPage(), D = await task.newPage(); // 원문 · 우리 · 시연 페이지
  const only = (CFG.states || "").split(",").filter(Boolean), want = (k) => !only.length || only.includes(k); // STATES=6 또는 2 — 한 단계만 (따로 띄워 같이 돌리면 빠르다)
  let failed = false; const report = {};
  const bad = (m) => { failed = true; console.log("FAIL " + m); };

  // 화면 속 도구. __arm(이름, 고르개): 그 효과가 나타나는 첫 화면에서 붙잡아 한 번에 잰다 (원문은 누르면 곧 다시 그려 효과가 사라진다)
  const LIB = `(() => {
    const scale = (t) => { const m = t.match(/matrix\\(([-\\d.e]+)/); return m ? +m[1] : 1; };
    const sample = (a, span) => {
      const e = a.effect.target, ps = a.effect.pseudoElement, t = a.effect.getComputedTiming();
      // 같은 칸에 겹친 다른 효과는 시작 전으로 돌려 놓는다
      const rest = e.getAnimations({ subtree: true }).filter((x) => x !== a && x.effect.target === e && x.effect.pseudoElement === ps); rest.forEach((x) => { x.pause(); x.currentTime = -1; });
      a.pause(); const dur = span || t.duration, out = [];
      for (let i = 0; i <= 10; i++) { a.currentTime = t.delay + Math.min(dur * i / 10, t.iterations === Infinity ? 1e9 : t.duration - 0.01); const c = getComputedStyle(e, ps); out.push([+(+c.opacity).toFixed(3), +scale(c.transform).toFixed(3), c.filter, c.clipPath.replace(/url\\(.*\\)/, "url")]); }
      rest.forEach((x) => x.play()); a.play();
      return { ms: dur, times: t.iterations === Infinity ? "계속" : t.iterations, out };
    };
    window.__arm = (name, sel, span) => { const t0 = performance.now(); window.__got = null;
      const f = () => { if (window.__got) return; for (const a of document.getAnimations()) { const e = a.effect && a.effect.target; if (a.animationName !== name || !e || !e.matches(sel)) continue; window.__got = { after: Math.round(performance.now() - t0), ...sample(a, span) }; return; } if (performance.now() - t0 < 4000) requestAnimationFrame(f); else window.__got = { none: true }; }; f(); };
    window.__see = (sel, text) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && (!text || e.textContent.replace("✓", "").trim().startsWith(text)))[0];
    window.__down = (sel, text) => { const e = __see(sel, text); if (!e) throw new Error("없음: " + sel + " " + (text || "")); e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); };
    window.__hit = (sel, text) => { const e = __see(sel, text); if (!e) throw new Error("없음: " + sel + " " + (text || "")); e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); e.click(); };
  })()`;
  const grab = async (p, name, sel, span, act) => {
    await p.evaluate(([n, s, t]) => window.__arm(n, s, t), [name, sel, span || 0]);
    if (act) await p.evaluate(([s, t, only]) => (only ? window.__down : window.__hit)(s, t), act); // only = 손을 대기만 한다 (누른 자리의 빛은 손을 대는 순간 켜진다)
    await p.waitForFunction(() => !!window.__got, undefined, { timeout: 6000 });
    return p.evaluate(() => window.__got);
  };
  const near = (a, b) => a.every((v, i) => (typeof v === "number" ? Math.abs(v - b[i]) <= 0.012 : v === b[i]));
  const same = (label, o, u) => {
    report[label] = { orig: o, ours: u };
    if (o.none || u.none) return bad(`${label} :: ${o.none ? "원문" : "우리"}에서 효과를 못 찾음`);
    const off = o.out.map((v, i) => (near(v, u.out[i]) ? "" : `${i * 10}% ${JSON.stringify(v)} → ${JSON.stringify(u.out[i])}`)).filter(Boolean);
    if (o.ms !== u.ms || o.times !== u.times) off.unshift(`시간 ${o.ms}ms ×${o.times} → ${u.ms}ms ×${u.times}`);
    if (off.length) bad(`${label} :: ${off.join(" / ")}`); else console.log(`OK   ${label} :: ${u.ms}ms ×${u.times} · 11시점 같음 · 시작 ${o.after} → ${u.after}ms`);
  };
  const each = async (label, orig, ours) => { try { const o = await orig(); same(label, o, await ours()); } catch (e) { bad(`${label} :: ${String(e.message || e).split("\n")[0]}`); } };
  // 눈에 보이는 단추 · 탭 · 체크 줄을 모두 눌러 본다: 너비의 2.4배 빛이 단추 밖까지 퍼지는지. 숨쉬는 빛이 있는 켜진 주 단추(ready)만 없다
  const washAll = async (label, root, ready) => {
    const r = await B.evaluate(([root, ready]) => {
      const out = { n: 0, bad: [] };
      for (const e of document.querySelectorAll(`:is(${root}) :is(button, a:not(.logo), .ui-check)`)) {
        if (!e.getClientRects().length || e.disabled) continue;
        e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        const c = getComputedStyle(e), a = getComputedStyle(e, "::after"), on = /wash/.test(a.animationName), want = !e.matches(ready), name = (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 16) + "." + e.className;
        const wide = parseFloat(a.width) / e.clientWidth;
        out.n++;
        if (on !== want) out.bad.push(name + (want ? " 빛 없음" : " 빛이 있으면 안 됨"));
        else if (want && (Math.abs(parseFloat(a.width) - 2.4 * e.clientWidth) > 1.3 /* clientWidth는 정수라 ±0.5px */ || Math.abs(parseFloat(a.height) - parseFloat(a.width)) > 1 || c.overflow !== "visible" || a.zIndex !== "-1" || c.position === "static" || parseFloat(a.borderTopWidth) || a.boxShadow !== "none" || !a.backgroundImage.includes("0.42"))) out.bad.push(`${name} 크기 ×${wide.toFixed(2)} ${a.height} ${c.overflow} ${c.position}`);
      }
      return out;
    }, [root, ready]);
    if (r.bad.length || !r.n) bad(`${label} :: ${r.bad.join(" / ") || "단추가 없음"}`); else console.log(`OK   ${label} :: 누를 수 있는 곳 ${r.n}개 모두`);
  };
  const size = (p, w, h) => p.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const media = (p, v) => p.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: v }] });
  const wait = (p, ms) => p.waitForTimeout(ms);

  try {
    await size(A, 1600, 1100); await size(B, 390, 800); await size(D, 900, 900);
    for (const p of [A, B, D]) { await p.cdp("Emulation.setFocusEmulationEnabled", { enabled: true }); await media(p, "no-preference"); }
    await B.cdp("Page.addScriptToEvaluateOnNewDocument", { source: LIB });
    await Promise.all([A.goto("file://" + CFG.original, { timeout: 60000 }), B.goto(APP + "/stage6", { timeout: 30000 }), D.goto(APP + "/demo", { timeout: 30000 })]);
    await A.waitForFunction(() => typeof renderKq === "function" && !!window.H37, undefined, { timeout: 30000 });
    await wait(A, 1500); await A.evaluate(LIB); await A.evaluate(driver);
    const reach = (n) => A.evaluate((n) => window.__reach(n, false), n);
    const cell = async (path) => { await B.goto(`${APP}/stage6/${path}`, { timeout: 30000 }); await B.waitForSelector(".s6-frame", { timeout: 15000 }); };

    if (want("6")) {
    await B.waitForSelector("a[href*='/stage6/']", { timeout: 15000 });
    const all = await B.evaluate(() => [...new Set([...document.querySelectorAll("a[href*='/stage6/']")].map((a) => new URL(a.href).pathname.split("/stage6/")[1]))]);
    const [part, parts] = (CFG.part || "1/1").split("/").map(Number); // PART=1/2 · 2/2를 다른 포트로 같이 돌리면 화면을 나눠 누른다
    for (const s of all.filter((_, i) => i % parts === part - 1)) { await cell(s); await washAll(`6 누름 빛 ${s}`, ".s6-frame", ".s6-foot-btn[data-ready]"); }
    // ── 6단계
    await reach("checkin-score-1"); await cell("checkin/checkin-score-1");
    await each("6 점검 단추 줄 뒤 숨쉬기", () => grab(A, "b8breath", "#kq .ph-foot"), () => grab(B, "s6-breath", ".s6-foot-row"));
    await each("6 고른 칸이 튐", () => grab(A, "pickPop", "#kq button", 0, ['#kq .g6-on [data-act="rp29S"][data-v="7"]']), () => grab(B, "s6-pick", ".s6-score button", 0, [".s6-score button", "7"]));
    await reach("checkin-score-1-picked"); await cell("checkin/checkin-score-1-picked");
    await each("6 켜진 단추 숨쉬기", () => grab(A, "b8breath", "#kq .ph-cta"), () => grab(B, "s6-breath", ".s6-foot-btn"));
    const bloom = () => A.evaluate(() => { const e = window.__see("#kq .ph-cta.b8ready") || window.__see("#ik .b8ready"); e.classList.remove("b8bloom"); void e.offsetWidth; e.classList.add("b8bloom"); });
    await each("6 켜질 때 피어남", async () => { await bloom(); return grab(A, "b8bloom", "#kq .ph-cta", 1300); }, async () => { await cell("checkin/checkin-score-1-picked"); return grab(B, "s6-bloom", ".s6-foot-btn", 1300); });
    await each("6 누른 자리의 빛", () => grab(A, "b8tap", "*", 0, ["#kq .ph-foot button", "이전", true]), () => grab(B, "s6-wash", "*", 0, [".s6-foot-prev", "", true]));
    await reach("ask-1"); await cell("ask/ask-1");
    await each("6 질문 첫 칸 숨쉬기", () => grab(A, "b8breath", "#kq .h31-cat"), () => grab(B, "s6-breath", ".s6-ask-cats button"));

    // 복용 시간 알림: 고른 단추가 튀고 누른 자리에 빛이 퍼진다. 카카오톡 미리 보기는 원문도 움직임 없이 바로 열린다
    await reach("alarm-taking"); await cell("alarm/alarm-taking");
    await each("6 알림 받는 사람이 튐", () => grab(A, "pickPop", '#kq [data-act="f36To"][data-v="guard"]', 0, ["#kq [data-act=f36To]", "보호자"]), () => grab(B, "s6-pick", ".s6-pair button", 0, [".s6-pair button", "보호자"]));
    await each("6 알림 누른 자리의 빛", () => grab(A, "b8tap", "*", 0, ["#kq .f36-pvb", "", true]), () => grab(B, "s6-wash", "*", 0, [".s6-alarm-preview", "", true]));

    // ── 뒤의 고리: 1.6초 사이에 움직이고, 동작 줄이기에서는 멈춘다
    await reach("home-default"); await cell("home/home-default");
    const clipA = await A.evaluate(() => { const q = document.getElementById("kq"); scrollTo(0, scrollY + q.getBoundingClientRect().top - 10); const r = q.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY + 44, width: 390, height: 300 }; });
    const shot = async (p, clip) => decodePng(Buffer.from((await p.cdp("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } })).data, "base64"));
    const moved = async (p, clip) => { const a = await shot(p, clip); await wait(p, 1600); return hotCells(a, await shot(p, clip), { scale: 1, limit: 1.5, corner: 0 }).size; };
    const clipB = { x: 0, y: 0, width: 390, height: 300 }, go = [await moved(A, clipA), await moved(B, clipB)];
    await media(A, "reduce"); await media(B, "reduce"); await wait(B, 400);
    const still = [await moved(A, clipA), await moved(B, clipB)];
    await media(A, "no-preference"); await media(B, "no-preference");
    report.rings = { go, still };
    if (go[0] > 20 && go[1] > 20 && !still[1]) console.log(`OK   뒤의 고리 :: 1.6초에 바뀐 칸 원문 ${go[0]} · 우리 ${go[1]}, 동작 줄이기 원문 ${still[0]} · 우리 ${still[1]}`); else bad(`뒤의 고리 :: 움직인 칸 ${go} · 동작 줄이기 ${still}`);

    }
    if (want("2")) {
    // ── 2단계 (진짜 길로 간다: 시연 예약 → 연결 → 동의 → 상담 전 체크)
    // 막 띄운 서버는 처음 한 번 저절로 새로 고쳐 적던 것이 지워질 수 있다 → 링크가 나올 때까지 다시 넣어 본다
    await D.click('[data-testid=demo-reset]'); await wait(D, 700); // 앞서 돌린 예약이 남아 있으면 링크가 안 나온다
    let href = null;
    for (let i = 0; i < 4 && !href; i++) {
      await D.fill('[data-testid=demo-naver-name]', "김지수"); await D.fill('[data-testid=demo-naver-phone]', "010-1234-5678"); await D.click('[data-testid=demo-naver-booking]');
      await wait(D, 900); href = await D.evaluate(() => document.querySelector('[data-testid=demo-naver-link]')?.getAttribute("href") ?? null);
    }
    if (!href) throw new Error("시연 예약 링크가 안 나옴");
    await B.goto(APP + href, { timeout: 30000 });
    await B.waitForSelector('[data-testid=start]', { timeout: 15000 });
    const hit = (sel, text) => B.evaluate(([s, t]) => window.__hit(s, t), [sel, text]), h1 = (t) => B.waitForFunction((t) => (document.querySelector("main h1")?.textContent || "").includes(t), t, { timeout: 8000 });
    await hit("main a", "이름 · 전화번호로 시작"); await B.waitForSelector("input[type=tel]", { timeout: 8000 });
    await B.fill("input[autocomplete=name]", "김지수"); await B.fill("input[type=tel]", "010-1234-5678"); await hit("main button", "확인하고 시작"); await h1("동의");
    const READY = ".check .ui-btn--primary.ui-btn--block, .ui-sheet-foot > .ui-btn--primary";
    await washAll("2 누름 빛 동의 설정", ".onb", READY);
    await hit("main button", "선택 동의"); await B.waitForSelector(".ui-sheet-foot", { timeout: 5000 }); await washAll("2 누름 빛 선택 동의 서랍", ".ui-sheet", READY);
    await hit(".ui-sheet-foot button", "확인"); await wait(B, 800);
    const ck = await grab(B, "check-draw", "*", 0, [".ui-check-input"]);
    await each("체크가 그려짐", () => A.evaluate(() => { const s = document.createElement("i"); s.id = "ckprobe"; s.style.animation = "ckdraw .32s ease-out"; document.body.appendChild(s); }).then(() => grab(A, "ckdraw", "#ckprobe")), async () => ck);
    await hit("main button", "동의하고 시작"); await B.waitForSelector('[data-testid=check-card]', { timeout: 8000 });
    await A.evaluate(() => document.querySelector('[data-act="tab"][data-v="v2"]').click()); await wait(A, 900);
    await A.evaluate(() => [...document.querySelectorAll('#v2 [data-act=p80Link]')].pop().click()); await wait(A, 1500);
    await B.goto(APP + "/check", { timeout: 30000 }); await h1("누가");
    await each("2 켜진 단추 숨쉬기", () => grab(A, "b8breath", "#ik .b8ready"), () => grab(B, "glow-breath", ".check-foot .ui-btn--primary"));
    await each("2 켜질 때 피어남", async () => { await A.evaluate(() => { const e = window.__see("#ik .b8ready"); e.classList.remove("b8bloom"); void e.offsetWidth; e.classList.add("b8bloom"); }); return grab(A, "b8bloom", "#ik .b8ready", 1300); }, async () => { await B.goto(APP + "/check", { timeout: 30000 }); await h1("누가"); return grab(B, "glow-bloom", ".check-foot .ui-btn--primary", 1300); });
    await each("2 고른 칸이 튐", () => grab(A, "pickPop", "#ik button", 0, ["#ik button", "휴대폰 없는"]), () => grab(B, "pick-pop", "main button", 0, ["main button", "휴대폰 없는"]));
    await each("2 누른 자리의 빛", () => grab(A, "b8tap", "*", 0, ["#ik button", "이전", true]), () => grab(B, "tap-wash", "*", 0, [".check-foot button, .check-foot a", "이전", true]));
    // 이름 칸이 펼쳐지면 [다음] 대신 빈 이름 칸 뒤에서 빛이 숨쉰다
    await each("2 이름 칸 뒤 숨쉬기", () => grab(A, "b8breath", "#ik .w117-f label"), () => grab(B, "glow-breath", ".who-form .ui-field"));
    // 진짜로 누르고 있기 · 떼기: 대상 카드는 원문도 우리도 큰 빛 없이 22px 동그라미 자리만 바뀐다 (큰 원이 퍼지던 것)
    const hold = async (p, sel, text) => {
      const [x, y] = await p.evaluate(([s, t]) => { const e = window.__see(s, t); e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [sel, text]);
      const look = () => p.evaluate(([s, t]) => { const e = window.__see(s, t), a = getComputedStyle(e, "::after"); return { px: Math.round(parseFloat(a.width)), ring: a.opacity !== "0" && !/tap/.test(a.animationName), on: e.getAttribute("aria-pressed") }; }, [sel, text]);
      const mouse = (type, buttons) => p.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 });
      await mouse("mousePressed", 1); await wait(p, 60); const down = await look(); await mouse("mouseReleased", 0); await wait(p, 600); return JSON.stringify([down, await look()]);
    };
    { const o = await hold(A, "#ik button", "다른 분"), u = await hold(B, "main button", "다른 분"); if (o !== u || !u.includes('"px":22')) bad(`2 대상 카드 누르고 떼기 :: ${o} → ${u}`); else console.log("OK   2 대상 카드 누르고 떼기 :: " + u); }
    await hit("main button", "본인"); await wait(B, 200); await hit(".check-foot button", "다음"); await h1("생년월일"); await B.fill("main input[inputmode=numeric]", "19900501"); await wait(B, 200); await hit(".check-foot button", "다음"); await h1("기본정보");
    // 우리는 '여자'가 처음부터 골라져 있어(사용자 결정 2026-12-30) 빛이 키 칸에 있다 — 원문도 성별을 고른 뒤와 견준다
    await each("2 키 칸 뒤 숨쉬기", async () => { await A.evaluate(() => { S.ik.sex = "여"; S.ik.step = IKI("basic"); renderIntake(); }); return grab(A, "b8breath", "#ik .k-main *:not(button)"); }, () => grab(B, "glow-breath", ".check-hw"));
    await hit("main button", "남자"); const hw = await B.evaluate(() => { const l = [...document.querySelectorAll("main .check-hw-input")]; l.forEach((e, i) => (e.id = "hw" + i)); return l.length; });
    for (let i = 0; i < hw; i++) await B.fill("#hw" + i, ["170", "65"][i]); await wait(B, 200); await hit(".check-foot button", "다음"); await wait(B, 500);
    // '무엇부터 이야기할까요?'의 문 두 개에는 원문도 숨쉬는 빛 · 누른 빛이 보이지 않는다
    { await A.evaluate(() => { S.ik.step = IKI("goal"); renderIntake(); }); await wait(A, 700);
      const lit = (p, sel) => p.evaluate((sel) => { const e = window.__see(sel); e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return document.getAnimations().filter((a) => a.animationName && a.effect.target && e.contains(a.effect.target)).map((a) => a.animationName); }, sel);
      const o = await lit(A, "#ik .d89"), u = await lit(B, ".check-door-btn"); if (o.length || u.length) bad(`2 문 두 개 :: ${o} → ${u}`); else console.log("OK   2 문 두 개 :: 둘 다 빛 없음"); }
    await B.evaluate(() => { const e = window.__see("main button", "어디가 아프신가요"); if (e) e.click(); }); await wait(B, 300);
    if (!(await B.evaluate(() => !!document.querySelector('main .fig-part[role="button"]')))) { await hit(".check-foot button", "다음"); }
    await B.waitForSelector('main .fig-part[role="button"]', { timeout: 8000 });
    await A.evaluate(() => { S.ik.step = IKI("k10"); renderIntake(); }); await wait(A, 1200);
    await each("2 몸 그림 조각이 차례로 빛남", () => grab(A, "b81glow", "#ik *"), () => grab(B, "part-glow", "*"));
    await each("2 고른 조각이 숨쉼", () => grab(A, "b81on", "#ik *", 0, ["#ik .b81-rb"]), () => grab(B, "part-on", "*", 0, ["main .check-fig-row"]));
    }
  } catch (e) { bad(String(e.message || e).split("\n")[0] + " · 화면: " + (await B.evaluate(() => document.querySelector("main h1")?.textContent || "").catch(() => "?"))); } finally {
    await B.screenshot({ path: (CFG.shots || "/tmp") + "/motion-last.png" }).catch(() => 0);
    await fs.writeFile((CFG.shots || "/tmp") + "/motion.json", JSON.stringify(report, null, 1));
    console.log("RESULT " + (failed ? "FAIL" : "PASS"));
    await task.finish({ keep: [] });
  }
}
