// 이 휴대폰에서 답을 본 질문 — 상담 탭의 '새 답변' 표시에만 쓴다 (사용자 결정(2026-12-23)). 글자 크게(me/textSizePref.ts)처럼 화면의 기억이라 API 묶음 · 서버를 거치지 않는다.
import type { Question } from "../../../api/types";

/** 고객 웹 저장소와 같은 앞 이름이라 '처음으로'에 함께 지워진다 */
export const SEEN_ANSWERS_KEY = "pharmacy-web:course.seenAnswers";

function load(storage: Storage): string[] {
  try {
    return JSON.parse(storage.getItem(SEEN_ANSWERS_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function hasNewAnswer(questions: Question[], storage: Storage = localStorage): boolean {
  const seen = load(storage);
  return questions.some((q) => q.answer && !seen.includes(q.id));
}

/** 화면에 보인 답을 본 것으로 적는다 */
export function markAnswersSeen(questions: Question[], storage: Storage = localStorage): void {
  if (!hasNewAnswer(questions, storage)) return;
  const answered = questions.filter((q) => q.answer).map((q) => q.id);
  try {
    storage.setItem(SEEN_ANSWERS_KEY, JSON.stringify([...new Set([...load(storage), ...answered])]));
  } catch {
    /* 저장소를 못 쓰면 표시가 남을 뿐이다 */
  }
}
