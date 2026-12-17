// 몸 그림 화면 사이에 이어지는 값 (#131) — 찾는 글 · '많이 고른' 더하기. 화면 상태라 저장하지 않는다(원문도 기기 메모리).
// 원문 고객 동작 ACT (:22205-22226):
//   찾는 글 b.q 하나 — 이전(b81Back · b81AnsPrev)은 그대로 · 부위를 끝내고 넘어갈 때(nextReg · b81Go) 비움 · 확인에서 고치러 들어갈 때(b81Edit) 비움
//   확인했어요(b81Done)에서 고른 증상마다 '많이 고른' 값에 1을 한 번만 더함(popAdd · b.counted)
// 몸 그림 확인 '이렇게 보낼게요'(#134)는 앞으로 갈 때 건너뛰어 '확인했어요'를 늘 거치지 않으므로, 가장 가까운 때 — 몸 그림 화면들을 끝내고 처음 앞으로 나갈 때 — 더한다 (판단).
// '자주 놓치는 것'(b81Miss)은 '다른 부위는 어떠세요?'(#132)에 있다 — 그 말로 찾는 글을 채우고 부위 화면으로 간다 (CheckPage).
import type { Screen } from "./order";
import type { PopAdds } from "./symptoms";

interface BodySession {
  q: string;
  popAdds: PopAdds;
  counted: boolean;
}

export const newBodySession = (): BodySession => ({ q: "", popAdds: {}, counted: false });

/** 화면을 옮길 때. next = 다음 · prev = 이전 · edit = 확인 화면에서 고치러 들어감. picks = 지금 고른 증상 */
export function moveBodySession(s: BodySession, from: Screen, to: Screen | undefined, how: "next" | "prev" | "edit", picks: string[]): BodySession {
  if (how === "prev") return s;
  const sameRegion = how === "next" && from.region != null && from.region === to?.region;
  let next = sameRegion || !s.q ? s : { ...s, q: "" };
  // 몸 그림을 끝내고 처음 앞으로 나갈 때 = 부위 · 자세히 · '다른 부위는 어떠세요?'(#132) · 몸 그림 확인(#134) 밖으로 나갈 때
  const inBody = (x: Screen | undefined) => !!x && (x.region != null || x.step === "more" || x.step === "map");
  if (how === "next" && inBody(from) && !inBody(to) && !s.counted) {
    const popAdds: Record<string, number> = { ...next.popAdds };
    for (const id of picks) popAdds[id] = (popAdds[id] ?? 0) + 1;
    next = { ...next, popAdds, counted: true };
  }
  return next;
}
