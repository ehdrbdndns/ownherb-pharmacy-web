// 몸 그림 규칙 (티켓 #132) — 조각 ↔ 부위, 화면마다 조각 상태(켜짐 · 답함 · 강도 색), 자주 놓치는 것, 분야 체크 답 색.
// 그림 자료는 figureData.ts(원문에서 뽑은 것), 그리기는 app/check/BodyFigure.tsx.
// 근거 (원문 v13.15R):
//   PIECES :22107-22112 — 조각 12 + 몸 전체. 조각 = 부위 안 증상 묶음(g)
//   v12.79 :28069-28105 — 부위 고르기는 7개, 조각을 눌러도 그 부위를 고른다(조각별 고르기 b.pcs는 늘 비움 → '먼저 보기' 없음)
//   bodyState :22172-22173 — 고르기 화면: 고른 부위의 조각 켜짐 · 다른 부위 화면: 답한 부위의 조각에 그 조각 증상 중 가장 센 강도 색
//   pieceMax :22118 · piecesOf :22114 — 증상이 드는 조각 = 그 부위 조각 가운데 묶음 이름(g)에 증상의 묶음이 있는 것
//   HEAT :22131 · aria-label :22144 '머리 頭' · '자주 놓치는 것' :22177 · 분야로 시작했을 때 앞서 답한 곳 색 v1.5 preMap :59165-59200
import type { CheckAnswers, CheckSex } from "../../api/check";
import { FIG_HEAT, FIG_PIECES } from "./figureData";
import type { FigurePiece } from "./original/extractFigure";
import { SYM_DATA } from "./symptomData";
import { SYM_BY_ID, regionOf } from "./symptoms";

/** 몸 그림에 그려진 조각 12개 (몸 전체 = 마음은 그림에 없다) */
export const FIG_PARTS: FigurePiece[] = FIG_PIECES.filter((p) => p.g);
const BY_KEY = Object.fromEntries(FIG_PIECES.map((p) => [p.k, p]));

/** 조각 이름 — 원문 aria-label '머리 頭' */
export const partLabel = (p: FigurePiece) => `${p.n} ${p.hz}`;
/** 조각을 누르면 고르는 부위 */
export const regionOfPart = (k: string): number => BY_KEY[k].ri;

/** 한 조각의 그림 상태. on = 켜짐(고른 부위) · done = 답한 부위 · color = 강도 색(heat) · value = 그 색의 강도 · tint = 분야 체크 답 색(preMap) */
export interface PartState {
  on?: boolean;
  done?: boolean;
  color?: string;
  value?: number;
  tint?: string;
  /** 눌림(aria-pressed) = 그 부위를 골랐음. 다른 부위 화면은 켜짐 색 없이도 눌림을 알린다 (원문은 on과 같아 다른 부위 화면에서 늘 false — 접근성 고침) */
  pressed?: boolean;
}

/** 강도 1~10 → 색 (1 파랑 → 10 빨강, 원문 heat :22132) */
export const heatOf = (v: number) => FIG_HEAT[Math.max(1, Math.min(10, Math.round(v))) - 1];

/** 답한 부위 (원문 doneR) */
export const doneRegions = (a: CheckAnswers) => (a.body.done ?? []).filter((ri) => a.body.regions.includes(ri));

/** 증상이 드는 조각 (원문 piecesOf) */
const ROW = Object.fromEntries(SYM_DATA.map((o) => [o.id, o]));
const partsOfSym = (id: string) => {
  const s = ROW[id];
  if (!s || s.groupName == null) return [];
  return FIG_PARTS.filter((p) => p.ri === s.region && p.g!.includes(s.groupName!));
};

/** 조각 안 고른 증상 수 · 가장 센 강도 (원문 pieceMax — 강도를 안 매겼으면 null) */
function partMax(a: CheckAnswers, p: FigurePiece) {
  let m: number | null = null;
  let n = 0;
  for (const [id, v] of Object.entries(a.body.picks)) {
    if (!partsOfSym(id).some((q) => q.k === p.k)) continue;
    n++;
    if (v.intensity != null) m = Math.max(m ?? 0, v.intensity);
  }
  return { m, n };
}

/** 화면마다 조각 상태. pick = 부위 고르기(어디가 불편하세요?) · more = 다른 부위는 어떠세요? */
export function figureParts(a: CheckAnswers, mode: "pick" | "more"): Record<string, PartState> {
  const done = doneRegions(a);
  return Object.fromEntries(
    FIG_PARTS.map((p) => {
      const sel = a.body.regions.includes(p.ri);
      const dn = done.includes(p.ri);
      const pm = partMax(a, p);
      const st: PartState = {};
      if (sel) st.pressed = true;
      if (mode === "pick" && sel) st.on = true;
      if (dn && (pm.n > 0 || sel)) st.done = true;
      if (mode === "more" && dn && pm.n) {
        st.value = pm.m ?? 1;
        st.color = heatOf(st.value);
      }
      return [p.k, st];
    }),
  );
}

/** 분야 체크 답 색 (원문 preMap C: 강도 없음 · 7 이상 · 4 이상 · 그 밑) */
export const PRE_TINT = { none: "#E0A458", high: "#E5533D", mid: "#F08C3A", low: "#E8C35A" } as const;
const tintOf = (s: number | undefined) => (s == null ? PRE_TINT.none : s >= 7 ? PRE_TINT.high : s >= 4 ? PRE_TINT.mid : PRE_TINT.low);

/**
 * 고민 분야로 시작했을 때 몸 그림에 미리 칠하는 '앞에서 답한 불편' — 부위마다 가장 센 것 하나 (부위 번호 순).
 * 원문은 분야 체크 칸(k.chk)에서 읽고, 이 앱은 분야 체크로 고른 증상(fromGoalCheck)에서 읽는다.
 */
export function preTint(a: CheckAnswers): { ri: number; id: string; value?: number; color: string }[] {
  if (a.start !== "goal") return [];
  const best = new Map<number, { id: string; value?: number }>();
  for (const [id, v] of Object.entries(a.body.picks)) {
    if (!v.fromGoalCheck || !SYM_BY_ID[id]) continue;
    const ri = regionOf(id);
    const cur = best.get(ri);
    if (!cur || (v.intensity ?? 0) > (cur.value ?? 0)) best.set(ri, { id, value: v.intensity });
  }
  return [...best.entries()].sort(([x], [y]) => x - y).map(([ri, x]) => ({ ri, id: x.id, ...(x.value != null ? { value: x.value } : {}), color: tintOf(x.value) }));
}
/** 분야 체크로 고른 증상 수 (원문 '앞에서 답한 불편 n개') */
export const preCount = (a: CheckAnswers) => (a.start === "goal" ? Object.entries(a.body.picks).filter(([id, v]) => v.fromGoalCheck && SYM_BY_ID[id]).length : 0);

/** '자주 놓치는 것' — 누르면 그 부위에서 그 말로 찾는다 (생리는 여자만) */
const MISSED: { t: string; ri: number; q: string; sex?: CheckSex }[] = [
  { t: "잠", ri: 6, q: "잠" },
  { t: "대변", ri: 4, q: "대변" },
  { t: "생리", ri: 4, q: "생리", sex: "여" },
  { t: "추위 · 더위", ri: 6, q: "추위" },
  { t: "소변", ri: 4, q: "소변" },
];
export const missedFor = (sex: CheckSex | null) => MISSED.filter((m) => !m.sex || m.sex === sex).map(({ t, ri, q }) => ({ t, ri, q }));
