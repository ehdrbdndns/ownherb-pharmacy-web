// 6단계 상담 탭 규칙 (티켓 #146). 순수 함수.
import type { Course } from "../../api/types";

/**
 * 복용법 칸의 '하루 2번' · '아침 · 저녁 식후 30분' — 사용자 결정(2026-12-22) 결정 16: 원문은 붙박이 글이라 하루 세 번 먹는 약에도 '하루 2번'이었다.
 * 이 칸은 탕약 이야기(1팩 100ml · 냉장 보관)라 복약 문서의 시간표에서 탕약만 센다. '자기 전'에는 식후를 붙이지 않는다
 */
export function tangDose({ doses, timing }: Pick<Course, "doses" | "timing">): { times: string; when: string } {
  const slots = doses.filter((d) => d.what.startsWith("탕약")).map((d) => d.slot);
  const meals = slots.filter((s) => s !== "자기 전");
  return { times: `하루 ${slots.length}번`, when: [...(meals.length ? [`${meals.join(" · ")} ${timing}`] : []), ...slots.filter((s) => s === "자기 전")].join(" · ") };
}
