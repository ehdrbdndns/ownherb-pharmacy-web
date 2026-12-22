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
import { REGIONS, regionOf } from "./symptoms";
import { doneOf } from "./body";
import { picksIn } from "./order";
import { cellIds, cellOn, cellsOf } from "./goals";
import { figureInk as ink } from "../../design/tokens";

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

/** 답한 부위 (원문 doneR — 옛 저장은 답이 있는 부위) */
export const doneRegions = (a: CheckAnswers) => doneOf(a).filter((ri) => a.body.regions.includes(ri));

/** 증상이 드는 조각 (원문 piecesOf). 6단계 목각인형도 쓴다 (#138) */
const ROW = Object.fromEntries(SYM_DATA.map((o) => [o.id, o]));
export const partsOfSym = (id: string) => {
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
      // 다른 부위 화면에서도 새로 고른(아직 안 마친) 부위는 켜짐 색 — 원문은 이 화면에서 늘 꺼져 눌러도 그림이 그대로였다 (사용자 결정 2026-12-21)
      if (sel && (mode === "pick" || !dn)) st.on = true;
      if (dn && (pm.n > 0 || sel)) st.done = true;
      if (mode === "more" && dn && pm.n) {
        st.value = pm.m ?? 1;
        st.color = heatOf(st.value);
      }
      return [p.k, st];
    }),
  );
}

/**
 * 몸 그림 확인 '이렇게 보낼게요'의 부위 줄 (#134, 원문 :22196 · decoOk :35774-35787).
 * rows = 증상을 고르고 마친 부위마다 한 줄: 이름(증상이 든 조각 이름들, 없으면 부위 이름) · 부위 이름(이름과 같으면 없음) · 가장 센 값(원문 regMax).
 * empty = 고른 부위 가운데 고른 증상이 없는 부위 ('머리 · 얼굴 · 고른 증상 없음')
 */
export function mapRows(a: CheckAnswers): { rows: { ri: number; name: string; region?: string; value: number | null }[]; empty: number[] } {
  const done = doneRegions(a);
  const any = done.filter((ri) => picksIn(a, ri).length > 0);
  const rows = any.map((ri) => {
    const vals = picksIn(a, ri).map((id) => a.body.picks[id].intensity).filter((v): v is number => v != null);
    const pn = FIG_PARTS.filter((p) => p.ri === ri && partMax(a, p).n > 0).map((p) => p.n);
    const name = pn.length ? pn.join(" · ") : REGIONS[ri].t;
    return { ri, name, ...(pn.length && name !== REGIONS[ri].t ? { region: REGIONS[ri].t } : {}), value: vals.length ? Math.max(...vals) : null };
  });
  return { rows, empty: a.body.regions.filter((ri) => !any.includes(ri)) };
}

const tintOf = (s: number | undefined) => (s == null ? ink.preNone : s >= 7 ? ink.preHigh : s >= 4 ? ink.preMid : ink.preLow);

/** 칸 글로 부위 찾기 (원문 preMap RX :59168 — 몸 그림 증상과 안 이어진 칸) */
const RX: [number, RegExp][] = [
  [0, /피부|트러블|뾰루지|안색|다크서클|얼굴|두통|머리|모발|탈모|눈|입|입술|코/],
  [1, /어깨|목(?!표)/],
  [3, /손톱|손발|팔|손/],
  [4, /생리|아랫배|허리|대변|변이|변비|소변|골반|냉/],
  [5, /다리|발|종아리|붓/],
  [2, /소화|더부룩|트림|신물|가스|식욕|야식|간식|폭식|체중|배|가슴|두근|숨|속/],
  [6, /잠|깸|수면|스트레스|불안|우울|짜증|피곤|피로|기운|기력|활력|개운|집중/],
];

/**
 * 고민 분야로 시작했을 때 '앞에서 답한 불편 n개' (원문 v1.5 preMap :59165-59200).
 * n = 켠 분야 체크 칸 가운데 부위를 찾은 것 모두. rows = 부위마다 가장 센 칸 하나 (칸 글 · 강도), 부위 번호 순 — 그 부위 조각도 이 색으로 칠한다.
 * 부위: 몸 그림 증상과 이어진 칸은 고른 증상의 부위(원문은 칸 글로 증상을 찾음 B81.find), 아니면 칸 글로(RX). 강도: 이어진 증상 가운데 가장 센 것.
 */
export function preList(a: CheckAnswers): { n: number; rows: { ri: number; t: string; value?: number; color: string }[] } {
  if (a.start !== "goal" || !a.goal) return { n: 0, rows: [] };
  const L: { ri: number; t: string; s?: number }[] = [];
  for (const c of cellsOf(a.goal, a.sex)) {
    if (!cellOn(a, c)) continue;
    const ids = cellIds(c).filter((id) => a.body.picks[id]);
    const ri = ids.length ? regionOf(ids[0]) : RX.find(([, re]) => re.test(c.label))?.[0];
    if (ri == null) continue;
    const vals = ids.map((id) => a.body.picks[id].intensity).filter((v): v is number => v != null);
    L.push({ ri, t: c.label.replace(/\s*\(.+\)$/, ""), ...(vals.length ? { s: Math.max(...vals) } : {}) });
  }
  const best = new Map<number, (typeof L)[number]>();
  for (const x of L) if (!best.has(x.ri) || (x.s ?? 0) > (best.get(x.ri)!.s ?? 0)) best.set(x.ri, x);
  const rows = [...best.values()].sort((x, y) => x.ri - y.ri).map((x) => ({ ri: x.ri, t: x.t, ...(x.s != null ? { value: x.s } : {}), color: tintOf(x.s) }));
  return { n: L.length, rows };
}

/** '자주 놓치는 것' — 누르면 그 부위에서 그 말로 찾는다 (생리는 여자만) */
const MISSED: { t: string; ri: number; q: string; sex?: CheckSex }[] = [
  { t: "잠", ri: 6, q: "잠" },
  { t: "대변", ri: 4, q: "대변" },
  { t: "생리", ri: 4, q: "생리", sex: "여" },
  { t: "추위 · 더위", ri: 6, q: "추위" },
  { t: "소변", ri: 4, q: "소변" },
];
export const missedFor = (sex: CheckSex | null) => MISSED.filter((m) => !m.sex || m.sex === sex).map(({ t, ri, q }) => ({ t, ri, q }));
