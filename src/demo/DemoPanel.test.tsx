import { screen } from "@testing-library/react";
import { renderApp } from "../test/renderApp";

const MON_0900_KST = new Date("2026-12-14T00:00:00Z");

describe("시연 판", () => {
  it("접혀 있다가 펼치면 '처음으로' · '날짜 넘기기'가 보인다", async () => {
    const { user } = renderApp({ now: MON_0900_KST });
    const toggle = screen.getByRole("button", { name: "시연 판" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "날짜 넘기기" })).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "날짜 넘기기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "처음으로" })).toBeInTheDocument();
  });

  it("'날짜 넘기기'는 시계를 고른 날수만큼 옮겨 홈 날짜가 바뀐다", async () => {
    const { user } = renderApp({ now: MON_0900_KST });
    await user.click(screen.getByRole("button", { name: "시연 판" }));

    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 15일");

    const days = screen.getByRole("spinbutton", { name: "넘길 날수" });
    await user.clear(days);
    await user.type(days, "7");
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 22일");
  });

  it("'처음으로'는 저장된 데이터를 지우고 시계도 처음으로 돌린다", async () => {
    const { user, store, api } = renderApp({ now: MON_0900_KST });
    store.set("notices", [{ id: "n1", title: "예약이 확정됐어요", createdAt: MON_0900_KST.toISOString() }]);
    await user.click(screen.getByRole("button", { name: "시연 판" }));
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));

    await user.click(screen.getByRole("button", { name: "처음으로" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 14일");
    expect(await api.notices.list()).toEqual([]);
  });
});
