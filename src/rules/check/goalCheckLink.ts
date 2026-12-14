// 분야 체크 ↔ 몸 그림 이음 (티켓 #111) — 칸을 누를 때마다 부른다. 체크 = 몸 그림과 같은 증상 번호로 저장(양방향, N:56832-56835).
// 분야 체크로 고른 증상에는 fromGoalCheck 표시를 달고 부위(regions)는 켜지 않는다 — '그 밖에 불편한 곳'에서 부위를 따로 고르게 하려고.
import type { CheckAnswers, ExtraId, GoalKey } from "../../api/check";
import { withBody } from "./body";
import type { Cell } from "./cells";
import { EXTRA_QS, cellIds, cellOn } from "./goals";

const keepNotFromGoalCheck = (picks: CheckAnswers["body"]["picks"]) => Object.fromEntries(Object.entries(picks).filter(([, v]) => !v.fromGoalCheck));

/** 분야 고르기. 바뀌면 앞 분야로 고른 칸 · 증상(fromGoalCheck) · 추가 안전 확인 답을 지운다 */
export function setGoal(a: CheckAnswers, goal: GoalKey): CheckAnswers {
  if (a.goal === goal) return a;
  return withBody({ ...a, goal, chk: [], extra: {} }, { ...a.body, picks: keepNotFromGoalCheck(a.body.picks) });
}

const addPicks = (a: CheckAnswers, ids: string[]): CheckAnswers => {
  const picks = { ...a.body.picks };
  for (const id of ids) if (!picks[id]) picks[id] = { fromGoalCheck: true };
  return withBody(a, { ...a.body, picks });
};
const dropPicks = (a: CheckAnswers, ids: string[]): CheckAnswers => {
  const picks = Object.fromEntries(Object.entries(a.body.picks).filter(([id]) => !ids.includes(id)));
  return withBody(a, { ...a.body, picks });
};

/** 칸 누르기. 켜져 있으면 끄고(이어진 증상도 몸 그림에서 뺌), 꺼져 있으면 켠다. '어느 쪽' 칸은 toggleSub로 */
export function toggleCell(a: CheckAnswers, c: Cell): CheckAnswers {
  if (c.ids.length === 0) return { ...a, chk: a.chk.includes(c.key) ? a.chk.filter((k) => k !== c.key) : [...a.chk, c.key] };
  return cellOn(a, c) ? dropPicks(a, cellIds(c)) : addPicks(a, c.ids);
}

/** '어느 쪽이에요?' 하나 누르기 (여러 개) */
export function toggleSub(a: CheckAnswers, id: string): CheckAnswers {
  return a.body.picks[id] ? dropPicks(a, [id]) : addPicks(a, [id]);
}

/** 추가 안전 확인 답하기. 피임약 · 토함은 예일 때 분야 체크 칸도 켠다 */
export function setExtra(a: CheckAnswers, id: ExtraId, value: 0 | 1 | 2): CheckAnswers {
  const key = EXTRA_QS.find((x) => x.id === id)?.key ?? null;
  const chk = key ? (value === 1 ? (a.chk.includes(key) ? a.chk : [...a.chk, key]) : a.chk.filter((k) => k !== key)) : a.chk;
  return { ...a, chk, extra: { ...a.extra, [id]: value } };
}
