import { act, fireEvent, screen, within } from "@testing-library/react";
import { createMemoryMock } from "../mock";
import { renderApp } from "../test/renderApp";
import { announceReset, followDemoReset } from "./sync";

const MON_0900_KST = new Date("2026-12-14T00:00:00Z");

/** 홈에 오늘 날짜가 보이는 단계(수령 완료 뒤 복약 중 홈)에서 시작 */
function inCourse() {
  const mock = createMemoryMock({ now: MON_0900_KST });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
  return mock;
}

describe("시연 조정 페이지 /demo", () => {
  it("지금 상태(오늘 · 단계 · 예약)와 고객 화면 새 탭 링크, 모든 조작이 보인다", async () => {
    renderApp({ path: "/demo", now: MON_0900_KST });
    expect(screen.getByRole("heading", { level: 1, name: "시연 조정" })).toBeInTheDocument();
    expect(screen.getByTestId("demo-state-today")).toHaveTextContent("12월 14일");
    expect(await screen.findByTestId("demo-state-stage")).toHaveTextContent("앱 연결 전");
    expect(screen.getByTestId("demo-state-booking")).toHaveTextContent("예약 없음");
    const open = screen.getByRole("link", { name: "고객 화면 새 탭으로 열기" });
    expect(open).toHaveAttribute("href", "/");
    expect(open).toHaveAttribute("target", "_blank");
    for (const name of ["네이버 예약 들어옴", "보호자 동의함", "답 넣기", "연락 완료", "조제 보류", "수령 완료", "날짜 넘기기", "다음 점검 날로", "처음으로"])
      expect(screen.getByRole("button", { name }), name).toBeInTheDocument();
    // 방문 전 확인 카드가 이제 어디에도 없어 '방문 3시간 전으로'는 뺐다 (2026-12-16 사용자)
    expect(screen.queryByRole("button", { name: "방문 3시간 전으로" })).toBeNull();
    // 예약은 네이버로만 받아 승인 · 시간 제안 · 거절은 우리 일이 아니다 (ADR 0003)
    for (const name of ["예약 확정", "시간 제안", "거절"]) expect(screen.queryByRole("button", { name }), name).toBeNull();
    // 고객 화면 틀(로고 · 탭)은 없다
    expect(screen.queryByTestId("onboarding-frame")).toBeNull();
    expect(screen.queryByTestId("main-nav")).toBeNull();
  });

  it("[네이버 예약 들어옴] — 연결 전이면 안내만, 연결 뒤에는 고른 날짜 · 시간의 확정 예약이 지금 상태에 보인다 (기본 내일 11:00)", async () => {
    const mock = createMemoryMock({ now: MON_0900_KST });
    const { user } = renderApp({ path: "/demo", mock });
    await screen.findByText("앱 연결 전");
    const group = screen.getByRole("group", { name: "네이버 예약" });
    expect(within(group).getByLabelText("날짜")).toHaveValue("2026-12-15");
    expect(within(group).getByLabelText("시간")).toHaveValue("11:00");
    await user.click(within(group).getByRole("button", { name: "네이버 예약 들어옴" }));
    expect(screen.getByTestId("demo-result")).toHaveTextContent("먼저 앱을 연결해 주세요");

    await act(async () => {
      mock.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });
      mock.notify();
    });
    await screen.findByText("2단계 (앱 연결됨 · 수령 전)");
    fireEvent.change(within(group).getByLabelText("날짜"), { target: { value: "2026-12-17" } });
    fireEvent.change(within(group).getByLabelText("시간"), { target: { value: "15:30" } });
    await user.click(within(group).getByRole("button", { name: "네이버 예약 들어옴" }));
    expect(screen.getByTestId("demo-result")).toHaveTextContent("12월 17일 (목) 15:30 확정");
    expect(await screen.findByText("확정 · 12월 17일 (목) 15:30 · 김지수")).toBeInTheDocument();
    // '처음으로' 뒤에는 날짜 · 시간도 처음 값으로
    await user.click(screen.getByRole("button", { name: "처음으로" }));
    expect(within(screen.getByRole("group", { name: "네이버 예약" })).getByLabelText("날짜")).toHaveValue("2026-12-15");
    expect(within(screen.getByRole("group", { name: "네이버 예약" })).getByLabelText("시간")).toHaveValue("11:00");
  });

  it("조작하면 지금 상태가 바뀐다: 수령 완료 → 6단계 1일째 → 날짜 넘기기 → 2일째", async () => {
    const { user } = renderApp({ path: "/demo", now: MON_0900_KST });
    await screen.findByText("앱 연결 전");
    await user.click(within(screen.getByRole("group", { name: "수령 완료" })).getByRole("button", { name: "수령 완료" }));
    expect(screen.getByTestId("demo-result")).toHaveTextContent(/수령/);
    expect(await screen.findByText(/6단계 복약 중 · 1일째/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("demo-state-today")).toHaveTextContent("12월 15일");
    expect(await screen.findByText(/6단계 복약 중 · 2일째/)).toBeInTheDocument();
  });

  it("'날짜 넘기기'는 시계를 고른 날수만큼 옮겨 고객 홈 날짜가 바뀐다", async () => {
    const { user } = renderApp({ mock: inCourse() });
    await screen.findByTestId("today");
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 15일");

    const days = screen.getByRole("spinbutton", { name: "넘길 날수" });
    await user.clear(days);
    await user.type(days, "7");
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 22일");
  });

  it("'처음으로'는 저장된 데이터를 지우고 시계도 처음으로 돌린다", async () => {
    const { user, api, clock } = renderApp({ mock: inCourse() });
    await screen.findByTestId("today");
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(screen.getByTestId("today")).toHaveTextContent("12월 15일");

    await user.click(screen.getByRole("button", { name: "처음으로" }));
    // 복약 문서도 지워져 앱 시작(탭 없음)으로 돌아가고, 시계는 처음 날
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(clock.now().toISOString()).toBe(MON_0900_KST.toISOString());
    expect(await api.course.current()).toBeNull();
  });

  it("다른 탭의 '처음으로'를 들으면 고객 탭이 처음 화면(/)으로 옮긴다 — 새로 고침 없이, 시연 페이지 탭은 그대로", () => {
    followDemoReset(window);
    const popped = vi.fn();
    window.addEventListener("popstate", popped);
    const hear = () => window.dispatchEvent(new StorageEvent("storage", { key: "pharmacy-web-demo:reset", newValue: String(Date.now()) }));

    window.history.pushState(null, "", "/progress");
    hear();
    expect(window.location.pathname).toBe("/");
    expect(popped).toHaveBeenCalledTimes(1);

    window.history.pushState(null, "", "/demo");
    act(hear);
    expect(window.location.pathname).toBe("/demo");
    expect(popped).toHaveBeenCalledTimes(1);

    // 알리는 쪽은 값을 매번 바꿔 남긴다 (같은 값이면 storage 이벤트가 나지 않는다)
    announceReset(localStorage, 1);
    announceReset(localStorage, 2);
    expect(localStorage.getItem("pharmacy-web-demo:reset")).toBe("2");
    window.removeEventListener("popstate", popped);
    window.history.pushState(null, "", "/");
  });
});
