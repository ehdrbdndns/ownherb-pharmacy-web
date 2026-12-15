import { formatMonth, monthCells, monthOf, monthsOf } from "./calendar";

describe("월 달력 계산", () => {
  it("달 · 달 이름", () => {
    expect(monthOf("2026-12-14")).toBe("2026-12");
    expect(formatMonth("2026-12")).toBe("2026년 12월");
    expect(formatMonth("2027-01")).toBe("2027년 1월");
  });

  it("2026-12: 1일이 화요일 → 앞 빈 칸 둘 · 31일 · 7의 배수로 채움 (일요일부터 7열)", () => {
    const cells = monthCells("2026-12");
    expect(cells.slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells.at(-1)).toBeNull();
    expect(cells.length % 7).toBe(0);
    expect(cells[0 * 7 + 6]).toBe("2026-12-05"); // 첫 줄 토요일
  });

  it("2027-02: 28일, 1일이 월요일", () => {
    const cells = monthCells("2027-02");
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBe("2027-02-01");
    expect(cells.filter(Boolean)).toHaveLength(28);
    expect(cells.length).toBe(35);
  });

  it("날짜 목록이 걸친 달들(오름차순 · 중복 없음)", () => {
    expect(monthsOf(["2026-12-30", "2026-12-31", "2027-01-01"])).toEqual(["2026-12", "2027-01"]);
  });
});
