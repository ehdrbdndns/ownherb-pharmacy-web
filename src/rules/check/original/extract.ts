// 원문 v13.15R에서 증상 자료를 그대로 뽑는다 (티켓 #131). 앱은 이 파일을 가져오지 않는다 — 만드는 스크립트(scripts/gen-symptoms.ts)와 대조 시험만 쓴다.
// 원문을 그대로 실행하지 않고, 실행 때 자료를 바꾸는 곳을 원문 순서대로 되풀이한다. 결과는 브라우저로 원문을 실행해 읽은 고정값(runtime-pin.json)과 같아야 한다.
//
// 최종으로 본 원문 줄 (raw/assignment/v3/ownherb-pharmacy-v13.15R.html):
//   :22077        window.SYM81 — 부위 7 · 묶음 43 · 증상 601 · 바로 진료(w) 21
//   :22095        IDX 번호 = 부위.묶음.번호 · 바로 진료는 부위.w.번호 (이 순서가 곧 원문 IDX 순서)
//   :22100        sexOK — 묶음 sx 또는 증상 sx가 '여'면 여자만, '남'이면 남자만
//   :22101-22103  POPSEED · pop() — 시연용 '많이 고른' 값 (해시 + 핵심 문항 +40 + POPSEED 180-4i)
//   :22104        groups — 부위 안 묶음: 증상은 pop 큰 순, 묶음은 pop 합 큰 순
//   :22121        topR(ri, sex, 8) — '많이 고른 증상' 8개
//   :14546-14555  ALLW 문구 바꾸기 — 이 뒤에 읽히는 스크립트 글자에도 걸린다(MutationObserver). 증상 '갑상선 이상 소견' → '갑상선 이상 상담 메모'
//   :24249-24270  HIDE118 — 고객 화면에서 숨기는 증상 67개(고른 적 있으면 보임)
//   :27215-27219  RM164 — 처방 연결 없는 증상 숨김
//   :27230-27231  FD165 — '더 자세히' 안에 접는 증상 (숨김은 빼고)
//   :27642        이름 바꾸기 '관자놀이가 욱신거림' → '앞머리가 아픔' (FD165 · RM164 · HIDE118은 이 앞에서 옛 이름으로 찾음)
//   :27643-27692  RM172 — v12.72 · v12.76 · v12.80에 뺀 증상(DEL) + 머리 · 얼굴 묶음째 정리(KEEP) − 핵심 문항(k)은 남김 → RM164에 더함
//   :56857-56888  fix6 NA · regNew — 분야 체크로만 들어오는 새 번호 7개(같은 묶음 안 90번대)

export interface OrigRow {
  id: string;
  t: string;
  /** 부위 0~6 */
  ri: number;
  /** 원문 묶음 번호 (바로 진료는 null) */
  gi: number | null;
  /** 원문 묶음 이름 (바로 진료는 null) */
  gn: string | null;
  /** 핵심 18문항 칩 */
  k?: string;
  /** 증상 자체의 성별 */
  sx?: string;
  /** 묶음의 성별 ([여성] 묶음) */
  gsx?: string;
  /** 원문 n90 표시 */
  n90?: number;
  /** 바로 진료가 먼저인 증상 */
  w?: true;
  /** 분야 체크로만 들어오는 새 번호 (fix6) */
  added?: true;
}

export interface OrigSymptoms {
  rows: OrigRow[];
  pop: Record<string, number>;
  hidden: Set<string>;
  fold: Set<string>;
}

interface SymJson {
  R: { n: string; key: string; sub: string; g: { n: string; sx?: string; i: { t: string; k?: string; sx?: string; n90?: number }[] }[]; w: string[] }[];
}

const ALLW: [string | RegExp, string][] = [
  ["아이 키성장", "아이 성장"],
  ["아이 성장기 컨디션", "아이 성장"],
  ["키성장", "성장기 컨디션"],
  ["남성활력", "남성 컨디션 · 피로"],
  ["체질 확정", "체질 경향(상담 참고)"],
  ["변증 결과", "처방 선택 참고 지표"],
  ["한약사 소견", "한약사 상담 메모"],
  [/소견(?!서)/g, "상담 메모"],
];
/** 원문 :14552 fixText와 같은 바꾸기 — 스크립트 글자가 읽힐 때 걸린다 */
const allw = (s: string) => ALLW.reduce((acc, [a, b]) => (a instanceof RegExp ? acc.replace(a, b) : acc.split(a).join(b)), s);

/** `const NAME = <literal>;` 를 찾아 값으로 (ALLW를 먼저 건다) */
function literal(src: string, re: RegExp): unknown {
  const m = re.exec(src);
  if (!m) throw new Error(`원문에서 찾지 못함: ${re}`);
  return new Function(`return (${allw(m[1])});`)();
}

export function extractSymptoms(html: string): OrigSymptoms {
  const symLine = /window\.SYM81=(\{.*\});?\s*$/m.exec(html);
  if (!symLine) throw new Error("window.SYM81 없음");
  const D = JSON.parse(allw(symLine[1])) as SymJson;

  const rows: OrigRow[] = [];
  D.R.forEach((r, ri) => {
    r.g.forEach((g, gi) =>
      g.i.forEach((o, ii) => {
        const row: OrigRow = { id: `${ri}.${gi}.${ii}`, t: o.t, ri, gi, gn: g.n };
        if (o.k) row.k = o.k;
        if (o.sx) row.sx = o.sx;
        if (g.sx) row.gsx = g.sx;
        if (o.n90) row.n90 = o.n90;
        rows.push(row);
      }),
    );
    r.w.forEach((t, wi) => rows.push({ id: `${ri}.w.${wi}`, t, ri, gi: null, gn: null, w: true }));
  });
  const find = (t: string) => rows.find((o) => o.t === t)?.id;

  // ── 숨김 · 접힘 (옛 이름 '관자놀이가 욱신거림'으로 찾는 것들 — :27642 이름 바꾸기 전)
  const hidden = new Set<string>();
  const HIDE = literal(html, /\/\/ 몸 그림 증상 숨기기[^\n]*\n\s*const HIDE = (\{[\s\S]*?\n\s*\});/) as Record<string, string[]>;
  for (const t of Object.keys(HIDE)) {
    const id = find(t);
    if (id) hidden.add(id);
  }
  // :24274-24275 v12.19 '변비와 설사가 번갈아'도 숨김 (HIDE118에 덧붙임)
  if (!/idOf\('변비와 설사가 번갈아'\); if \(x0\) \{ HID\[x0\]/.test(html)) throw new Error("원문 :24275 '변비와 설사가 번갈아' 숨김을 찾지 못함");
  const alt = find("변비와 설사가 번갈아");
  if (alt) hidden.add(alt);
  const RM164 = literal(html, /const RM164 = (\[[^\n]*\]);/) as string[];
  for (const t of RM164) {
    const id = find(t);
    if (id) hidden.add(id);
  }
  const FD165 = literal(html, /const FD165 = (\[[^\n]*\]);/) as string[];
  const foldRaw = FD165.map(find).filter((x): x is string => !!x);

  // ── :27642 이름 바꾸기
  const temple = rows.find((o) => o.t === "관자놀이가 욱신거림");
  if (temple) temple.t = "앞머리가 아픔";

  // ── RM172 (:27643-27692): KEEP 묶음째 + DEL, 핵심 문항은 남김
  const DEL = literal(html, /const DEL = (\[[\s\S]*?\]);\n\s*\/\/ 묶음째/) as string[];
  const KEEP = literal(html, /const KEEP = (\{[^\n]*\});/) as Record<string, string[]>;
  const rm172 = new Set<string>();
  D.R[0].g.forEach((g, gi) => {
    const keep = KEEP[g.n];
    if (!keep) return;
    g.i.forEach((it, ii) => {
      if (!keep.includes(rows.find((o) => o.id === `0.${gi}.${ii}`)!.t) && !keep.includes(it.t)) rm172.add(`0.${gi}.${ii}`);
    });
  });
  for (const t of DEL) {
    const id = find(t);
    if (id) rm172.add(id);
  }
  for (const id of rm172) if (!rows.find((o) => o.id === id)!.k) hidden.add(id);

  const fold = new Set(foldRaw.filter((id) => !hidden.has(id)));

  // ── fix6 새 번호 (:56857-56888): [나] 칸마다 이웃 증상의 묶음 안 90번대
  const NA = literal(html, /const NA = (\{[\s\S]*?\n\s*\});/) as Record<string, [string, string]>;
  let n = 0;
  for (const [t, near] of Object.values(NA)) {
    const o = rows.find((x) => x.id === find(near));
    if (!o || o.gi == null) continue;
    const id = `${o.ri}.${o.gi}.${90 + n++}`;
    const row: OrigRow = { id, t, ri: o.ri, gi: o.gi, gn: o.gn, added: true };
    if (o.gsx) row.gsx = o.gsx;
    rows.push(row);
  }

  // ── pop (:22101-22102). IDX 순서대로 해시, 바로 진료는 0~3, 핵심 문항 +40, POPSEED는 180-4i 더함
  const POPSEED = literal(html, /const POPSEED=(\[[^\n]*?\]);/) as string[];
  const pop: Record<string, number> = {};
  let h = 7;
  for (const o of rows) {
    h = (h * 16807 + o.id.length * 31) % 2147483647;
    pop[o.id] = o.w ? h % 4 : 3 + (h % 28) + (o.k ? 40 : 0);
  }
  POPSEED.forEach((t, i) => {
    const id = find(t);
    if (id) pop[id] = (pop[id] || 0) + 180 - i * 4;
  });

  return { rows, pop, hidden, fold };
}
