// 날짜 고르기 달력 (/book) — 월 달력 · 이전 · 다음 달 · 누를 수 있는 날 · 방향키 (메모리 가짜 구현 위에서 화면을 눌러 확인한다).
import { screen, within } from "@testing-library/react";
import { SLOT_TIMES } from "../../mock/booking";
import { linkedMock } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST → 예약 날짜 범위 12-14 ~ 12-20 (오늘부터 7일)
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");
// 2026-12-29 (화) 14:00 KST → 12-29 ~ 2027-01-04 (달이 넘어간다)
const TUE_1400_KST = new Date("2026-12-29T05:00:00Z");

const dates = () => within(screen.getByRole("group", { name: "날짜" }));
const day = (name: RegExp | string) => dates().getByRole("button", { name });

async function book(now = MON_1400_KST, others: { date: string; time: string }[] = []) {
  const mock = linkedMock({ now });
  mock.store.set("booking.others", others);
  const app = renderApp({ path: "/book", now, mock });
  await screen.findByRole("group", { name: "날짜" });
  return app;
}

describe("월 달력", () => {
  it("위에 'YYYY년 M월', 일~토 7열 칸, 오늘 표시 · 고른 날 ✓ — 처음에는 아무 날도 골라져 있지 않다", async () => {
    const { user } = await book();
    expect(dates().getByText("2026년 12월")).toBeInTheDocument();
    const week = screen.getByRole("group", { name: "날짜" }).querySelector(".book-cal-week")!;
    expect([...week.children].map((c) => c.textContent)).toEqual(["일", "월", "화", "수", "목", "금", "토"]);

    const today = day("오늘 12월 14일 (월)");
    expect(today).toHaveAttribute("aria-pressed", "false");
    expect(today).not.toHaveTextContent("✓");
    expect(screen.queryByRole("group", { name: "시간" })).not.toBeInTheDocument();
    expect(screen.getByText("날짜를 골라 주세요")).toBeInTheDocument();
    await user.click(today);
    expect(today).toHaveAttribute("aria-pressed", "true");
    expect(today).toHaveTextContent("✓");
    expect(day(/12월 15일/)).toHaveAttribute("aria-pressed", "false");
    expect(day(/12월 15일/)).not.toHaveTextContent("✓");
    // 12-01(화)이 첫 줄 셋째 칸: 앞 빈 칸 둘 → 7열로 이어 붙는다
    expect(dates().getAllByRole("button").filter((b) => b.hasAttribute("data-date")).length).toBe(31);
  });

  it("누를 수 있는 날은 예약 날짜 범위(오늘부터 7일)뿐 — 지난 날 · 범위 밖은 disabled + aria-label '예약 불가'", async () => {
    await book();
    for (const d of [14, 15, 16, 17, 18, 19, 20]) expect(dates().getAllByRole("button", { name: new RegExp(`12월 ${d}일`) })[0]).toBeEnabled();
    for (const [d, w] of [[13, "일"], [21, "월"], [31, "목"]] as const) {
      const b = day(`12월 ${d}일 (${w}) 예약 불가`);
      expect(b).toBeDisabled();
    }
    expect(dates().getAllByRole("button", { name: /예약 불가/ })).toHaveLength(31 - 7);
  });

  it("빈 시간이 하나도 없는 날(쉬는 날)도 누를 수 없다", async () => {
    await book(MON_1400_KST, SLOT_TIMES.map((time) => ({ date: "2026-12-16", time })));
    expect(day("12월 16일 (수) 예약 불가")).toBeDisabled();
    expect(day(/12월 17일/)).toBeEnabled();
  });

  it("날짜를 고르면 그날 시간 칸이 아래에 나오고 시간은 지금 규칙(지남 · 마감)대로다", async () => {
    const { user } = await book(MON_1400_KST, [{ date: "2026-12-15", time: "11:00" }]);
    const times = () => within(screen.getByRole("group", { name: "시간" }));
    await user.click(day(/12월 14일/));
    expect(times().getByRole("button", { name: /14:00/ })).toBeDisabled(); // 오늘: 지남
    await user.click(day(/12월 15일/));
    expect(day(/12월 15일/)).toHaveAttribute("aria-pressed", "true");
    expect(day(/12월 14일/)).toHaveAttribute("aria-pressed", "false");
    expect(times().getByRole("button", { name: /11:00/ })).toBeDisabled(); // 내일: 마감
    expect(times().getByRole("button", { name: /11:00/ })).toHaveAccessibleName(/마감/);
    await user.click(times().getByRole("button", { name: "10:30" }));
    expect(screen.getByText("12월 15일 (화) 10:30")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음" })).toBeEnabled();
  });

  it("날짜를 바꾸면 골랐던 시간은 비워진다", async () => {
    const { user } = await book();
    await user.click(day(/12월 15일/));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "10:30" }));
    await user.click(day(/12월 16일/));
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
    expect(screen.getByText("시간을 골라 주세요")).toBeInTheDocument();
  });

  it("한 달 안이면 이전 · 다음 달 단추는 둘 다 꺼져 있다", async () => {
    await book();
    expect(screen.getByRole("button", { name: "이전 달" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "다음 달" })).toBeDisabled();
  });

  it("예약 가능한 날이 다음 달로 넘어가면 그때만 다음 달로 갈 수 있고, 다시 이전 달로 돌아온다", async () => {
    const { user } = await book(TUE_1400_KST);
    expect(dates().getByText("2026년 12월")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전 달" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "다음 달" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "다음 달" }));
    expect(dates().getByText("2027년 1월")).toBeInTheDocument();
    expect(day(/1월 1일/)).toBeEnabled();
    expect(day(/1월 4일/)).toBeEnabled();
    expect(day("1월 5일 (화) 예약 불가")).toBeDisabled();
    expect(screen.getByRole("button", { name: "다음 달" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "이전 달" })).toBeEnabled();

    await user.click(day(/1월 2일/));
    expect(day(/1월 2일/)).toHaveAttribute("aria-pressed", "true");
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "10:30" }));
    expect(screen.getByText("1월 2일 (토) 10:30")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "이전 달" }));
    expect(dates().getByText("2026년 12월")).toBeInTheDocument();
  });

  it("키보드: Tab으로 닿고 Enter로 고르며, 방향키로 누를 수 있는 이웃 날로 옮긴다 (예약 불가 날은 건너뜀)", async () => {
    const { user } = await book();
    day(/12월 14일/).focus();
    await user.keyboard("{ArrowRight}");
    expect(day(/12월 15일/)).toHaveFocus();
    await user.keyboard("{ArrowDown}"); // 12-22는 범위 밖 → 옮기지 않음
    expect(day(/12월 15일/)).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(day(/12월 17일/)).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(day(/12월 16일/)).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(day(/12월 16일/)).toHaveAttribute("aria-pressed", "true");
    // 예약 불가 날은 Tab 순서에 없다
    expect(dates().getAllByRole("button").filter((b) => !b.hasAttribute("disabled") && b.hasAttribute("data-date"))).toHaveLength(7);
  });
});
