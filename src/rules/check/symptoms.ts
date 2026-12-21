// 몸 그림 부위 7개 · 증상 목록 (티켓 #109 → #131 원문 자료에서 만듦).
// 자료: symptomData.ts = 원문 window.SYM81 :22077 601개 + 바로 진료 21 + 분야 체크 새 번호 7 (scripts/gen-symptoms.ts가 뽑음, 원문 줄은 original/extract.ts).
// 이 파일은 그 자료로 고객 화면 묶음 · 많이 고른 증상 · 증상 찾기를 원문 규칙대로 만든다. 대조 시험: symptomData.test.ts · symptomSearch.test.ts.
// 증상 id(부위.묶음.번호)는 원문 그대로 둔다 — 한약사 PC · 처방 연결 · 분야 체크(#111)와 맞추려고.
// 증상마다 묻는 것 = 언제부터 5칸 · 지난 7일 중 며칠 4칸(1~2 · 3~4 · 5~6일 · 매일 = 1~4) · 하루 중 언제 6칸(여러 개, #132) · 강도 1~10 (N:32808 · N:1854 · :22089).
import type { CheckSex } from "../../api/check";
import { SYM_DATA, type SymRow } from "./symptomData";

interface Region {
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

// 증상 하나. g = 고객 화면 묶음 이름 · k = 핵심 18문항 증상 · only = 이 성별에게만 보임([여성] 묶음 · 증상 성별 + 생리 관련 FEM_EXTRA)
// urgent = '바로 진료가 먼저인 증상' — 자세히 묻는 증상 목록에는 안 넣고, 부위 화면 아래 따로 보인다 (#110, N:22182. 원문은 N:27455 CSS로 숨기고 한약사 PC '주의 신호'에서 물음 → open-questions)
// cell = 분야 체크(#111)로만 들어오는 새 번호 — 몸 그림 부위 화면 목록에는 안 나옴 (원문 '나' 칸, N:56832-56835)
// auto = 생리 답으로 채우는 증상 — 고객 몸 그림에서 뺌 (:25417 CHIP · :25477, #39)
// removed = 처방 연결 없음(RM164) · hiddenUnlessPicked = HIDE118 — 고객 화면 어디서나 숨김(HIDE118은 고르면 보임)
interface Sym {
  id: string;
  t: string;
  g: string;
  k?: string;
  only?: "여" | "남";
  urgent?: true;
  auto?: true;
  cell?: true;
  removed?: true;
  hiddenUnlessPicked?: true;
}

/** '많이 고른' 값에 이번 체크에서 더한 것 (원문 popAdd — 화면 상태, 저장 안 함) */
export type PopAdds = Readonly<Record<string, number>>;
const NO_ADDS: PopAdds = {};

/** 고객 화면에서 합쳐 부르는 묶음 (v12.76 :27873 SETS) */
const SETS: [number, string, string[]][] = [
  [0, "머리", ["머리 · 두통", "어지러움", "열감 · 두피 · 머리카락"]],
  [0, "얼굴", ["얼굴", "입 · 입술 · 혀 · 잇몸", "코", "귀", "눈"]],
  [1, "목 · 어깨", ["목", "어깨", "목에서 어깨로"]],
];
/** 생리 답으로 채우는 증상 (원문 :25417 CHIP — 양 · 색 · 덩어리) */
export const AUTO = SYM_DATA.filter((o) => o.periodChip).map((o) => o.id);
/** 원문은 남자에게도 보이지만 생리 관련이라 여자만으로 정한 것 (#38 판단 — 원문과 다른 곳) */
export const FEM_EXTRA = ["0.0.14", "4.1.9"];
/** 펼친 묶음 한 쪽에 보이는 증상 수 (원문 decoSym PGN :35759) */
export const GROUP_PAGE = 14;

/** 이 성별에게만 보이는 증상인가 — 원문 sexOK(:22100)와 고객 화면이 같은 기준. 성별을 아직 모르면 여자 */
const onlyOf = (o: SymRow): "여" | "남" | undefined => (FEM_EXTRA.includes(o.id) ? "여" : ((o.groupSex || o.sex) as "여" | "남" | undefined));
const fits = (only: string | undefined, sex: CheckSex | null) => !only || only === (sex ?? "여");

/** 원문 groups(ri, sex) (:22104) — 부위 안 원문 묶음. 증상은 pop 큰 순, 묶음은 pop 합 큰 순 (같으면 원문 순서). 숨긴 증상도 들어 있다 */
function origGroups(ri: number, sex: CheckSex | null, adds: PopAdds): { gn: string; items: SymRow[] }[] {
  const pop = (o: SymRow) => o.pop + (adds[o.id] ?? 0);
  const out: { gi: number; gn: string; items: SymRow[]; pp: number }[] = [];
  for (const o of SYM_DATA) {
    if (o.region !== ri || o.groupIndex == null || o.groupName == null || o.urgent || o.added || !fits(o.groupSex || o.sex, sex)) continue;
    const g = out.find((x) => x.gi === o.groupIndex);
    if (g) g.items.push(o);
    else out.push({ gi: o.groupIndex, gn: o.groupName, items: [o], pp: 0 });
  }
  for (const g of out) {
    g.items.sort((a, b) => pop(b) - pop(a));
    g.pp = g.items.reduce((n, o) => n + pop(o), 0);
  }
  return out.sort((a, b) => b.pp - a.pp);
}

/** 원문 묶음 이름 → 고객 화면 묶음 이름 (SETS로 합친 것) */
const shownGroupName = (ri: number, gn: string) => SETS.find(([r, , L]) => r === ri && L.includes(gn))?.[1] ?? gn;

const toSym = (o: SymRow): Sym => {
  const s: Sym = { id: o.id, t: o.name, g: o.urgent ? "바로 진료" : o.added ? "분야 체크" : shownGroupName(o.region, o.groupName ?? "") };
  const only = onlyOf(o);
  if (o.coreKey) s.k = o.coreKey;
  if (only) s.only = only;
  if (o.urgent) s.urgent = true;
  if (o.added) s.cell = true;
  if (o.periodChip) s.auto = true;
  if (o.removed) s.removed = true;
  if (o.hiddenUnlessPicked) s.hiddenUnlessPicked = true;
  return s;
};

/** 모든 칸 (원문 IDX 순서) — 번호로 찾을 때 쓴다. 고객 화면 목록은 groupsOf · topOf · searchSyms */
export const SYMS: Sym[] = SYM_DATA.map(toSym);
export const SYM_BY_ID: Record<string, Sym> = Object.fromEntries(SYMS.map((s) => [s.id, s]));
export const regionOf = (id: string) => Number(id.split(".")[0]);

/** '바로 진료가 먼저인 증상'(위험 신호) 21개 — 부위 화면 아래 따로 보인다 (#110, N:22182). 자세히 묻는 증상 목록에는 안 들어간다 */
export const URGENT: Sym[] = SYMS.filter((s) => s.urgent);
export const urgentOf = (ri: number) => URGENT.filter((s) => regionOf(s.id) === ri);

/** 고객이 몸 그림에서 고를 수 있는 증상인가 (바로 진료 · 생리 답으로 채우는 증상은 빼고, 성별이 맞아야). 성별을 아직 모르면 여자 */
export const symVisible = (s: Sym, sex: CheckSex | null) => !s.urgent && !s.auto && fits(s.only, sex);
/**
 * 숨긴 증상이 아닌가 — 처방 연결 없음은 늘 숨김, HIDE118은 고른 것만 보임 (원문 CSS :24303 · :27219 · :27694).
 * 원문 최종 화면은 펼친 묶음 안에서만 이 숨김이 풀린다(G-ik4 :35637 '.b81-g:has(펼침) > .b81-cs .b81-c{display:flex!important}'이 숨김 CSS보다 셈).
 * 묶음 머리 숫자(:27224 rmCount)는 숨김을 뺀 수라 원문 버그로 보고, 사용자 판단(2026-12-17)으로 펼친 묶음에서도 숨긴다 — 원문 화면과 일부러 다른 곳.
 */
const notHidden = (o: SymRow, picked: ReadonlySet<string>) => !o.removed && (!o.hiddenUnlessPicked || picked.has(o.id));
const shown = (rows: SymRow[], sex: CheckSex | null) => rows.map((o) => SYM_BY_ID[o.id]).filter((s) => symVisible(s, sex));

/**
 * 부위의 묶음 (원문 휴대폰 화면 — 묶음 pop 합 순, 합친 묶음은 맨 앞 살아 있는 묶음 자리 :27880-27900).
 * 묶음 안 증상이 모두 처방 연결 없음이면 그 묶음은 숨김(원문 hideEmpty :27697) — 합친 묶음의 한 조각이면 합친 묶음에 그대로 들어간다.
 * 숨긴 증상은 빼고(notHidden), 남은 증상이 없는 묶음도 뺀다. 펼친 묶음의 쪽 나누기는 화면이 한다(GROUP_PAGE).
 */
export function groupsOf(ri: number, sex: CheckSex | null, picked: Iterable<string> = [], adds: PopAdds = NO_ADDS): { g: string; items: Sym[] }[] {
  const P = new Set(picked);
  const G = origGroups(ri, sex, adds);
  const alive = (g: { items: SymRow[] }) => g.items.some((o) => !o.removed);
  const out: { g: string; items: SymRow[] }[] = [];
  for (const g of G) {
    const set = SETS.find(([r, , L]) => r === ri && L.includes(g.gn));
    if (!set) {
      if (alive(g)) out.push({ g: g.gn, items: g.items });
      continue;
    }
    const members = G.filter((h) => set[2].includes(h.gn));
    const hostName = set[2].find((n) => members.some((h) => h.gn === n && alive(h)));
    const host = members.find((h) => h.gn === hostName);
    if (g === host) out.push({ g: set[1], items: [...host.items, ...members.filter((h) => h !== host).flatMap((h) => h.items)] });
  }
  return out
    .map(({ g, items }) => ({ g, items: shown(items.filter((o) => notHidden(o, P)), sex) }))
    .filter((g) => g.items.length);
}

/** 원문 topR(ri, sex, 8) (:22121) — 부위의 '많이 고른 증상' 8개(숨긴 증상도 들어 있음). 성별을 아직 모르면 여자 목록 */
export function popularOf(ri: number, sex: CheckSex | null, adds: PopAdds = NO_ADDS): SymRow[] {
  const pop = (o: SymRow) => o.pop + (adds[o.id] ?? 0);
  const all = origGroups(ri, sex, adds).flatMap((g) => g.items);
  return all
    .filter((o, i) => all.findIndex((x) => x.id === o.id) === i)
    .sort((a, b) => pop(b) - pop(a))
    .slice(0, 8);
}
/**
 * 부위 맨 위 '자주 고르는 증상' — 원문 고객 휴대폰 화면 그대로(:25647-25652): 8개 가운데 앞 4칸 + 5~8번째는 고른 것만.
 * 숨긴 증상(notHidden)은 비어 보인다. 그래서 부위에 따라 1~4개 남짓.
 */
export function topOf(ri: number, sex: CheckSex | null, picked: Iterable<string> = [], adds: PopAdds = NO_ADDS): Sym[] {
  const P = new Set(picked);
  return shown(
    popularOf(ri, sex, adds).filter((o, i) => (i < 4 || P.has(o.id)) && notHidden(o, P)),
    sex,
  );
}

// ── 증상 찾기 (원문 listHTML :22163-22164 · 입력 칸 :22180 · 입력 :22226-22227) ──
export const SEARCH_LABEL = "증상 찾기";
const SEARCH_EX = ["두통", "저림", "속쓰림", "저림", "변비", "쥐", "땀"];
/** 입력 칸 안내 글 — 부위마다 예시 (원문 :22180) */
// 사용자 결정 2026-12-21: 원문 '증상 찾기 (예: …)' → '증상 이름으로 찾기 (예: …)'
export const searchPlaceholder = (ri: number) => `증상 이름으로 찾기 (예: ${SEARCH_EX[ri]})`;
/** 찾는 글 — 앞뒤 빈칸을 빼고, 한글을 자모로 나눠 적어도 같게(NFC) */
const clean = (q: string) => q.normalize("NFC").trim();
/**
 * 이 부위 안에서 이름에 찾는 글이 들어 있는 증상 (원문 o.t.includes(q)). 빈 글이면 null(찾지 않고 목록을 보인다).
 * 순서는 원문과 같다(원문 묶음 순 · 묶음 안 pop 순). 숨긴 증상(notHidden)은 뺀다. 원문은 숨긴 증상까지 세었지만 여기서는 보이는 증상만 낸다(버그 고침).
 */
export function searchSyms(ri: number, sex: CheckSex | null, q: string, picked: Iterable<string> = [], adds: PopAdds = NO_ADDS): Sym[] | null {
  const t = clean(q);
  if (!t) return null;
  const P = new Set(picked);
  return shown(
    origGroups(ri, sex, adds)
      .flatMap((g) => g.items)
      .filter((o) => notHidden(o, P) && o.name.normalize("NFC").includes(t)),
    sex,
  );
}
/** 결과 줄 (원문 문구 그대로) */
export const searchLine = (q: string, n: number) => (n ? `‘${clean(q)}’ ${n}개` : `‘${clean(q)}’ 이 부위에서 찾지 못했어요 · 아래 ‘그 밖에’에 써 주세요`);

/** 증상마다 묻는 것 — 보기 글 (저장 값은 SINCE 0~4 · DAYS 1~4 · 강도 1~10) */
export const SINCE = ["1주 안", "1달 안", "3달 안", "1년 안", "1년 넘게"];
export const DAYS: [number, string][] = [
  [1, "1~2일"],
  [2, "3~4일"],
  [3, "5~6일"],
  [4, "매일"],
];
/** 하루 중 언제 (원문 TOD :22089) — 마지막 '때 없음'은 혼자만 고른다 (:22217) */
export const TOD = ["아침", "오후", "저녁", "밤", "식후", "때 없음"];
export const TOD_NONE = 5;
export const SEV_MIN = 1;
export const SEV_MAX = 10;
export const SEV_ENDS = ["아주 가벼움", "견디기 힘듦"];
/** '추위 · 더위' → 어느 쪽인가요 (핵심 18문항 A01) */
export const COLD_HOT = "6.2.0";
export const A01O = ["추위를 많이 탐", "추위를 조금 탐", "비슷함", "더위를 조금 탐", "더위를 많이 탐", "위는 덥고 아래는 참"];
/** '대변 불편' → 대변 모양은 주로 (핵심 18문항 A02) */
export const BOWEL = "4.2.0";
export const A02O = ["무름", "보통", "단단함"];
