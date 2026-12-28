// 복용법 규칙 — 때 이름 · 한 줄 요약. 글은 원문 v13.69R과 같다
import type { DoseSlot, Dosing, DoseTiming } from "../../api/stage6";
import { dosingLines, dosingRows, dosingSummary, usableDosing } from "./dosing";

const slots = (...xs: [DoseSlot, DoseTiming][]) => ({ slots: xs.map(([slot, timing]) => ({ slot, timing })) });

it("때마다 한 줄, 받은 순서와 상관없이 아침부터", () => {
  expect(dosingRows(slots(["저녁", "식후 30분"], ["아침", "식전 30분"])).map((r) => [r.label, r.when])).toEqual([["아침", "식전 30분"], ["저녁", "식후 30분"]]);
});

it("'자기 전 30분'은 저녁 약이라도 '자기 전 · 잠들기 30분 전'", () => {
  expect(dosingRows(slots(["저녁", "자기 전 30분"]))[0]).toEqual({ slot: "저녁", timing: "자기 전 30분", label: "자기 전", when: "잠들기 30분 전" });
});

it.each<[string, [DoseSlot, DoseTiming][]]>([
  ["아침 식전 30분 · 저녁 식후 30분", [["아침", "식전 30분"], ["저녁", "식후 30분"]]],
  ["아침 · 점심 · 저녁 식후 30분", [["아침", "식후 30분"], ["점심", "식후 30분"], ["저녁", "식후 30분"]]],
  ["아침 빈속 (기상 직후)", [["아침", "빈속 (기상 직후)"]]],
  ["자기 전 잠들기 30분 전", [["자기 전", "자기 전 30분"]]],
  ["아침 시간 상관없음 · 자기 전 시간 상관없음", [["아침", "시간 상관없음"], ["자기 전", "시간 상관없음"]]],
])("한 줄 요약: %s", (text, xs) => {
  expect(dosingSummary(slots(...xs))).toBe(text);
});

it("횟수 · 한 번 양(괄호 뺌) · 먹는 법. 탕만 냉장 보관", () => {
  const d: Dosing = { ...slots(["아침", "식전 30분"], ["저녁", "식후 30분"]), amount: "1팩 (100ml)", how: "가볍게 데워서" };
  expect(dosingLines(d, "탕")).toEqual({ times: "하루 2번 · 한 번에 1팩", how: "데워서 · 냉장 보관" });
  expect(dosingLines({ ...d, amount: "1포", how: "미지근한 물과 함께" }, "환")).toEqual({ times: "하루 2번 · 한 번에 1포", how: "미지근한 물과 함께" });
});

it("때가 하나도 없는 복용법은 없는 것과 같다", () => {
  expect(usableDosing(null)).toBeNull();
  expect(usableDosing({ slots: [], amount: "1팩", how: "" })).toBeNull();
});
