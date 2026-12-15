import { screen } from "@testing-library/react";
import { createMemoryMock } from "../mock";
import { renderApp } from "../test/renderApp";

const MON_0900_KST = new Date("2026-12-14T00:00:00Z");

/** 홈에 오늘 날짜가 보이는 단계(수령 완료 뒤 복약 중 홈)에서 시작 */
function inCourse() {
  const mock = createMemoryMock({ now: MON_0900_KST });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
  return mock;
}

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
    const { user } = renderApp({ mock: inCourse() });
    await screen.findByTestId("today");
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
    const { user, store, api, clock } = renderApp({ mock: inCourse() });
    store.set("notices", [{ id: "n1", title: "예약이 확정됐어요", createdAt: MON_0900_KST.toISOString() }]);
    await screen.findByTestId("today");
    await user.click(screen.getByRole("button", { name: "시연 판" }));
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 15일");

    await user.click(screen.getByRole("button", { name: "처음으로" }));
    // 복약 문서도 지워져 앱 시작(탭 없음)으로 돌아가고, 시계는 처음 날
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(clock.now().toISOString()).toBe(MON_0900_KST.toISOString());
    expect(await api.notices.list()).toEqual([]);
  });
});
