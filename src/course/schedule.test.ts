// 점검 일정 규칙 (티켓 #113) — 복용 일수별 표. 기대값은 원문 표(N:1842)와 티켓의 규칙에서 옮긴 글자 그대로.
import { checkDate, checkSchedule, dayNumber, nextCheck } from "./schedule";

const days = (n: number) => checkSchedule(n).map((c) => c.day);

describe("점검 일정: 수령일 = 1일째, 3 · 7 · 15 · 30일째 가운데 기간 안의 날 + 다 드신 뒤(마지막 날 + 7)", () => {
  it.each([
    [2, [9]],
    [3, [3, 10]],
    [7, [3, 7, 14]],
    [14, [3, 7, 21]],
    [15, [3, 7, 15, 22]],
    [30, [3, 7, 15, 30, 37]],
  ])("%i일치 → %j", (n, expected) => {
    expect(days(n)).toEqual(expected);
  });

  it("45일치는 45일째가 없다 (46일치부터)", () => {
    expect(days(45)).toEqual([3, 7, 15, 30, 52]);
  });

  it("46일치 이상이면 45일째가 더해진다", () => {
    expect(days(46)).toEqual([3, 7, 15, 30, 45, 53]);
  });

  it("60일치 → 3 · 7 · 15 · 30 · 45 · 67", () => {
    expect(days(60)).toEqual([3, 7, 15, 30, 45, 67]);
  });

  it("다 드신 뒤 점검은 복용 기간이 아무리 짧아도 항상 있다", () => {
    expect(days(1)).toEqual([8]);
  });

  it("단계 이름: 3일째 첫 반응 · 가운데 중간 점검 · 끝날 즈음 다 드실 즈음 · 마지막 다 드신 뒤", () => {
    expect(checkSchedule(14).map((c) => c.stage)).toEqual(["첫 반응", "중간 점검", "다 드신 뒤"]);
    expect(checkSchedule(7).map((c) => c.stage)).toEqual(["첫 반응", "다 드실 즈음", "다 드신 뒤"]);
    expect(checkSchedule(30).map((c) => c.stage)).toEqual(["첫 반응", "중간 점검", "중간 점검", "다 드실 즈음", "다 드신 뒤"]);
    expect(checkSchedule(2).map((c) => c.stage)).toEqual(["다 드신 뒤"]);
  });
});

describe("날짜 계산: N일째 = 수령일 + (N − 1)일", () => {
  it("수령일은 1일째, 14일째는 13일 뒤", () => {
    expect(dayNumber("2026-12-07", "2026-12-07")).toBe(1);
    expect(dayNumber("2026-12-07", "2026-12-20")).toBe(14);
    expect(checkDate("2026-12-07", 1)).toBe("2026-12-07");
    expect(checkDate("2026-12-07", 15)).toBe("2026-12-21");
    expect(checkDate("2026-12-28", 7)).toBe("2027-01-03"); // 해를 넘김
  });
});

describe("다음 점검", () => {
  const plan = checkSchedule(14); // 3 · 7 · 21
  it("오늘이 점검 날이면 0일 남음", () => {
    expect(nextCheck(plan, 7)).toMatchObject({ day: 7, left: 0 });
  });
  it("아직 안 지났으면 가장 가까운 점검까지 남은 날", () => {
    expect(nextCheck(plan, 8)).toMatchObject({ day: 21, left: 13 });
    expect(nextCheck(plan, 1)).toMatchObject({ day: 3, left: 2 });
  });
  it("마지막 점검이 지나면 없다", () => {
    expect(nextCheck(plan, 22)).toBeNull();
  });
  it("오늘 점검에 이미 답했으면 그다음 점검 (#114)", () => {
    expect(nextCheck(plan, 7, [3, 7])).toMatchObject({ day: 21, left: 14 });
  });
});
