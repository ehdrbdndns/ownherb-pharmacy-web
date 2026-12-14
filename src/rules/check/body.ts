// 몸 그림 답 고치기 (티켓 #109) — 화면이 누를 때마다 부른다. 1순위 고민은 늘 몸 그림 답에 맞춘다(syncPri).
// consult-app/src/domain/checkBody.ts(withSym · symPick · symPut · symDel)를 복사해 새 답 모양으로 고침.
import type { CheckAnswers, CheckSex, SymptomAnswer } from "../../api/check";
import { pickedIds, syncPri } from "./order";
import { SYM_BY_ID, regionOf, symVisible } from "./symptoms";

/** 몸 그림 답을 바꾸고 1순위 고민을 맞춘다. 후보가 하나라 저절로 정한 것은 후보가 둘 이상이 되면 풀어 고객이 고르게 한다 */
export const withBody = (a: CheckAnswers, body: CheckAnswers["body"]): CheckAnswers => {
  const next = { ...a, body };
  const wasAuto = pickedIds(a).length <= 1 && pickedIds(next).length >= 2;
  const base = wasAuto ? { ...next, pri: null } : next;
  return { ...base, pri: syncPri(base) };
};

/** '불편한 곳 없어요' — 고른 부위 · 증상을 모두 지우고 없음으로 따로 저장 */
/** (분야 체크 #111로 고른 증상 c6는 남긴다 — '그 밖에 불편한 곳'이 없다는 뜻이라서) */
const keepC6 = (picks: CheckAnswers["body"]["picks"]) => Object.fromEntries(Object.entries(picks).filter(([, v]) => v.c6));
export const setNone = (a: CheckAnswers): CheckAnswers => withBody(a, { none: true, regions: [], picks: keepC6(a.body.picks) });

/** 부위 켜고 끄기. 끄면 그 부위에서 고른 증상도 지운다. 켜면 '없어요'가 풀린다 */
export function toggleRegion(a: CheckAnswers, ri: number): CheckAnswers {
  const { regions, picks } = a.body;
  if (regions.includes(ri)) {
    const left = Object.fromEntries(Object.entries(picks).filter(([id, v]) => regionOf(id) !== ri || v.c6));
    return withBody(a, { none: false, regions: regions.filter((r) => r !== ri), picks: left });
  }
  return withBody(a, { none: false, regions: [...regions, ri], picks });
}

/** 증상 고르고 빼기 (고르면 그 부위도 켜짐) */
export function togglePick(a: CheckAnswers, id: string): CheckAnswers {
  const { regions, picks } = a.body;
  if (picks[id]) {
    const { [id]: _gone, ...rest } = picks;
    return withBody(a, { ...a.body, picks: rest });
  }
  const ri = regionOf(id);
  return withBody(a, { none: false, regions: regions.includes(ri) ? regions : [...regions, ri], picks: { ...picks, [id]: {} } });
}

/** 고른 증상의 답 고치기 (언제부터 · 며칠 · 강도 · 방향 · 대변 모양) */
export const answerPick = (a: CheckAnswers, id: string, patch: SymptomAnswer): CheckAnswers =>
  withBody(a, { ...a.body, picks: { ...a.body.picks, [id]: { ...a.body.picks[id], ...patch } } });

/** 1순위 고민 고르기 — 값은 그 증상의 강도 */
export const choosePri = (a: CheckAnswers, id: string): CheckAnswers => {
  const next = { ...a, pri: { id, value: a.body.picks[id]?.sev ?? 0 } };
  return { ...next, pri: syncPri(next) };
};

/** 성별 바꾸기 — 그 성별에게 안 보이는 증상(예: 남자의 생리 관련)은 고른 것에서 뺀다 */
export function setSex(a: CheckAnswers, sex: CheckSex): CheckAnswers {
  const picks = Object.fromEntries(Object.entries(a.body.picks).filter(([id]) => SYM_BY_ID[id] && symVisible(SYM_BY_ID[id], sex)));
  return withBody({ ...a, sex }, { ...a.body, picks });
}
