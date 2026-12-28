// 원문 견주기(#144) — 페이지 안에서 도는 재기. 원문 · 우리 어느 쪽 이름표(class)도 쓰지 않고, 화면에 '칠해진 것'만 모은다.
//   window.__capture(root, origin = root) → { chars, boxes, shapes, fields, taps, overflow, clipped }
//     origin: 휴대폰 화면. root가 더 크면(서랍 · 알림이 화면 밖 형제로 떠 있을 때) origin 폭 안에 있는 것만 남긴다
//   chars  : 보이는 글자 하나하나 (글자, 자리, 실제 크기 · 굵기 · 글꼴 · 바탕과 겹친 뒤의 색)
//   boxes  : 바탕 · 테두리 · 그림자가 눈에 보이는 상자 (::before/::after 포함)
//   shapes : svg 안의 도형 하나하나
// 자리는 root 왼쪽 위 기준 px. 스크롤되는 본문은 맨 위에 두고 재므로 화면 아래 숨은 부분까지 모두 나온다.
(function () {
  const r2 = (n) => Math.round(n * 100) / 100;
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (s) => {
    const m = String(s).match(/^rgba?\(([^)]+)\)/);
    if (m) { const a = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [a[0], a[1], a[2], a[3] === undefined ? 1 : a[3]]; }
    if (!s || s === "none" || s === "transparent") return [0, 0, 0, 0];
    cv.clearRect(0, 0, 1, 1); cv.fillStyle = "#000"; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1);
    const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (c, a, b) => [0, 1, 2].map((i) => c[i] * a + b[i] * (1 - a));
  const near = (a, b, t) => a.every((v, i) => Math.abs(v - b[i]) <= t);
  const round = (c) => c.map((v) => Math.round(v));

  window.__capture = function (root, origin = root) {
    const O = origin.getBoundingClientRect(), chars = [], boxes = [], shapes = [], fields = [], taps = [], clipped = [], overflow = [];
    const box = (b) => ({ x: r2(b.x - O.x), y: r2(b.y - O.y), w: r2(b.width), h: r2(b.height) });
    const paint = (c, ctx, rect, tag, z) => {
      // 상자 하나: 바탕과 겹친 색이 부모와 다르거나, 테두리 · 그림자 · 바탕 그림이 있을 때만 남긴다
      const bg = rgba(c.backgroundColor), here = over(bg, bg[3] * ctx.op, ctx.bg);
      const b = { ...rect, tag, flat: round(here) }; // flat: 그 칸에서 보이는 바탕색 (제 바탕이 없으면 밑의 색)
      let seen = false;
      if (bg[3] > 0 && !near(here, ctx.bg, 1)) { b.bg = round(here); seen = true; }
      // 둥근 푸른빛 번짐은 두 화면이 다른 크기 · 다른 칸으로 그려도 보이는 것은 같다 → 상자로 세지 않고 화면 그림으로만 견준다
      if (/^radial-gradient/.test(c.backgroundImage)) return ctx.bg;
      if (c.backgroundImage !== "none") { b.img = c.backgroundImage.replace(/url\([^)]{60,}\)/g, "url(…)"); seen = true; }
      const bd = ["Top", "Right", "Bottom", "Left"].map((s) => { const w = parseFloat(c["border" + s + "Width"]) || 0, q = rgba(c["border" + s + "Color"]); return w && c["border" + s + "Style"] !== "none" && q[3] * ctx.op > 0.02 ? r2(w * z) + " " + c["border" + s + "Style"] + " " + round(over(q, q[3] * ctx.op, bg[3] ? here : ctx.bg)).join() : ""; });
      if (bd.some(Boolean)) { b.border = bd.join("|"); seen = true; }
      if (c.boxShadow !== "none") {
        const sh = c.boxShadow.split(/,(?![^(]*\))/).map((s) => { const q = rgba((s.match(/rgba?\([^)]*\)|color\([^)]*\)/) || ["transparent"])[0]); return q[3] * ctx.op > 0.02 ? round(over(q, q[3] * ctx.op, bg[3] ? here : ctx.bg)).join() + " " + s.replace(/rgba?\([^)]*\)|color\([^)]*\)/, "").trim().replace(/\s+/g, " ") : ""; }).filter(Boolean);
        if (sh.length) { b.shadow = sh.join(" + "); seen = true; }
      }
      if (seen) {
        const rad = c.borderTopLeftRadius.includes("%") ? (parseFloat(c.borderTopLeftRadius) / 100) * Math.min(rect.w, rect.h) : parseFloat(c.borderTopLeftRadius) * z;
        b.r = r2(Math.min(rad || 0, Math.min(rect.w, rect.h) / 2)); // 알약(999px)과 높이 절반은 같은 모양이다
        boxes.push(b);
      }
      return bg[3] > 0 ? here : ctx.bg;
    };
    const walk = (el, ctx) => {
      const c = getComputedStyle(el);
      if (c.display === "none" || el.hasAttribute("hidden")) return;
      const b = el.getBoundingClientRect(), op = ctx.op * parseFloat(c.opacity), z = ctx.z * (parseFloat(c.zoom) || 1);
      if (op < 0.02) return;
      // 화면 읽기용으로만 숨긴 것(1px · clip)
      if ((c.position === "absolute" || c.position === "fixed") && c.overflow !== "visible" && (b.width <= 1.5 || b.height <= 1.5 || /inset\(50%|rect\(0/.test(c.clipPath + c.clip))) return;
      const vis = c.visibility !== "hidden", me = { op, z, bg: ctx.bg, clip: ctx.clip };
      const tag = el.tagName.toLowerCase() + (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
      if (el.tagName.toLowerCase() === "svg") {
        if (vis) { paint(c, me, box(b), tag, z); svg(el, me); }
        return;
      }
      if (vis && b.width > 0 && b.height > 0) me.bg = paint(c, me, box(b), tag, z);
      if (vis) {
        for (const p of ["::before", "::after"]) {
          const q = getComputedStyle(el, p);
          if (!q.content || q.content === "none" || q.content === "normal" || q.display === "none" || q.visibility === "hidden") continue;
          const w = parseFloat(q.width) * z, h = parseFloat(q.height) * z, pop = op * parseFloat(q.opacity);
          if (pop < 0.02) continue;
          const pc = { ...me, op: pop };
          if (w > 0 && h > 0) {
            let x = null, y = null;
            if (q.position === "absolute") {
              let host = el; while (host && getComputedStyle(host).position === "static" && host !== root) host = host.parentElement;
              const hc = getComputedStyle(host), hb = host.getBoundingClientRect();
              x = hb.x - O.x + (parseFloat(hc.borderLeftWidth) + parseFloat(q.left) + (parseFloat(q.marginLeft) || 0)) * z; y = hb.y - O.y + (parseFloat(hc.borderTopWidth) + parseFloat(q.top) + (parseFloat(q.marginTop) || 0)) * z;
              const t = q.transform.match(/matrix\(([^)]+)\)/); if (t) { const m = t[1].split(",").map(Number); x += m[4] * z + (w * (1 - m[0])) / 2; y += m[5] * z + (h * (1 - m[3])) / 2; }
            }
            paint(q, pc, { x: x === null ? null : r2(x), y: y === null ? null : r2(y), w: r2(w), h: r2(h) }, tag + p, z);
          }
          const txt = q.content.replace(/^"|"$/g, "").trim();
          if (txt && !/^(counter|attr|url|linear)/.test(txt)) { const k = rgba(q.color); fields.push({ kind: "pseudo", text: txt, ...box(b), fs: r2(parseFloat(q.fontSize) * z), fw: q.fontWeight, color: round(over(k, k[3] * pop, me.bg)) }); }
        }
      }
      if (/^(TEXTAREA|INPUT)$/.test(el.tagName) && vis) {
        const ph = !el.value && el.placeholder, q = ph ? getComputedStyle(el, "::placeholder") : c, k = rgba(q.color);
        if (el.type !== "checkbox" && el.type !== "radio") fields.push({ kind: "field", text: el.value || el.placeholder || "", ...box(b), fs: r2(parseFloat(q.fontSize) * z), fw: q.fontWeight, lh: c.lineHeight, pad: c.padding, color: round(over(k, k[3] * op * (ph ? parseFloat(q.opacity) : 1), me.bg)) });
      }
      const tappable = el.matches('button,a[href],input,textarea,select,[role=button],[role=radio],[role=switch],[data-act]') && vis && b.width > 0;
      if (tappable) taps.push({ ...box(b), text: (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30), off: !!el.disabled });
      if (b.width > 0 && (c.overflowX === "auto" || c.overflowX === "scroll" || c.overflowY === "auto" || c.overflowY === "scroll" || el === root) && el.scrollWidth > el.clientWidth + 1) overflow.push(tag + " " + el.scrollWidth + ">" + el.clientWidth);
      // 이 칸이 잘라 내는 테두리 (스크롤되는 쪽은 잘림이 아니다)
      const cx = /hidden|clip/.test(c.overflowX), cy = /hidden|clip/.test(c.overflowY);
      // 스크롤되는 칸 안은 그 방향으로 모두 볼 수 있다
      const sx = /auto|scroll/.test(c.overflowX), sy = /auto|scroll/.test(c.overflowY);
      if (sx || sy) me.clip = [sx ? -1e9 : me.clip[0], sy ? -1e9 : me.clip[1], sx ? 1e9 : me.clip[2], sy ? 1e9 : me.clip[3]];
      if (cx || cy) { const p = me.clip; me.clip = [cx ? Math.max(p[0], b.left) : p[0], cy ? Math.max(p[1], b.top) : p[1], cx ? Math.min(p[2], b.right) : p[2], cy ? Math.min(p[3], b.bottom) : p[3]]; }
      const kids = [...el.childNodes];
      for (const n of kids) {
        if (n.nodeType === 1) { walk(n, me); continue; }
        if (n.nodeType !== 3 || !vis || !n.data.trim()) continue;
        const k = rgba(c.color), col = round(over(k, k[3] * op, me.bg)), rg = document.createRange();
        if (k[3] * op < 0.02) continue;
        const fam = c.fontFamily.split(",")[0].replace(/["']/g, "").replace(/ S6$/, "").trim();
        let i = 0, lost = "";
        for (const ch of n.data) {
          const len = ch.length;
          if (ch.trim()) {
            rg.setStart(n, i); rg.setEnd(n, i + len); const q = rg.getBoundingClientRect();
            const mid = q.y + q.height / 2, half = parseFloat(c.fontSize) * z * 0.36; // 글자 획이 있는 가운데 높이만 본다
            if (q.width > 0 && (q.x < me.clip[0] - 1 || q.right > me.clip[2] + 1 || mid - half < me.clip[1] - 1 || mid + half > me.clip[3] + 1)) lost += ch;
            if (q.width > 0 && q.height > 0) chars.push({ ch, x: r2(q.x - O.x), y: r2(q.y - O.y), w: r2(q.width), h: r2(q.height), fs: r2(parseFloat(c.fontSize) * z), fw: c.fontWeight === "normal" ? "400" : c.fontWeight, ls: r2((parseFloat(c.letterSpacing) || 0) * z), fam, color: col, bg: round(me.bg), deco: c.textDecorationLine === "none" ? "" : c.textDecorationLine });
          }
          i += len;
        }
        if (lost) clipped.push(`${n.data.trim().slice(0, 24)} → '${lost}'`);
      }
    };
    const svg = (sv, ctx) => {
      const go = (el, op) => {
        const c = getComputedStyle(el);
        if (c.display === "none" || c.visibility === "hidden" || /^(defs|clipPath|mask|linearGradient|radialGradient|filter|title|desc|symbol|pattern)$/i.test(el.tagName)) return;
        const o = op * parseFloat(c.opacity);
        if (o < 0.02) return;
        if (el.children.length && !/^text$/i.test(el.tagName)) { [...el.children].forEach((k) => go(k, o)); return; }
        const b = el.getBoundingClientRect(); if (!b.width && !b.height) return;
        const one = (v, a) => { if (/url/.test(v)) return "url"; const q = rgba(v), al = q[3] * parseFloat(a) * o; return al < 0.02 ? "" : round(over(q, al, ctx.bg)).join(); };
        const f = one(c.fill, c.fillOpacity), s = parseFloat(c.strokeWidth) ? one(c.stroke, c.strokeOpacity) : "";
        if (!f && !s) return;
        const m = el.getScreenCTM ? el.getScreenCTM() : null, k = m ? Math.hypot(m.a, m.b) : 1;
        const e = { ...box(b), tag: el.tagName.toLowerCase(), fill: f, stroke: s, sw: s ? r2(parseFloat(c.strokeWidth) * (c.vectorEffect === "non-scaling-stroke" ? 1 : k)) : 0, dash: s && c.strokeDasharray !== "none" ? c.strokeDasharray : "" };
        if (/^text$/i.test(el.tagName)) { e.text = el.textContent.trim(); e.fs = r2(parseFloat(c.fontSize) * k); e.fw = c.fontWeight; }
        shapes.push(e);
      };
      [...sv.children].forEach((k) => go(k, ctx.op));
    };
    // root 위쪽 바탕부터
    let bg = [255, 255, 255];
    const up = []; for (let e = root.parentElement; e; e = e.parentElement) up.unshift(e);
    up.forEach((e) => { const q = rgba(getComputedStyle(e).backgroundColor); if (q[3]) bg = over(q, q[3], bg); });
    walk(root, { op: 1, z: 1, bg, clip: [-1e9, -1e9, 1e9, 1e9] });
    // 화면 밖(기기 테두리 · 화면을 감싼 틀 · 화면과 똑같은 크기의 바탕)은 버린다
    const inside = (e) => e.x == null || (e.x > -1.5 && e.x + e.w < O.width + 1.5 && e.y > -1.5 && !(e.w >= O.width - 1 && e.h >= O.height - 1));
    const cut = (l) => l.filter(inside);
    return { size: [r2(O.width), r2(O.height)], chars: cut(chars), boxes: cut(boxes), shapes: cut(shapes), fields: cut(fields), taps: cut(taps), overflow, clipped };
  };
  /** 움직임을 원문에서 잰 것과 같은 때에 멈춘다: 숨쉬기는 가장 밝은 때, 나머지는 끝난 모습 */
  window.__freeze = function () {
    document.activeElement?.blur?.(); // 스크립트가 누른 것이라 브라우저가 키보드 초점 테두리를 그린다 — 손가락으로 누르면 없다
    for (const a of document.getAnimations()) {
      const t = a.effect.getComputedTiming(), inf = t.iterations === Infinity, dur = Number(t.duration) || 0;
      try { a.pause(); a.currentTime = inf ? (t.delay || 0) + dur / 2 : (t.delay || 0) + dur * (t.iterations || 1); } catch { /* 이미 끝난 것 */ }
    }
  };
})();
