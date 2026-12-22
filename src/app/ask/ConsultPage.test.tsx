// 약을 받기 전의 상담 탭. 확정 예약이 있을 때의 카드는 app/Tabs.test.tsx가 본다.
import { screen } from "@testing-library/react";
import { NAVER_BOOKING_URL } from "../../config";
import { renderApp } from "../../test/renderApp";

it("앱 연결 전이면 탭이 없고, 상담 화면(/consult)으로 와도 예약 없음 · '상담 예약하기' 칸만 보인다", async () => {
  renderApp({ path: "/consult" });
  expect(await screen.findByRole("heading", { name: "상담" })).toBeInTheDocument();
  expect(await screen.findByTestId("first-booking-none")).toHaveTextContent("아직 예약이 없어요");
  expect(screen.getByRole("link", { name: "상담 예약하기" })).toHaveAttribute("href", NAVER_BOOKING_URL);
  expect(screen.queryByTestId("main-nav")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "질문 쓰기" })).not.toBeInTheDocument();
});
