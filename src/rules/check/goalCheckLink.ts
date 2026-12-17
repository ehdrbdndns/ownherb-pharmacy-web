// 분야 체크 ↔ 몸 그림 이음 (티켓 #111) — 칸을 누를 때마다 부른다. 체크 = 몸 그림과 같은 증상 번호로 저장(양방향, N:56832-56835).
// 분야 체크로 고른 증상에는 fromGoalCheck 표시를 달고 부위(regions)는 켜지 않는다 — '그 밖에 불편한 곳'에서 부위를 따로 고르게 하려고.
import type { CheckAnswers, ExtraId, GoalKey } from "../../api/check";
import { withBody } from "./body";
import type { Cell } from "./cells";
import { EXTRA_QS, cellIds, cellOn, goalIds } from "./goals";
import { SYM_BY_ID, regionOf } from "./symptoms";

/**
 * 분야 고르기 (#134 버그 고침, 원문 ikGoal :3148 — 분야 체크 답 k.chk[분야]와 몸 그림 증상 bm81을 지우지 않는다).
 * - 체크만 하는 칸(chk) · 추가 안전 확인 답(extra)은 그대로 둔다. 이름표가 분야마다 달라 돌아오면 그대로 켜져 있고, 읽을 때는 goalChk · extraList로 지금 분야 것만
 * - 앞 분야 체크로 고른 증상 가운데 새 분야 칸에 없는 것은 몸 그림 증상으로 옮긴다 (부위를 켜고 답한 부위로) — 새 분야 체크 밑에서 끌 수 없는 채로 남지 않게.
 *   '불편한 곳 없어요'였어도 이제 몸 그림 증상이 있으니 없음을 푼다
 */
export function setGoal(a: CheckAnswers, goal: GoalKey): CheckAnswers {
  if (a.goal === goal) return a;
  const keep = goalIds(goal);
  const moved = Object.keys(a.body.picks).filter((id) => a.body.picks[id].fromGoalCheck && !keep.has(id) && SYM_BY_ID[id]);
  if (!moved.length) return { ...a, goal };
  const picks = { ...a.body.picks };
  for (const id of moved) {
    const { fromGoalCheck: _f, ...rest } = picks[id];
    picks[id] = rest;
  }
  const add = (list: number[] | undefined) => [...(list ?? []), ...moved.map(regionOf).filter((ri, i, all) => !list?.includes(ri) && all.indexOf(ri) === i)];
  return withBody({ ...a, goal }, { ...a.body, none: false, picks, regions: add(a.body.regions), done: add(a.body.done) });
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
