// 원문 견주기(#144) — 원문(v13.69R)을 6단계의 한 상태로 데려간다. window.__reach(이름): 되돌리기 → 자료 넣기 → 화면 열기 → 진짜 단추 누르기.
// 원문의 함수 · 이름표를 쓰는 곳은 이 파일뿐이다. 원문은 그린 뒤 0.45초에 색을 한 번 더 손보므로 화면을 바꾸는 사이마다 가라앉기를 기다린다.
(function () {
  const CID = "C-0412"; // 원문 시연 손님 최○○
  const c = () => crGet(CID), rec = () => crRec(c()), visit = () => CUST_DB[CID].visits;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const put = (o, v) => { Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, clone(v)); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SETTLE = 750;
  const Z = (window.__snap = window.__snap || { cu: { year: CUST_DB[CID].year, age: CUST_DB[CID].age }, rows0: window.RP28rows, cs0: H37.cs, c: clone(Object.assign({}, c(), { rec: undefined })), rec: clone(rec()), visits: clone(visit()), rp28: clone(S.cs.rp28), bookings: clone(S.bookings), Q: clone(kqQ()), kq: clone(S.kq) });
  const clock = () => { S.sim = 0; TOFF = 0; TOFF = 872.2 - nowMin(); }; // 14:32
  function reset() {
    clock(); window.__holdToast = false; window.RP28rows = Z.rows0; H37.cs = Z.cs0;
    CUST_DB[CID].year = Z.cu.year; CUST_DB[CID].age = Z.cu.age;
    const keep = c().rec; put(c(), Z.c); if (keep) c().rec = keep; put(rec(), Z.rec);
    CUST_DB[CID].visits = clone(Z.visits); S.cs.rp28 = clone(Z.rp28); S.bookings = clone(Z.bookings); S.kqQ = clone(Z.Q);
    if (window.RP29) delete RP29[CID]; if (window.RP31L) delete RP31L[CID];
    if (ACT.f36Hide) ACT.f36Hide(); // 떠 있는 카톡 모양
    S.kq = clone(Z.kq); if (S.ap20 && S.ap20.big) ACT.ap20Sz();
    document.querySelectorAll("#w-kq .toast.on").forEach((t) => t.classList.remove("on"));
  }
  // 자료
  const rows = (post) => { S.cs.rp28 = { post }; };
  const day = (el, ck, L) => { c().el = el; rec().ck = ck || {}; visit()[0].follow = visit()[0].follow.filter((f) => ck && ck[f.d]); if (L) RP29[CID] = L; };
  const CK3 = () => ({ 3: clone(Z.rec.ck[3]) }), CK37 = () => ({ 3: clone(Z.rec.ck[3]), 7: clone(Z.rec.ck[7]) });
  const POST1 = [{ id: "0.7.0", t: "아침 얼굴 붓기", s: 8 }];
  const POST4 = () => [{ id: "2.3.0", t: "식후 더부룩", s: 3 }, { id: "5.0.0", t: "저녁 다리 붓기", s: 8 }, { id: null, t: "잠들기 어려움", s: 5 }];
  const L3 = { 3: { s: [8, 3], o: "y", at: 1 } }, L37 = { 3: { s: [8, 3], o: "y", at: 1 }, 7: { s: [7, 2], o: "g", at: 1 } };
  // 누르기
  const click = (sel, n) => { const b = [...document.querySelectorAll("#kq " + sel + ", #w-kq " + sel)].filter((x) => x.getClientRects().length)[n || 0]; if (!b) throw new Error("원문에 없음: " + sel); b.click(); };
  /** 네 탭: 다른 탭에서 가라앉힌 뒤 진짜 아래 탭을 누른다 */
  const tab = async (v) => { S.kq.scr = v === "home" ? "h36me" : "home"; renderKq(true); await wait(SETTLE); click(`[data-act="app99Tab"][data-v="${{ home: "home", h36cs: "cal", rec: "bars", h36me: "me" }[v]}"]`); await wait(200); if (S.kq.scr !== v) { S.kq.scr = v; renderKq(true); } };
  const big = () => { if (!(S.ap20 && S.ap20.big)) ACT.ap20Sz(); };
  const next = async () => { click(".g6-next"); await wait(SETTLE); };
  const back = async () => { click('[data-act="g6Prev"]'); await wait(SETTLE); };
  const pick = async (v) => { click(`.g6-u.g6-on [data-act="rp29S"][data-v="${v}"]`); await wait(900); }; // 처음 고르면 0.42초 뒤 저절로 다음
  const check = async (d) => { ACT.kqDay({ dataset: { d: String(d) } }); await wait(SETTLE); };
  const seven = () => day(8, CK3(), L3);
  const overall = async () => { await check(7); await pick(7); await pick(2); };
  /** v13.59 '정해진 때에 챙겨 드셨나요?' — 답해야 다음(안전 질문)으로 간다. v13.37R에는 없는 물음 */
  const timing = async (v = "y") => { const has = [...document.querySelectorAll('#kq [data-act="f35Tm"]')].some((x) => x.getClientRects().length); if (has) { click(`[data-act="f35Tm"][data-v="${v}"]`); await wait(900); } };
  const answerOverall = async (o) => { await overall(); click(`[data-act="rp29O"][data-v="${o}"]`); await wait(900); };
  const safety = async (o) => { await answerOverall(o); await timing(); };
  const ask = async (cat) => { await tab("h36cs"); S.kq.ask = {}; ACT.kqGo({ dataset: { v: "ask" } }); await wait(SETTLE); if (cat) { click(`[data-act="kqCat"][data-v="${cat}"]`); await wait(900); } };
  const cons = async () => { await tab("h36me"); ACT.kqGo({ dataset: { v: "cons" } }); await wait(SETTLE); };
  /** 한약사가 정한 복용법을 바꾼다. sl = 때 → 시점 */
  const guide = (sl, more = {}) => { const v = visit().slice(-1)[0]; v.guide = { times: Object.keys(sl).length, sl, amt: "1팩 (100ml)", how: "가볍게 데워서", __f35: 1, __f36: 1, ...more }; };
  const taking = () => day(5, CK3());
  const SAME = "식후 30분", THREE = { am: SAME, noon: SAME, pm: SAME }, FOUR = { am: "식전 1시간", noon: "식사 직전", pm: "식간 (식후 2시간)", bed: "자기 전 30분" };
  const alarm = async () => { await tab("h36me"); click('[data-act="f36Open"]'); await wait(SETTLE); };
  const tap = async (sel, n = 1, i = 0) => { for (let k = 0; k < n; k++) { click(sel, i); await wait(60); } await wait(300); };
  const T = {
    "home-default": () => tab("home"),
    "home-no-booking": () => { S.bookings = []; return tab("home"); },
    "home-taking": () => { day(5, CK3()); return tab("home"); },
    "home-check-today": () => { day(7, CK3()); return tab("home"); },
    "home-missed-check": () => { day(9, CK3()); return tab("home"); },
    "home-no-answer": () => { day(2, {}); return tab("home"); },
    "home-worse": () => { day(8, CK37(), { 7: { s: [9, 4], o: "r", at: 1 } }); return tab("home"); },
    "home-finished-check-left": () => { day(15, CK37()); return tab("home"); },
    "home-one": () => { rows(POST1); return tab("home"); },
    "home-three": () => { rows(POST4().slice(0, 2)); return tab("home"); },
    "home-four": () => { rows(POST4()); return tab("home"); },
    "home-after-condition": async () => { await T["condition-done"](); click('[data-act="h31Go"][data-v="home"]'); },

    "consult-default": () => tab("h36cs"),
    "consult-herbs-open": () => { S.kq.h37herb = true; return tab("h36cs"); },
    "consult-fold-open": async () => { await tab("h36cs"); click("details.h37-fold > summary"); },
    "consult-taking": () => { taking(); return tab("h36cs"); },
    "consult-one": () => { taking(); guide({ am: "빈속 (기상 직후)" }, { how: "실온 그대로" }); return tab("h36cs"); },
    "consult-three": () => { taking(); guide(THREE); return tab("h36cs"); },
    "consult-four": () => { taking(); guide(FOUR); return tab("h36cs"); },
    "consult-taking-not-tang": () => { taking(); visit()[0].form = "hwan"; guide(THREE, { amt: "1포", how: "미지근한 물과 함께" }); return tab("h36cs"); },
    "consult-question-waiting": () => { S.kqQ.push({ id: "Q90", cid: CID, name: "최○○", cat: "how", txt: "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?", at: nowMin() - 10, st: "답변 대기", src: "실제" }); return tab("h36cs"); },
    "consult-no-question": () => { S.kqQ = S.kqQ.filter((q) => q.cid !== CID); return tab("h36cs"); },
    "consult-not-tang": () => { visit()[0].form = "hwan"; guide(THREE, { amt: "1포", how: "미지근한 물과 함께" }); return tab("h36cs"); },
    // 방문 기록이 비면 밑에 깔린 옛 홈이 오류를 내므로 상담 칸을 그릴 때만 비운다
    "consult-before": () => { window.RP28rows = () => []; S.kqQ = []; H37.cs = () => { const v = CUST_DB[CID].visits; CUST_DB[CID].visits = []; try { return Z.cs0(null); } finally { CUST_DB[CID].visits = v; } }; return tab("h36cs"); },

    "ask-1": () => ask(),
    "ask-1-picked": async () => { await ask("how"); await back(); },
    "ask-2": () => ask("how"),
    "ask-2-filled": async () => { await ask("how"); click('[data-act="kqEx"]'); await wait(300); },
    "ask-2-empty-question-kept": async () => { await T["ask-2-filled"](); await wait(500); await back(); },
    "ask-2-side": () => ask("side"),
    "ask-sent": async () => { await T["ask-2-filled"](); await next(); },
    "ask-sent-side": async () => { await ask("side"); click('[data-act="kqEx"]'); await wait(300); await next(); },

    "progress-default": () => tab("rec"),
    "progress-no-answer": () => { day(2, {}); return tab("rec"); },
    "progress-partial": () => { day(5, CK3()); return tab("rec"); },
    "progress-missed": () => { day(9, CK3()); return tab("rec"); },
    "progress-check-today": () => { day(7, CK3()); return tab("rec"); },
    "progress-missed-all": () => { day(29, {}); return tab("rec"); },
    // 7일째 점검에서 놓친 3일째를 함께 채우고 '불편해졌어요'
    // 우리 쪽 고정 자료에 한마디가 없다(선택 값) → 원문의 시연 한마디도 비운다
    "progress-filled-worse": () => { day(8, CK37(), { 3: { s: [8, 2], o: null, late: 1, at: 1 }, 7: { s: [9, 4], o: "r", at: 2 } }); const v = visit()[0]; v.follow = v.follow.map((f) => ({ ...f, note: "" })); return tab("rec"); },
    "progress-one": () => { rows(POST1); return tab("rec"); },
    "progress-new-only": () => { day(2, {}); window.RP28rows = () => [{ t: "식후 더부룩", pre: null, now: 3, id: "2.3.0" }]; return tab("rec"); },
    "progress-two-pre": () => { window.RP28rows = () => [{ t: "아침 얼굴 붓기", pre: 9, now: 8, id: "0.7.0" }, { t: "식후 더부룩", pre: 4, now: 3, id: "2.3.0" }]; return tab("rec"); },
    "progress-ten": () => { window.RP28rows = () => [{ t: "아침 얼굴 붓기", pre: 9, now: 8, id: "0.7.0" }, { t: "식후 더부룩", pre: 4, now: 10, id: "2.3.0" }]; return tab("rec"); },
    "progress-three": () => { rows(POST4().slice(0, 2)); return tab("rec"); },
    "progress-four": () => { rows(POST4()); return tab("rec"); },
    "progress-before": () => { window.RP28rows = () => []; return tab("rec"); },

    "me-default": () => tab("h36me"),
    "me-alarm-off": () => { F36.alarmOf(CID).A.on = false; return tab("h36me"); },
    "me-alarm-four": () => { guide(FOUR); return tab("h36me"); },
    "me-consent-card": () => { c().ev = c().ev.filter((x) => x.type !== "agree"); return tab("h36me"); },
    "me-toggles-flipped": () => { c().cons.noti.on = false; c().cons.wear.on = true; return tab("h36me"); },

    "consents": () => cons(),
    "consents-changed": async () => { await cons(); [...document.querySelectorAll('#kq [data-act="kqAg"]')].filter((x) => x.getAttribute("aria-pressed") !== "true").pop().click(); },
    "consents-saved": async () => { await T["consents-changed"](); await wait(SETTLE); window.__holdToast = true; click('[data-act="kqConsSave"]'); },
    "consents-withdraw": async () => { await cons(); [...document.querySelectorAll('#kq [data-act="kqAg"]')].filter((x) => x.getAttribute("aria-pressed") === "true" && !x.disabled).pop().click(); },
    "consents-withdrawn": async () => { await T["consents-withdraw"](); await wait(SETTLE); click('[data-act="kqSheet"][data-v="ok"]'); },
    "consents-detail": async () => { await cons(); click('[data-act="dsOpen"][data-k="health"]'); },
    "consents-history": async () => { await cons(); click('[data-act="dsOpen"][data-v="app8Hist"]'); },

    "alarm-on": () => alarm(),
    "alarm-off": async () => { await alarm(); await tap('[data-act="f36On"]'); },
    "alarm-taking": () => { taking(); return alarm(); },
    "alarm-adjusted": async () => { taking(); await alarm(); await tap('[data-act="f36Adj"][data-k="am"][data-v="10"]', 2); },
    "alarm-meals": async () => { taking(); await alarm(); await tap('[data-act="f36Meal"]'); },
    "alarm-meals-four": async () => { taking(); guide(FOUR); await alarm(); await tap('[data-act="f36Meal"]'); },
    "alarm-meals-moved": async () => { await T["alarm-meals"](); await tap('[data-act="f36MealAdj"][data-k="am"][data-v="-10"]', 3); await tap("button.f36-done"); },
    "alarm-three": () => { taking(); guide(THREE); return alarm(); },
    "alarm-four": () => { taking(); guide(FOUR); return alarm(); },
    "alarm-guard": async () => { taking(); await alarm(); await tap('[data-act="f36To"][data-v="guard"]'); },
    "alarm-no-guard": () => { taking(); F36.alarmOf(CID); delete c().guard; return alarm(); },
    "alarm-chat": async () => { taking(); await alarm(); await tap('[data-act="f36Chat"]'); },
    "alarm-chat-guard": async () => { await T["alarm-guard"](); await tap('[data-act="f36Chat"]'); },

    // 점검: 7일째 점검을 8일째에, 지난 3일째는 답함
    "checkin-score-1": () => { seven(); return check(7); },
    "checkin-score-1-picked": async () => { seven(); await check(7); await pick(7); await back(); },
    "checkin-score-2": async () => { seven(); await check(7); await pick(7); },
    "checkin-score-2-picked": async () => { seven(); await overall(); await back(); },
    "checkin-second-day7-missed-none": () => { day(7, CK3(), L3); return check(7); },
    "checkin-one": () => { rows(POST1); day(8, CK3(), { 3: { s: [8], o: "y", at: 1 } }); return check(7); },
    "checkin-first": () => { day(3, {}); return check(3); },
    "checkin-after-finish": () => { day(21, CK37(), L37); return check(28); },
    "checkin-missed-fill-1": async () => { day(8, {}); await overall(); },
    "checkin-overall": async () => { seven(); await overall(); },
    "checkin-overall-picked": async () => { seven(); await answerOverall("g"); await back(); },
    "checkin-overall-picked-y": async () => { seven(); await answerOverall("y"); await back(); },
    "checkin-overall-picked-r": async () => { seven(); await answerOverall("r"); await back(); },
    "checkin-timing": async () => { seven(); await answerOverall("g"); },
    "checkin-timing-picked": async () => { seven(); await answerOverall("g"); await timing("g"); await back(); },
    "checkin-timing-picked-y": async () => { seven(); await answerOverall("g"); await timing("y"); await back(); },
    "checkin-timing-picked-r": async () => { seven(); await answerOverall("g"); await timing("r"); await back(); },
    "checkin-timing-four": async () => { guide(FOUR); await T["checkin-timing"](); },
    "checkin-safety": async () => { seven(); await safety("g"); },
    "checkin-safety-age-39": async () => { CUST_DB[CID].year = 1987; CUST_DB[CID].age = 39; c().age = 39; seven(); await safety("g"); },
    "checkin-safety-all-no": async () => { await T["checkin-safety"](); click('[data-act="rp29All"]'); },
    "checkin-safety-yes": async () => { await T["checkin-safety-all-no"](); await wait(300); click('[data-act="rp29Y"][data-k="new"][data-v="1"]'); },
    "checkin-done": async () => { await T["checkin-safety-all-no"](); await wait(300); await next(); },
    "checkin-done-same": async () => { seven(); await safety("y"); click('[data-act="rp29All"]'); await wait(300); await next(); },
    "checkin-done-contact": async () => { seven(); await safety("r"); click('[data-act="rp29All"]'); await wait(300); await next(); },
    "checkin-done-safety-yes": async () => { await T["checkin-safety-yes"](); await wait(300); await next(); },
    "checkin-done-four": async () => { rows(POST4()); day(8, CK3(), { 3: { s: [8, 3, 8, 5], o: "y", at: 1 } }); await check(7); for (const v of [7, 2, 7, 4]) await pick(v); click('[data-act="rp29O"][data-v="g"]'); await wait(900); await timing(); click('[data-act="rp29All"]'); await wait(300); await next(); },
    "checkin-alerts-off": () => { seven(); c().cons.noti.on = false; return check(7); },

    "condition-empty": async () => { await tab("home"); ACT.kqLive({ dataset: {} }); },
    "condition-picked": async () => { await T["condition-empty"](); await wait(SETTLE); click('[data-act="h31S"][data-i="0"][data-v="5"]'); await wait(300); click('[data-act="h31S"][data-i="1"][data-v="1"]'); },
    "condition-four": () => { rows(POST4()); return T["condition-empty"](); },
    "condition-done": async () => { await T["condition-picked"](); await wait(300); click('[data-act="h31Save"]'); await wait(SETTLE); },
  };
  window.__reach = async (name, large) => {
    if (!T[name]) throw new Error("원문을 이 상태로 만드는 법이 없음: " + name);
    if (!document.querySelector("#v7.on")) document.querySelector('[data-act="tab"][data-v="v7"]').click();
    document.querySelectorAll('#w-kq [data-act="dsClose"]').forEach((x) => x.click()); await wait(300);
    reset(); if (large) big(); renderKq(true); await wait(SETTLE);
    await T[name](); await wait(200); clock();
    return S.kq.scr;
  };
  /** 원문의 다른 모습: 색을 입히는 스크립트와 대비를 손보는 스크립트(:60230-60285)가 다른 때에 돌아, 어느 쪽이 먼저냐에 따라 글이 또렷한 제 색으로도 죽은 색으로도 남는다.
   *  gap(ms) 사이로 두 번 그리면 차례가 달라진다. 우리 화면은 또렷한 쪽을 옮긴 것이다 */
  window.__redraw = async (gap) => { renderKq(true); await wait(gap); renderKq(true); };

  window.__motion = { wait, reset, T };
})();
