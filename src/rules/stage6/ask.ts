// 6단계 질문 규칙 (티켓 #140) — 원문 v13.37R: 종류와 예문 QCAT :6336 · 답변 시간 qSla :6343 · 접수 화면 시각 :47623-47633. 순수 함수.
import type { QuestionCategory } from "../../api/types";
import { kstTime } from "../date";

/** 질문 종류 — 화면 순서 · 문구 · 자주 묻는 문장 */
export const ASK_CATEGORIES: { id: QuestionCategory; label: string; examples: string[] }[] = [
  { id: "how", label: "복용 방법", examples: ["식전·식후 언제 먹나요?", "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?", "데워서 먹어야 하나요?"] },
  { id: "side", label: "불편·부작용", examples: ["먹고 나서 속이 쓰려요", "잠이 잘 안 와요", "두드러기가 났어요"] },
  { id: "drug", label: "다른 약과 함께", examples: ["감기약과 같이 먹어도 되나요?", "유산균은 시간 간격을 둬야 하나요?", "병원 약이 새로 생겼어요"] },
  { id: "life", label: "생활·식사", examples: ["커피 마셔도 되나요?", "이번 주에 술자리가 있어요", "운동은 언제 하는 게 좋을까요?"] },
  { id: "order", label: "재주문·배송", examples: ["같은 처방으로 다시 받고 싶어요", "택배로 받을 수 있나요?"] },
  { id: "etc", label: "기타", examples: ["리포트를 다시 받고 싶어요"] },
];

/** 질문 글의 길이 한도 — 화면은 여기까지만 쳐지고, 서버는 넘치면 받지 않는다 */
export const ASK_MAX = 500;

/** 접수 화면의 시각들. 원문 그대로 보낸 때 + 30분(불편·부작용) 또는 2시간 — 영업시간은 따지지 않는다 */
export function askReceipt(askedAt: string, cat: QuestionCategory): { asked: string; answerBy: string; within: string } {
  const side = cat === "side";
  return { asked: kstTime(askedAt), answerBy: kstTime(new Date(Date.parse(askedAt) + (side ? 30 : 120) * 60e3)), within: side ? "30분 안" : "2시간 안" };
}
