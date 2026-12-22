import type { CourseDose } from "../../api/types";
import { tangDose } from "./consult";

const dose = (slot: CourseDose["slot"], what = "탕약 1봉"): CourseDose => ({ slot, time: "08:00", what });

it.each([
  ["아침 · 저녁 (원문 글자 그대로)", [dose("아침"), dose("저녁")], "하루 2번", "아침 · 저녁 식후 30분"],
  ["하루 세 번", [dose("아침"), dose("점심"), dose("저녁")], "하루 3번", "아침 · 점심 · 저녁 식후 30분"],
  ["함께 받은 정은 세지 않는다", [dose("아침"), dose("저녁"), dose("자기 전", "정 1포")], "하루 2번", "아침 · 저녁 식후 30분"],
  ["자기 전에는 식후를 붙이지 않는다", [dose("저녁"), dose("자기 전")], "하루 2번", "저녁 식후 30분 · 자기 전"],
])("탕약 복용법: %s", (_, doses, times, when) => {
  expect(tangDose({ doses, timing: "식후 30분" })).toEqual({ times, when });
});
