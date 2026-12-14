// 한약사에게 묻기 규칙 (순수 함수 · 화면과 가짜 구현이 함께 씀).
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:6166 (분야 · 자주 묻는 문장 QCAT) · :6173 (답 시간 qSla) · :6247 (영업시간 안내).
// 옛 구현: consult-app/src/domain/course.ts (QCAT · qSla).
import type { QuestionCategory } from "../api/types";

export const QUESTION_CATEGORIES: { id: QuestionCategory; label: string; examples: string[] }[] = [
  { id: "how", label: "복용 방법", examples: ["식전 · 식후 언제 먹나요?", "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?", "데워서 먹어야 하나요?"] },
  { id: "side", label: "불편 · 부작용", examples: ["먹고 나서 속이 쓰려요", "잠이 잘 안 와요", "두드러기가 났어요"] },
  { id: "drug", label: "다른 약과 함께", examples: ["감기약과 같이 먹어도 되나요?", "유산균은 시간 간격을 둬야 하나요?", "병원 약이 새로 생겼어요"] },
  { id: "life", label: "생활 · 식사", examples: ["커피 마셔도 되나요?", "이번 주에 술자리가 있어요", "운동은 언제 하는 게 좋을까요?"] },
  { id: "order", label: "재주문 · 배송", examples: ["같은 처방으로 다시 받고 싶어요", "택배로 받을 수 있나요?"] },
  { id: "etc", label: "기타", examples: ["리포트를 다시 받고 싶어요"] },
];

export const categoryLabel = (cat: QuestionCategory) => QUESTION_CATEGORIES.find((c) => c.id === cat)?.label ?? "";

/** 영업시간 (분). 한약사는 이 시간에만 답한다 */
const OPEN = 10 * 60 + 30;
const CLOSE = 20 * 60;

/** 답을 드리는 데 걸리는 시간 (분, 영업시간 기준): 불편 · 부작용 30분 · 그 밖 2시간 */
export const answerMinutes = (cat: QuestionCategory) => (cat === "side" ? 30 : 120);

/** 영업시간 안 지금(date 'YYYY-MM-DD', minute 0~1439)부터 sla분을 센 때 */
export function answerBy(date: string, minute: number, sla: number): { date: string; time: string } {
  let day = date;
  let t = minute;
  if (t < OPEN) t = OPEN;
  let left = sla;
  for (;;) {
    if (t >= CLOSE) {
      day = new Date(Date.parse(day + "T00:00:00Z") + 86400e3).toISOString().slice(0, 10);
      t = OPEN;
    }
    const room = CLOSE - t;
    if (left <= room) {
      t += left;
      break;
    }
    left -= room;
    t = CLOSE;
  }
  return { date: day, time: `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}` };
}
