import { screen, within } from "@testing-library/react";
import { createMemoryMock } from "../mock";
import { renderApp } from "../test/renderApp";

// 2026-12-14 09:00 KST (월)
const MON_0900_KST = new Date("2026-12-14T00:00:00Z");

/** 수령 완료(6단계)까지 간 가짜 구현 — 탭 틀은 이때부터 (이슈 #120) */
function inCourse() {
  const mock = createMemoryMock({ now: MON_0900_KST });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
  return mock;
}

describe("고객 웹 뼈대", () => {
  it("처음 연 사람은 탭 없이 앱 시작 화면을 본다", async () => {
    renderApp({ now: MON_0900_KST });
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약부터 복용 경과까지 한곳에서" })).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-frame")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "주 메뉴" })).not.toBeInTheDocument();
  });

  it("수령 완료 뒤에는 홈이 뜨고 시계의 오늘 날짜를 보여 준다", async () => {
    renderApp({ now: MON_0900_KST, mock: inCourse() });
    expect(await screen.findByRole("heading", { level: 1, name: "홈" })).toBeInTheDocument();
    expect(screen.getByTestId("today")).toHaveTextContent("12월 14일");
  });

  it("수령 완료 뒤 주 메뉴 탭 네 개(홈 · 상담 · 내 경과 · 내 정보)로 화면을 옮긴다", async () => {
    const { user } = renderApp({ mock: inCourse() });
    const nav = await screen.findByRole("navigation", { name: "주 메뉴" });
    const tabs = within(nav).getAllByRole("link").map((a) => a.textContent);
    expect(tabs).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    expect(within(nav).getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");

    await user.click(within(nav).getByRole("link", { name: "내 경과" }));
    expect(screen.getByRole("heading", { level: 1, name: "내 경과" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "내 경과" })).toHaveAttribute("aria-current", "page");
  });
});

describe("없는 주소", () => {
  it("없는 주소(/nope)는 빈 화면 대신 홈으로 간다", async () => {
    renderApp({ now: MON_0900_KST, mock: inCourse(), path: "/nope" });
    expect(await screen.findByRole("heading", { level: 1, name: "홈" })).toBeInTheDocument();
  });

  it("연결 전이면 없는 주소도 앱 시작 화면으로", async () => {
    renderApp({ now: MON_0900_KST, path: "/nope/deeper" });
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약부터 복용 경과까지 한곳에서" })).toBeInTheDocument();
  });
});
