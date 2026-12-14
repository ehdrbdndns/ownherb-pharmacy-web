// 이어서 받기 노출 기간 규칙 (6단계 복약 중). 화면이 쓰는 순수 함수.
// 약이 끝나기 3일 전부터 다 드신 뒤 14일까지 홈에 '이어서 받기' 카드가 뜬다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:1724 (노출 기간) · :59775-59780 (reState: 남은 날 ≤ 3 · 다 드신 뒤 ≤ 14일)
// 연구 참여자 화면에는 안 보인다는 원문 조건(:1724)은 우리 범위에 연구 참여 개념이 없어 다루지 않는다.

/** 끝나기 이 날수 앞부터 보인다 */
export const CONTINUE_BEFORE = 3;
/** 다 드신 뒤 이 날수까지 보인다 */
export const CONTINUE_AFTER = 14;

export type ContinueWindow =
  /** 아직 드시는 중인데 곧 끝남. left = 남은 날 (0 = 오늘 약이 끝나요) */
  | { kind: "soon"; left: number }
  /** 다 드신 뒤. days = 다 드신 뒤 며칠째 (1부터) */
  | { kind: "after"; days: number };

/** 복용 일수 · 오늘이 몇 일째(수령일 = 1일째)인가 → 보일 때만 상태, 아니면 null */
export function continueWindow(courseDays: number, day: number): ContinueWindow | null {
  if (day < 1) return null;
  const left = courseDays - day;
  if (left >= 0) return left <= CONTINUE_BEFORE ? { kind: "soon", left } : null;
  const after = -left;
  return after <= CONTINUE_AFTER ? { kind: "after", days: after } : null;
}
