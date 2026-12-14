// 몸 그림 답 고치기 (티켓 #109) — 화면이 누를 때마다 부른다. 1순위 고민은 늘 몸 그림 답에 맞춘다(syncPri).
// consult-app/src/domain/checkBody.ts(withSym · symPick · symPut · symDel)를 복사해 새 답 모양으로 고침.
import type { CheckAnswers, CheckSex, SymptomAnswer } from "../../api/check";
import { pickedIds, syncPri } from "./order";
import { SYM_BY_ID, regionOf, symVisible, URGENT } from "./symptoms";

/** 몸 그림 답을 바꾸고 1순위 고민을 맞춘다. 후보가 하나라 저절로 정한 것은 후보가 둘 이상이 되면 풀어 고객이 고르게 한다 */
export const withBody = (a: CheckAnswers, body: CheckAnswers["body"]): CheckAnswers => {
  const next = { ...a, body };
  const wasAuto = pickedIds(a).length <= 1 && pickedIds(next).length >= 2;
  const base = wasAuto ? { ...next, priority: null } : next;
  return { ...base, priority: syncPri(base) };
};

/** '불편한 곳 없어요' — 고른 부위 · 증상을 모두 지우고 없음으로 따로 저장 */
/** (분야 체크 #111로 고른 증상 fromGoalCheck는 남긴다 — '그 밖에 불편한 곳'이 없다는 뜻이라서) */
const keepFromGoalCheck = (picks: CheckAnswers["body"]["picks"]) => Object.fromEntries(Object.entries(picks).filter(([, v]) => v.fromGoalCheck));
export const setNone = (a: CheckAnswers): CheckAnswers => withBody(a, { none: true, regions: [], picks: keepFromGoalCheck(a.body.picks), urgent: [], etc: {} });

/** 부위 켜고 끄기. 끄면 그 부위에서 고른 증상도 지운다. 켜면 '없어요'가 풀린다 */
export function toggleRegion(a: CheckAnswers, ri: number): CheckAnswers {
  const { regions, picks } = a.body;
  if (regions.includes(ri)) {
    const left = Object.fromEntries(Object.entries(picks).filter(([id, v]) => regionOf(id) !== ri || v.fromGoalCheck));
    const urgent = (a.body.urgent ?? []).filter((id) => regionOf(id) !== ri);
    const { [String(ri)]: _etc, ...etc } = a.body.etc ?? {};
    return withBody(a, { ...a.body, none: false, regions: regions.filter((r) => r !== ri), picks: left, urgent, etc });
  }
  return withBody(a, { ...a.body, none: false, regions: [...regions, ri], picks });
}

/** 증상 고르고 빼기 (고르면 그 부위도 켜짐) */
export function togglePick(a: CheckAnswers, id: string): CheckAnswers {
  const { regions, picks } = a.body;
  if (picks[id]) {
    const { [id]: _gone, ...rest } = picks;
    return withBody(a, { ...a.body, picks: rest });
  }
  const ri = regionOf(id);
  return withBody(a, { ...a.body, none: false, regions: regions.includes(ri) ? regions : [...regions, ri], picks: { ...picks, [id]: {} } });
}

/** 고른 증상의 답 고치기 (언제부터 · 며칠 · 강도 · 방향 · 대변 모양) */
export const answerPick = (a: CheckAnswers, id: string, patch: SymptomAnswer): CheckAnswers =>
  withBody(a, { ...a.body, picks: { ...a.body.picks, [id]: { ...a.body.picks[id], ...patch } } });

/** 1순위 고민 고르기 — 값은 그 증상의 강도 */
export const choosePri = (a: CheckAnswers, id: string): CheckAnswers => {
  const next = { ...a, priority: { id, value: a.body.picks[id]?.intensity ?? 0 } };
  return { ...next, priority: syncPri(next) };
};

/** 성별 바꾸기 — 그 성별에게 안 보이는 증상(예: 남자의 생리 관련)은 고른 것에서 뺀다 */
export function setSex(a: CheckAnswers, sex: CheckSex): CheckAnswers {
  const picks = Object.fromEntries(Object.entries(a.body.picks).filter(([id]) => SYM_BY_ID[id] && symVisible(SYM_BY_ID[id], sex)));
  return withBody({ ...a, sex }, { ...a.body, picks });
}

// ── 바로 진료가 먼저인 증상(위험 신호) · 그 밖에 · 직접 쓰기 (#110) ──
/** 고른 위험 신호 증상 id (고른 순) */
export const urgentPicked = (a: CheckAnswers): string[] => (a.body.none ? [] : (a.body.urgent ?? []).filter((id) => URGENT.some((u) => u.id === id)));
/** 한 부위에서 고른 위험 신호 증상 */
export const urgentIn = (a: CheckAnswers, ri: number) => urgentPicked(a).filter((id) => regionOf(id) === ri);

/** 위험 신호 증상 고르고 빼기 (고르면 그 부위도 켜짐 · 자세히 묻지 않음 · 1순위 고민 후보 아님) */
export function toggleUrgent(a: CheckAnswers, id: string): CheckAnswers {
  const cur = a.body.urgent ?? [];
  if (cur.includes(id)) return withBody(a, { ...a.body, urgent: cur.filter((x) => x !== id) });
  const ri = regionOf(id);
  const regions = a.body.regions;
  return withBody(a, { ...a.body, none: false, regions: regions.includes(ri) ? regions : [...regions, ri], urgent: [...cur, id] });
}

/** '그 밖에 · 직접 쓰기' — 부위마다 목록에 없는 불편함을 글로 (200자까지 · 비우면 지움 · 글을 쓰면 그 부위도 켜짐) */
export function setEtc(a: CheckAnswers, ri: number, text: string): CheckAnswers {
  const { [String(ri)]: _old, ...rest } = a.body.etc ?? {};
  const t = text.slice(0, 200);
  const regions = a.body.regions;
  if (!t.trim()) return withBody(a, { ...a.body, etc: rest });
  return withBody(a, { ...a.body, none: false, regions: regions.includes(ri) ? regions : [...regions, ri], etc: { ...rest, [String(ri)]: t } });
}

/** 위험 신호 증상을 골랐을 때 안내 (원문 N:22182) */
export const URGENT_ADVICE = "고르신 증상은 한약보다 병원 진료가 먼저예요. 체크는 이어서 해도 되고, 한약사가 상담 때 꼭 확인해요.";
/** 스스로를 해치고 싶은 생각을 골랐을 때 덧붙이는 안내 */
export const SUICIDE_HOTLINE = "지금 힘드시면 자살예방 상담전화 109(24시간)에 전화해 주세요.";
export const isSelfHarm = (id: string) => /해치고/.test(SYM_BY_ID[id]?.t ?? "");
