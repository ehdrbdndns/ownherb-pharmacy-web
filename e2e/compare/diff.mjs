// 원문 견주기(#144) — capture.inpage.js로 잰 두 화면을 짝지어 다른 곳을 찾는다. 짝은 이름표가 아니라 '칠해진 것'끼리 짓는다.
//   글자: 읽는 차례대로 늘어놓고 맞춘다 → 문구 · 순서 · 자리 · 크기 · 굵기 · 글꼴 · 색
//   상자 · 선 · 그림: 가장 가까운 것끼리 → 자리 · 크기 · 색 · 모서리 · 그림자. 어느 쪽이든 짝이 없으면 다름.
//   간격은 따로 재지 않는다 — 글자와 상자의 자리가 모두 맞으면 간격도 맞다.
import zlib from "node:zlib";

/** 같다고 보는 폭. 자리 · 크기 1px (원문의 소수점 자리 반올림), 색 채널마다 3, 글자 크기 0.2, 모서리 0.6 */
export const TOL = { pos: 1, color: 3, font: 0.2, spacing: 0.05, radius: 0.6 };
const n1 = (v) => Math.round(v * 10) / 10;
const hex = (c) => (Array.isArray(c) ? c : String(c).split(",").map(Number)).map((v) => Math.round(v).toString(16).padStart(2, "0").toUpperCase()).join("");
const col = (c) => (c === "url" ? "그라데이션" : c === "" || c == null ? "없음" : "#" + hex(c));
const colorOff = (a, b) => { if (!a || !b) return (a || "") !== (b || ""); if (a === "url" || b === "url") return a !== b; const p = (c) => (Array.isArray(c) ? c : String(c).split(",").map(Number)); return p(a).some((v, i) => Math.abs(v - p(b)[i]) > TOL.color); };

/** 우리 화면에는 휴대폰 상태 줄(44)이 없다 → 원문을 44 올리고 그 위는 버린다 */
export function shiftOriginal(cap, dy = 44) {
  const up = (l) => l.map((e) => ({ ...e, y: e.y == null ? null : e.y - dy })).filter((e) => e.y == null || e.y + e.h > 0.5);
  return { ...cap, chars: up(cap.chars).filter((c) => c.y > -1), boxes: up(cap.boxes), shapes: up(cap.shapes), fields: up(cap.fields), taps: up(cap.taps) };
}

/** 테두리와 '번짐 없는 안쪽 그림자'는 화면에서 똑같은 선이다 → 둘 다 선으로 푼다 */
function primitives(cap) {
  const boxes = [], lines = [];
  for (const b of cap.boxes) {
    const pseudo = b.tag.includes("::"), add = (x, y, w, h, c) => lines.push({ x, y, w, h, c, tag: b.tag });
    const soft = [];
    if (b.x == null) { boxes.push({ ...b, pseudo }); continue; }
    if (b.border) b.border.split("|").forEach((s, i) => { if (!s) return; const [w, style, c] = s.split(" "), t = parseFloat(w), k = c + (style === "solid" ? "" : " " + style); i === 0 ? add(b.x, b.y, b.w, t, k) : i === 1 ? add(b.x + b.w - t, b.y, t, b.h, k) : i === 2 ? add(b.x, b.y + b.h - t, b.w, t, k) : add(b.x, b.y, t, b.h, k); });
    if (b.shadow) for (const s of b.shadow.split(" + ")) {
      const [c, ...r] = s.split(" "), v = r.filter((x) => x !== "inset").map(parseFloat), inset = r.includes("inset");
      if (inset && !v[2]) {
        const k = v[3] || 0;
        const t = Math.max(0, v[1] + k), bt = Math.max(0, -v[1] + k), l = Math.max(0, v[0] + k), rt = Math.max(0, -v[0] + k);
        if (t) add(b.x, b.y, b.w, t, c); if (bt) add(b.x, b.y + b.h - bt, b.w, bt, c); if (l) add(b.x, b.y, l, b.h, c); if (rt) add(b.x + b.w - rt, b.y, rt, b.h, c);
      } else soft.push(c + " " + v.join("/") + (inset ? " 안" : ""));
    }
    if (b.bg || b.img || soft.length || (b.border && b.r)) boxes.push({ ...b, pseudo, shadow: soft.join(" + "), outline: !b.bg && !b.img && !soft.length });
  }
  return { boxes, lines };
}

/** 글자 맞추기: 같은 글자끼리, 자리와 색이 가까울수록 좋은 짝 */
function alignChars(A, B) {
  const n = A.length, m = B.length, W = m + 1, S = new Float32Array((n + 1) * W);
  const sc = (a, b) => (a.ch !== b.ch ? -1 : 1 + (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 3 ? 0.6 : Math.abs(a.y - b.y) < 30 ? 0.2 : 0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const s = sc(A[i], B[j]); S[i * W + j] = Math.max(S[(i + 1) * W + j], S[i * W + j + 1], s > 0 ? s + S[(i + 1) * W + j + 1] : 0); }
  const pairs = [], onlyA = [], onlyB = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    const s = sc(A[i], B[j]);
    if (s > 0 && Math.abs(S[i * W + j] - (s + S[(i + 1) * W + j + 1])) < 1e-3) pairs.push([A[i++], B[j++]]);
    else if (S[(i + 1) * W + j] >= S[i * W + j + 1]) onlyA.push(A[i++]); else onlyB.push(B[j++]);
  }
  onlyA.push(...A.slice(i)); onlyB.push(...B.slice(j));
  return { pairs, onlyA, onlyB };
}
const runsOf = (list) => { const out = []; for (const c of list) { const p = out[out.length - 1]; if (p && Math.abs(p.last.y - c.y) < 4 && c.x - p.last.x - p.last.w < 14 && c.x > p.last.x - 1) { p.text += c.ch; p.last = c; p.rects.push([c.x, c.y, c.w, c.h]); p.list.push(c); } else out.push({ text: c.ch, x: c.x, y: c.y, last: c, list: [c], rects: [[c.x, c.y, c.w, c.h]] }); } return out; };

function pairNear(A, B, cost, max) {
  const all = [];
  A.forEach((a, i) => B.forEach((b, j) => { const c = cost(a, b); if (c <= max) all.push([c, i, j]); }));
  all.sort((p, q) => p[0] - q[0]);
  const ua = new Set(), ub = new Set(), pairs = [];
  for (const [, i, j] of all) if (!ua.has(i) && !ub.has(j)) { ua.add(i); ub.add(j); pairs.push([A[i], B[j]]); }
  return { pairs, onlyA: A.filter((_, i) => !ua.has(i)), onlyB: B.filter((_, j) => !ub.has(j)) };
}
const geo = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h);
const at = (e) => `(${n1(e.x ?? 0)},${n1(e.y ?? 0)} ${n1(e.w)}×${n1(e.h)})`;

/** units: 다른 것 하나하나의 이름표(우리 쪽 몇 번째 글자 · 상자 · 선 · 그림의 무엇). 원문을 여러 번 그려 견줄 때 '늘 다른 것'만 남기는 데 쓴다 → everyTime
 *  @returns {{kind:string, what:string, orig:string, ours:string, x:number, y:number, at:number[][], units:{key:string, ch?:string}[]}[]} kind: 문구 자리 글자 색 상자 선 그림 칸글 */
export function compare(orig, ours, { loose = false } = {}) {
  const out = [], far = loose ? 1e9 : 40;
  const PA = primitives(orig), PB = primitives(ours), id = new Map();
  for (const [t, l] of [["글자", ours.chars], ["상자", PB.boxes], ["선", PB.lines], ["그림", ours.shapes], ["칸", ours.fields]]) l.forEach((e, i) => id.set(e, t + i));
  /** mine: 우리 쪽 짝(없으면 원문에만 있는 것 → 내용으로 이름 짓는다) */
  const push = (kind, what, a, b, e, mine) => out.push({ kind, what, orig: a, ours: b, x: n1(e?.x ?? 0), y: n1(e?.y ?? 0), at: e?.rects ?? [e, mine].filter((r) => r?.x != null).map((r) => [r.x, r.y, r.w ?? 14, r.h ?? 20]), units: e?.units ?? [{ key: mine ? `${kind} ${what.split(" ").pop()} ${id.get(mine)}` : `${kind} 원문만 ${what} ${Math.round(e?.w ?? 0)}` }] });

  // ── 글자
  const { pairs, onlyA, onlyB } = alignChars(orig.chars, ours.chars);
  for (const r of runsOf(onlyA)) push("문구", r.text, "있음", "없음", { ...r, units: r.list.map((c) => ({ key: `문구 원문만 ${c.ch}`, ch: c.ch })) });
  for (const r of runsOf(onlyB)) push("문구", r.text, "없음", "있음", { ...r, units: r.list.map((c) => ({ key: `문구 우리만 ${id.get(c)}`, ch: c.ch })) });
  const why = pairs.map(([a, b]) => {
    const d = [];
    if (Math.abs(a.fs - b.fs) > TOL.font) d.push(["글자", "크기", a.fs, b.fs]);
    if (a.fw !== b.fw) d.push(["글자", "굵기", a.fw, b.fw]);
    if (Math.abs(a.ls - b.ls) > TOL.spacing) d.push(["글자", "자간", a.ls, b.ls]);
    if (a.fam !== b.fam) d.push(["글자", "글꼴", a.fam, b.fam]);
    if (a.deco !== b.deco) d.push(["글자", "줄", a.deco || "없음", b.deco || "없음"]);
    if (colorOff(a.color, b.color)) d.push(["색", "글자색", col(a.color), col(b.color)]);
    const dx = b.x - a.x, dy = b.y + b.h / 2 - (a.y + a.h / 2);
    if (!loose && (Math.abs(dx) > TOL.pos || Math.abs(dy) > TOL.pos)) d.push(["자리", "자리", "", `${n1(dx) > 0 ? "+" : ""}${n1(dx)},${n1(dy) > 0 ? "+" : ""}${n1(dy)}`]);
    return d;
  });
  for (const key of ["크기", "굵기", "자간", "글꼴", "줄", "글자색", "자리"]) {
    let cur = null;
    const flush = () => { if (cur) push(cur.k, `'${cur.text}' ${key}`, String(cur.a), String(cur.b), cur); cur = null; };
    pairs.forEach(([a, b], i) => {
      const d = why[i].find((x) => x[1] === key);
      if (!d) return flush();
      const same = cur && (key === "자리" ? Math.abs(cur.last.y - a.y) < 4 : String(cur.a) === String(d[2]) && String(cur.b) === String(d[3]));
      if (!same) { flush(); cur = { k: d[0], text: "", a: key === "자리" ? `${n1(a.x)},${n1(a.y)}` : d[2], b: d[3], x: a.x, y: a.y, rects: [], units: [] }; }
      cur.text += a.ch; cur.last = a; cur.rects.push([a.x, a.y, a.w, a.h]); cur.units.push({ key: `${key} ${id.get(b)}`, ch: a.ch });
    });
    flush();
  }

  // ── 상자
  const face = (b) => [b.bg ? "바탕" : "", b.img ? "그림" : "", b.shadow ? "그림자" : "", b.outline ? "테" : ""].join();
  // 자리를 모르는 가상 요소(흐름 안)는 크기로만
  const bx = pairNear(PA.boxes, PB.boxes, (a, b) => (a.x == null || b.x == null ? (a.x == null && b.x == null ? Math.abs(a.w - b.w) + Math.abs(a.h - b.h) : 1e10) : geo(a, b)) + (face(a) === face(b) ? 0 : 12) + (colorOff(a.bg, b.bg) ? 6 : 0), loose ? 1e8 : far);
  for (const a of bx.onlyA) push("상자", `${face(a)} ${a.bg ? col(a.bg) : ""}`, at(a) + " " + a.tag, "없음", a);
  for (const b of bx.onlyB) push("상자", `${face(b)} ${b.bg ? col(b.bg) : ""}`, "없음", at(b) + " " + b.tag, b, b);
  for (const [a, b] of bx.pairs) {
    const name = `${b.tag}`;
    if (!loose && a.x != null && b.x != null && [a.x - b.x, a.y - b.y, a.x + a.w - b.x - b.w, a.y + a.h - b.y - b.h].some((v) => Math.abs(v) > TOL.pos)) push("상자", name + " 자리", at(a), at(b), a, b);
    // 한쪽만 바탕이 없어도 보이는 색이 같으면 같은 칸이다
    if (colorOff(a.bg || a.flat, b.bg || b.flat) && (a.bg || b.bg)) push("색", name + " 바탕", col(a.bg), col(b.bg), a, b);
    if (Math.abs(a.r - b.r) > TOL.radius && (!loose || a.r < Math.min(a.h, a.w) / 2 - 0.6)) push("상자", name + " 모서리", String(a.r), String(b.r), a, b);
    if (!!a.img !== !!b.img) push("색", name + " 바탕 그림", a.img || "없음", b.img || "없음", a, b);
    if ((a.shadow || "") !== (b.shadow || "")) push("상자", name + " 그림자", a.shadow || "없음", b.shadow || "없음", a, b);
  }

  // ── 선
  const ln = pairNear(PA.lines, PB.lines, (a, b) => geo(a, b) + (a.c === b.c ? 0 : 4), loose ? 1e8 : 30);
  const rgbOf = (c) => c.split(" ")[0];
  for (const a of ln.onlyA) push("선", col(rgbOf(a.c)), at(a) + " " + a.tag, "없음", a);
  for (const b of ln.onlyB) push("선", col(rgbOf(b.c)), "없음", at(b) + " " + b.tag, b, b);
  for (const [a, b] of ln.pairs) {
    if (!loose && geo(a, b) > TOL.pos * 2) push("선", b.tag + " 자리", at(a), at(b), a, b);
    if (colorOff(rgbOf(a.c), rgbOf(b.c))) push("색", b.tag + " 선", col(rgbOf(a.c)), col(rgbOf(b.c)), a, b);
    if (a.c.split(" ")[1] !== b.c.split(" ")[1]) push("선", b.tag + " 모양", a.c, b.c, a, b);
  }

  // ── svg 안의 도형
  // 글자 크게(loose)에서는 자리가 밀리므로 그린 차례대로 짝짓는다
  const sh = loose && orig.shapes.length === ours.shapes.length ? { pairs: orig.shapes.map((a, i) => [a, ours.shapes[i]]), onlyA: [], onlyB: [] } : pairNear(orig.shapes, ours.shapes, (a, b) => geo(a, b) + (colorOff(a.fill, b.fill) ? 3 : 0) + (colorOff(a.stroke, b.stroke) ? 3 : 0) + ((a.text || "") === (b.text || "") ? 0 : 50), loose ? 1e8 : 24);
  const nm = (s) => `${s.tag}${s.text ? ` '${s.text}'` : ""}`;
  for (const a of sh.onlyA) push("그림", nm(a) + ` ${col(a.fill)}/${col(a.stroke)}`, at(a), "없음", a);
  for (const b of sh.onlyB) push("그림", nm(b) + ` ${col(b.fill)}/${col(b.stroke)}`, "없음", at(b), b, b);
  for (const [a, b] of sh.pairs) {
    if (!loose && [a.x - b.x, a.y - b.y, a.w - b.w, a.h - b.h].some((v) => Math.abs(v) > TOL.pos)) push("그림", nm(a) + " 자리", at(a), at(b), a, b);
    if (colorOff(a.fill, b.fill)) push("색", nm(a) + " 채움", col(a.fill), col(b.fill), a, b);
    if (colorOff(a.stroke, b.stroke)) push("색", nm(a) + " 선", col(a.stroke), col(b.stroke), a, b);
    if (!loose && Math.abs(a.sw - b.sw) > 0.3) push("그림", nm(a) + " 선 굵기", String(a.sw), String(b.sw), a, b);
    if (!!a.dash !== !!b.dash) push("그림", nm(a) + " 점선", a.dash || "없음", b.dash || "없음", a, b);
    if (a.text && (Math.abs(a.fs - b.fs) > TOL.font || a.fw !== b.fw)) push("글자", nm(a), `${a.fs}/${a.fw}`, `${b.fs}/${b.fw}`, a, b);
  }

  // ── 입력 칸 · 가상 요소의 글 ('✓')
  const fa = [...orig.fields], fb = [...ours.fields];
  while (fa.length || fb.length) {
    const a = fa.shift(), k = a ? fb.findIndex((f) => f.text === a.text && f.kind === a.kind) : 0, b = k < 0 ? undefined : fb.splice(k, 1)[0];
    if (!a || !b) { push("칸글", (a || b).text, a ? "있음" : "없음", b ? "있음" : "없음", a || b, b); continue; }
    if (Math.abs(a.fs - b.fs) > TOL.font || a.fw !== b.fw) push("글자", `'${a.text}' (${a.kind})`, `${a.fs}/${a.fw}`, `${b.fs}/${b.fw}`, a, b);
    if (colorOff(a.color, b.color)) push("색", `'${a.text}' (${a.kind})`, col(a.color), col(b.color), a, b);
    if (!loose && a.kind === "field" && (geo(a, b) > 3 || a.lh !== b.lh || a.pad !== b.pad)) push("자리", `'${a.text}' (${a.kind})`, `${at(a)} ${a.lh} ${a.pad}`, `${at(b)} ${b.lh} ${b.pad}`, a, b);
  }
  return out;
}

/** 원문을 여러 번 그려 견준 결과에서 늘 다른 것만 남긴다. 우리 것이 원문의 그림 가운데 하나와 같으면 같은 것이다
 *  (원문은 같은 화면도 두 모습으로 그린다). 기준은 마지막 그림의 목록 */
export function everyTime(draws) {
  const sets = draws.map((l) => new Set(l.flatMap((d) => d.units.map((u) => u.key))));
  const least = draws.reduce((m, l) => (l.length < m.length ? l : m));
  return least.flatMap((d) => {
    const units = d.units.filter((u) => sets.every((x) => x.has(u.key)));
    if (!units.length) return [];
    const same = units.length === d.units.length, at = same ? d.at : d.at.filter((_, i) => units.includes(d.units[i]));
    return [{ ...d, units, at, x: n1(at[0]?.[0] ?? d.x), y: n1(at[0]?.[1] ?? d.y), what: same || !d.what.startsWith("'") ? (d.units[0].ch && !d.what.startsWith("'") ? units.map((u) => u.ch).join("") : d.what) : `'${units.map((u) => u.ch).join("")}' ${d.what.split(" ").pop()}` }];
  });
}

// ── 그림 견주기: 재기가 놓치는 것(번짐 · 인형 · 섞기)을 잡는 마지막 그물
export function decodePng(buf) {
  let p = 8, w = 0, h = 0, ch = 4; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString("ascii", p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : d[9] === 2 ? 3 : 0; if (!ch || d[8] !== 8) throw new Error("모르는 PNG"); }
    if (type === "IDAT") idat.push(d);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), st = w * ch, px = Buffer.alloc(st * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], o = y * st;
    for (let x = 0; x < st; x++) {
      const v = raw[y * (st + 1) + 1 + x], a = x >= ch ? px[o + x - ch] : 0, b = y ? px[o + x - st] : 0, c = x >= ch && y ? px[o + x - st - ch] : 0;
      let q = 0;
      if (f === 1) q = a; else if (f === 2) q = b; else if (f === 3) q = (a + b) >> 1; else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); q = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = (v + q) & 255;
    }
  }
  return { w, h, ch, px };
}
/** 겹쳐 보기: 원문을 흐리게 깔고, 색이 limit보다 다른 점을 빨갛게 칠한 그림. 돌려주는 것 = { png, share: 다른 점의 비율(%) } */
export function redOverlay(A, B, limit = 24) {
  const w = Math.min(A.w, B.w), h = Math.min(A.h, B.h), raw = Buffer.alloc((w * 3 + 1) * h);
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * A.w + x) * A.ch, j = (y * B.w + x) * B.ch, o = y * (w * 3 + 1) + 1 + x * 3;
    const hot = Math.max(...[0, 1, 2].map((k) => Math.abs(A.px[i + k] - B.px[j + k]))) > limit;
    if (hot) n++;
    for (let k = 0; k < 3; k++) raw[o + k] = hot ? (k ? 30 : 255) : A.px[i + k] * 0.55;
  }
  const chunk = (type, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(type, 4, "ascii"); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return { png: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]), share: Math.round((n / (w * h)) * 10000) / 100 };
}
const CELL = 8;
/** 8×8px 칸의 평균 색이 `limit`보다 다른 칸 → Map(칸 번호 → 차이). down: 원문을 그만큼 내려서 견준다 (다시 그린 원문은 위 줄이 2px 높다). 글자 가장자리의 번짐 차이는 평균에서 사라진다.
 *  원문 시연 기기의 둥근 아래 모서리(42)는 뺀다 */
export function hotCells(A, B, { scale = 2, limit = 6, corner = 42, down = 0 } = {}) {
  const up = down * scale;
  const w = Math.min(A.w, B.w), h = Math.min(A.h, B.h), s = CELL * scale, cols = Math.floor(w / s), rows = Math.floor(h / s), hot = new Map(), W = w / scale, H = h / scale;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = c * CELL, dx = x0 + CELL / 2 < W / 2 ? corner - x0 : x0 + CELL - (W - corner), dy = r * CELL + CELL - (H - corner);
    if (dx > 0 && dy > 0 && Math.hypot(dx, dy) > corner - 1) continue;
    const sum = [0, 0, 0];
    for (let y = r * s; y < (r + 1) * s; y++) for (let x = c * s; x < (c + 1) * s; x++) for (let k = 0; k < 3; k++) sum[k] += B.px[(y * B.w + x) * B.ch + k] - A.px[(Math.max(0, y - up) * A.w + x) * A.ch + k];
    const d = Math.max(...sum.map((v) => Math.abs(v) / (s * s)));
    if (d > limit) hot.set(r * 1000 + c, d);
  }
  return hot;
}
/** 원문을 여러 번 그린 가운데 늘 다른 칸만 이어 붙여 네모로. skip: [x,y,w,h] — 이미 이유를 찾은 자리(허락된 차이) */
export function hotAreas(maps, skip = []) {
  const hot = new Map([...maps[0]].filter(([k]) => maps.every((m) => m.has(k)) && !skip.some((q) => { const x = (k % 1000) * CELL, y = Math.floor(k / 1000) * CELL; return x < q[0] + q[2] + 1 && x + CELL > q[0] - 1 && y < q[1] + q[3] + 1 && y + CELL > q[1] - 1; })).map(([k]) => [k, Math.min(...maps.map((m) => m.get(k)))]));
  const seen = new Set(), areas = [];
  for (const k of hot.keys()) {
    if (seen.has(k)) continue;
    const q = [k]; seen.add(k); let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0, m = 0;
    while (q.length) { const i = q.pop(), r = Math.floor(i / 1000), c = i % 1000; x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, r); y1 = Math.max(y1, r); m = Math.max(m, hot.get(i)); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const j = (r + a) * 1000 + c + b; if (hot.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } } }
    areas.push({ x: x0 * CELL, y: y0 * CELL, w: (x1 - x0 + 1) * CELL, h: (y1 - y0 + 1) * CELL, max: n1(m) });
  }
  return areas;
}
