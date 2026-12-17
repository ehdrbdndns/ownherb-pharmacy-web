// 몸 그림 부위 7개 · 증상 목록 (티켓 #109 → #131 원문 자료에서 만듦).
// 자료: symptomData.ts = 원문 window.SYM81 :22077 601개 + 바로 진료 21 + 분야 체크 새 번호 7 (scripts/gen-symptoms.ts가 뽑음, 원문 줄은 original/extract.ts).
// 이 파일은 그 자료로 고객 화면 목록 · 많이 고른 증상 · 증상 찾기를 원문 규칙대로 만든다. 대조 시험: symptomData.test.ts · symptomSearch.test.ts.
// 증상 id(부위.묶음.번호)는 원문 그대로 둔다 — 한약사 PC · 처방 연결 · 분야 체크(#111)와 맞추려고.
// 바뀐 것: 증상마다 묻는 것 = 언제부터 5칸 · 지난 7일 중 며칠 4칸(1~2 · 3~4 · 5~6일 · 매일 = 1~4) · 강도 1~10 (N:32808 · N:1854).
//          옛 '얼마나 자주(주 1~2일 · 주 3일 이상)' · '하루 중 언제'는 묻지 않는다.
import type { CheckSex } from "../../api/check";
import { CELLS } from "./cells";
import { SYM_DATA, type SymRow } from "./symptomData";

export interface Region {
  ri: number;
  t: string;
  hz: string;
  sub: string;
}

export const REGIONS: Region[] = [
  { ri: 0, t: "머리 · 얼굴", hz: "頭面", sub: "머리 · 눈 · 코 · 귀 · 입" },
  { ri: 1, t: "목 · 어깨", hz: "頸肩", sub: "목 · 어깨 · 날개뼈" },
  { ri: 2, t: "가슴 · 배", hz: "胸腹", sub: "가슴 · 배 · 등" },
  { ri: 3, t: "팔 · 손", hz: "臂手", sub: "팔 · 손 · 손목" },
  { ri: 4, t: "아랫배 · 허리", hz: "腰腹", sub: "허리 · 골반 · 대소변 · 생리" },
  { ri: 5, t: "다리 · 발", hz: "股足", sub: "허벅지 · 무릎 · 발" },
  { ri: 6, t: "마음", hz: "心", sub: "잠 · 기력 · 마음 · 피부" },
];

// 증상 하나. g = 고객 화면 묶음 이름 · k = 핵심 18문항 칩 · fold = '더 자세히' 안에 접힘(고를 수는 있음) · fem = 여성만 ([여성] 묶음 + 다른 묶음의 생리 관련 증상)
// urgent = '바로 진료가 먼저인 증상' — 자세히 묻는 증상 목록에는 안 넣고, 부위 화면 아래 따로 보인다 (#110, N:22182. 원문은 N:27455 CSS로 숨기고 한약사 PC '주의 신호'에서 물음 → open-questions)
// cell = 분야 체크(#111)로만 들어오는 증상 — 몸 그림 부위 화면 목록에는 안 나옴 (원문 '가 · 나' 칸, N:56832-56835)
// auto = 생리 질문 답으로 저절로 체크되는 칩 — 고객 화면에서 숨김 (v2:25156-25168, #39)
export interface Sym { id: string; t: string; g: string; k?: string; fold?: true; fem?: true; urgent?: true; auto?: true; cell?: true }

export const SYM_ROW_BY_ID: Record<string, SymRow> = Object.fromEntries(SYM_DATA.map((o) => [o.id, o]));

/** 원문 sexOK (:22100) — 묶음 sx 또는 증상 sx가 '여'면 여자만, '남'이면 남자만 */
const sexOk = (o: SymRow, sex: CheckSex | null) => !((o.gsx || o.sx) === "여" && sex !== "여") && !((o.gsx || o.sx) === "남" && sex !== "남");

/** 원문 groups(ri, sex) (:22104) — 부위 안 원문 묶음. 증상은 pop 큰 순, 묶음은 pop 합 큰 순 (같으면 원문 순서). 숨긴 증상도 들어 있다 */
export function origGroups(ri: number, sex: CheckSex | null): { gi: number; gn: string; items: SymRow[] }[] {
  const out: { gi: number; gn: string; items: SymRow[]; pp: number }[] = [];
  for (const o of SYM_DATA) {
    if (o.ri !== ri || o.gi == null || o.gn == null || o.w || o.added || !sexOk(o, sex)) continue;
    const g = out.find((x) => x.gi === o.gi);
    if (g) g.items.push(o);
    else out.push({ gi: o.gi, gn: o.gn, items: [o], pp: 0 });
  }
  for (const g of out) {
    g.items.sort((a, b) => b.pop - a.pop);
    g.pp = g.items.reduce((s, o) => s + o.pop, 0);
  }
  return out.sort((a, b) => b.pp - a.pp);
}

/** 고객 화면에서 합쳐 부르는 묶음 (v12.76 :27873 SETS) */
const SETS: [number, string, string[]][] = [
  [0, "머리", ["머리 · 두통", "어지러움", "열감 · 두피 · 머리카락"]],
  [0, "얼굴", ["얼굴", "입 · 입술 · 혀 · 잇몸", "코", "귀", "눈"]],
  [1, "목 · 어깨", ["목", "어깨", "목에서 어깨로"]],
];
/** 원문이 '생리량' 답으로 저절로 고르는 칩 (#39) */
const AUTO = ["4.4.3"];
/** 원문은 남자에게도 보이지만 생리 관련이라 여자만으로 정한 것 (#38 판단 — 원문과 다른 곳) */
const FEM_EXTRA = ["0.0.14", "4.1.9"];

/** 고객 화면 부위 목록 — 원문 휴대폰 화면 순서(묶음 pop 합 순, 합친 묶음은 맨 앞 살아 있는 묶음 자리 :27880-27900), 숨긴 증상 뺌 */
function customerRegion(ri: number): Sym[] {
  const G = origGroups(ri, "여");
  const alive = (g: { items: SymRow[] }) => g.items.some((o) => !o.hidden);
  const out: { g: string; items: SymRow[] }[] = [];
  for (const g of G) {
    const set = SETS.find(([r, , L]) => r === ri && L.includes(g.gn));
    if (!set) {
      out.push({ g: g.gn, items: g.items });
      continue;
    }
    const members = G.filter((h) => set[2].includes(h.gn));
    const hostName = set[2].find((n) => members.some((h) => h.gn === n && alive(h)));
    const host = members.find((h) => h.gn === hostName) ?? members[0];
    if (g === host) out.push({ g: set[1], items: [...host.items, ...members.filter((h) => h !== host).flatMap((h) => h.items)] });
  }
  return out.flatMap(({ g, items }) =>
    items
      .filter((o) => !o.hidden && !AUTO.includes(o.id))
      .map((o) => {
        const s: Sym = { id: o.id, t: o.t, g };
        if (o.k) s.k = o.k;
        if (o.fold) s.fold = true;
        if (o.gsx === "여" || o.sx === "여" || FEM_EXTRA.includes(o.id)) s.fem = true;
        return s;
      }),
  );
}

/** 분야 체크 칸이 가리키는 증상 번호 */
const cellIds = new Set(CELLS.flatMap((c) => [...c.ids, ...(c.alt ?? []), ...(c.sub ?? []).map(([, id]) => id)]));

export const SYMS: Sym[] = [
  ...[0, 1, 2, 3, 4, 5, 6].flatMap(customerRegion),
  // 생리 답으로 저절로 체크 (적음 · 많음 → 이 칩, #39)
  ...AUTO.map((id): Sym => ({ id, t: SYM_ROW_BY_ID[id].t, g: SYM_ROW_BY_ID[id].gn ?? "", fem: true, auto: true })),
  // 바로 진료가 먼저인 증상 (id = ri.w.n)
  ...SYM_DATA.filter((o) => o.w).map((o): Sym => ({ id: o.id, t: o.t, g: "바로 진료", urgent: true })),
  // 분야 체크로만 들어오는 증상 — 몸 그림에서 숨긴 증상 가운데 칸이 가리키는 것('가') + 90번대 새 번호('나')
  ...SYM_DATA.filter((o) => (o.hidden || o.added) && cellIds.has(o.id)).map((o): Sym => ({ id: o.id, t: o.t, g: "분야 체크", cell: true })),
];

export const SYM_BY_ID: Record<string, Sym> = Object.fromEntries(SYMS.map((s) => [s.id, s]));
export const regionOf = (id: string) => Number(id.split(".")[0]);

/** '바로 진료가 먼저인 증상'(위험 신호) 21개 — 부위 화면 아래 따로 보인다 (#110, N:22182). 자세히 묻는 증상 목록(symsOf · groupsOf)에는 안 들어간다 */
export const URGENT: Sym[] = SYMS.filter((s) => s.urgent);
export const urgentOf = (ri: number) => URGENT.filter((s) => regionOf(s.id) === ri);

/** 고객 화면에 보이는 증상인가 (바로 진료 · 생리 자동 칩은 숨김, 남자는 여성 묶음 · 생리 관련 숨김). 성별을 아직 모르면 여자 목록 */
export const symVisible = (s: Sym, sex: CheckSex | null) => !s.urgent && !s.auto && (sex !== "남" || !s.fem);
export const symsOf = (ri: number, sex: CheckSex | null) => SYMS.filter((s) => regionOf(s.id) === ri && !s.cell && symVisible(s, sex));
/** 부위의 묶음 (고객 화면 순서) */
export function groupsOf(ri: number, sex: CheckSex | null): { g: string; items: Sym[] }[] {
  const out: { g: string; items: Sym[] }[] = [];
  for (const s of symsOf(ri, sex)) {
    const g = out.find((x) => x.g === s.g);
    if (g) g.items.push(s);
    else out.push({ g: s.g, items: [s] });
  }
  return out;
}

/** 원문 topR(ri, sex, 8) (:22121) — 부위의 '많이 고른 증상' 8개(원문 성별 기준 · 숨긴 증상도 들어 있음) */
export function popularOf(ri: number, sex: CheckSex | null): SymRow[] {
  // 성별을 아직 모르면 여자 목록 (symVisible과 같은 기준)
  const all = origGroups(ri, sex ?? "여").flatMap((g) => g.items);
  return all.filter((o, i) => all.findIndex((x) => x.id === o.id) === i).sort((a, b) => b.pop - a.pop).slice(0, 8);
}
/**
 * 부위 맨 위 '자주 고르는 증상' — 원문 고객 휴대폰 화면 그대로: 제목 바꿈(:25647) · 8개 가운데 앞 4칸만(:25652), 숨긴 증상 칸은 비어 보임.
 * 그래서 부위에 따라 1~4개. 고른 증상은 아래 묶음에서 보인다.
 */
export const topOf = (ri: number, sex: CheckSex | null): Sym[] =>
  popularOf(ri, sex)
    .slice(0, 4)
    .map((o) => SYM_BY_ID[o.id])
    .filter((s): s is Sym => !!s && !s.cell && symVisible(s, sex));

// ── 증상 찾기 (원문 listHTML :22163-22164 · 입력 칸 :22180 · 입력 :22226-22227) ──
export const SEARCH_LABEL = "증상 찾기";
const SEARCH_EX = ["두통", "저림", "속쓰림", "저림", "변비", "쥐", "땀"];
/** 입력 칸 안내 글 — 부위마다 예시 (원문 :22180) */
export const searchPlaceholder = (ri: number) => `증상 찾기 (예: ${SEARCH_EX[ri]})`;
/**
 * 이 부위 안에서 이름에 찾는 글이 들어 있는 증상 (원문 o.t.includes(q), 앞뒤 빈칸은 뺀다). 빈 글이면 null(찾지 않고 목록을 보인다).
 * 순서는 원문과 같다(원문 묶음 순 · 묶음 안 pop 순). 원문은 숨긴 증상까지 세었지만 여기서는 화면에 보이는 증상만 낸다(버그 고침).
 */
export function searchSyms(ri: number, sex: CheckSex | null, q: string): Sym[] | null {
  const t = q.trim();
  if (!t) return null;
  const shown = new Set(symsOf(ri, sex).map((s) => s.id));
  return origGroups(ri, sex ?? "여")
    .flatMap((g) => g.items)
    .filter((o) => shown.has(o.id) && o.t.includes(t))
    .map((o) => SYM_BY_ID[o.id]);
}
/** 결과 줄 (원문 문구 그대로) */
export const searchLine = (q: string, n: number) => (n ? `‘${q.trim()}’ ${n}개` : `‘${q.trim()}’ 이 부위에서 찾지 못했어요 · 아래 ‘그 밖에’에 써 주세요`);

/** 증상마다 묻는 것 — 보기 글 (저장 값은 SINCE 0~4 · DAYS 1~4 · 강도 1~10) */
export const SINCE = ["1주 안", "1달 안", "3달 안", "1년 안", "1년 넘게"];
export const DAYS: [number, string][] = [
  [1, "1~2일"],
  [2, "3~4일"],
  [3, "5~6일"],
  [4, "매일"],
];
export const SEV_MIN = 1;
export const SEV_MAX = 10;
export const SEV_ENDS = ["아주 가벼움", "견디기 힘듦"];
/** '추위 · 더위' → 어느 쪽인가요 (핵심 18문항 A01) */
export const COLD_HOT = "6.2.0";
export const A01O = ["추위를 많이 탐", "추위를 조금 탐", "비슷함", "더위를 조금 탐", "더위를 많이 탐", "위는 덥고 아래는 참"];
/** '대변 불편' → 대변 모양은 주로 (핵심 18문항 A02) */
export const BOWEL = "4.2.0";
export const A02O = ["무름", "보통", "단단함"];
