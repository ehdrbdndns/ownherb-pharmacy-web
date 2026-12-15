// 탭 다섯 (이슈 #122): 예약 신청 뒤부터 홈 · 상담 전 체크 · 상담 · 내 경과 · 내 정보 (원문 2단계 홈 N:32261 + N:58333).
// 승인 전에는 '상담 전 체크'가 보이되 잠김(누름 · 주소 모두 체크가 열리지 않음), 승인 뒤 열림, 수령 뒤 탭 넷, 거절 · 만료 뒤 소개(탭 없음).
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { linkedMock } from "../test/onboard";
import { renderApp } from "../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const HOUR = 3600e3;

const nav = () => screen.getByRole("navigation", { name: "주 메뉴" });
const tabNames = () => within(nav()).getAllByRole("listitem").map((li) => within(li).getByText(/^(홈|상담 전 체크|상담|내 경과|내 정보)$/).textContent);

/** 연결 · 동의를 마친 사람이 내일 11:00을 신청해 둔 상태 */
async function pendingMock() {
  const mock = linkedMock({ now: NOW });
  await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
  return mock;
}

async function demo(user: UserEvent, group: string, label: string) {
  await user.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name: label }));
}

describe("예약 신청 직후 — 탭 다섯", () => {
  it("화면에서 신청하면 탭 없는 틀에서 탭 다섯(홈 · 상담 전 체크 · 상담 · 내 경과 · 내 정보) 홈으로 바뀐다", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByTestId("intro");
    expect(screen.queryByRole("navigation", { name: "주 메뉴" })).toBeNull();

    await user.click(screen.getByRole("link", { name: "맞춤 한약 상담 예약" }));
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(await screen.findByRole("button", { name: "예약 신청" }));

    expect(await screen.findByTestId("stage-pending")).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(tabNames()).toEqual(["홈", "상담 전 체크", "상담", "내 경과", "내 정보"]);
    expect(within(nav()).getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByTestId("onboarding-frame")).toBeNull();
  });

  it("상담 탭은 '첫 상담 예약' 시각과 확정 전 '확인 중', 내 경과 탭은 원문 빈 상태 글", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");

    await user.click(within(nav()).getByRole("link", { name: "상담" }));
    const first = await screen.findByTestId("first-booking");
    expect(within(first).getByRole("heading", { name: "첫 상담 예약" })).toBeInTheDocument();
    expect(first).toHaveTextContent("12월 15일 (화) 11:00");
    expect(screen.getByTestId("first-booking-state")).toHaveTextContent("확인 중");

    await user.click(within(nav()).getByRole("link", { name: "내 경과" }));
    const empty = await screen.findByRole("region", { name: "아직 쌓인 경과가 없어요" });
    expect(empty).toHaveTextContent("복약을 시작하면 열려요");
    expect(tabNames()).toHaveLength(5); // 다른 탭 화면에서도 같은 개수
  });
});

describe("승인 전 — '상담 전 체크' 탭은 보이되 잠김", () => {
  it("aria-disabled 단추(링크 아님)이고 까닭이 설명으로 붙어 있다", async () => {
    renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    const tab = within(nav()).getByRole("button", { name: "상담 전 체크" });
    expect(tab).toHaveAttribute("aria-disabled", "true");
    expect(tab).toHaveAccessibleDescription("잠김 · 예약이 확정되면 열려요");
    expect(within(nav()).queryByRole("link", { name: "상담 전 체크" })).toBeNull();
  });

  it("누르면 체크가 열리지 않고 '예약이 확정되면 열려요'를 글로 알린다", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    expect(screen.getByTestId("tab-lock-told")).toBeEmptyDOMElement();

    await user.click(within(nav()).getByRole("button", { name: "상담 전 체크" }));
    const told = screen.getByTestId("tab-lock-told");
    expect(told).toHaveAttribute("role", "status");
    expect(told).toHaveTextContent("상담 전 체크는 예약이 확정되면 열려요.");
    expect(screen.getByRole("heading", { level: 1, name: "예약 확인 중" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).toBeNull();

    // 다른 탭으로 가면 안내는 거둔다
    await user.click(within(nav()).getByRole("link", { name: "내 정보" }));
    expect(await screen.findByRole("heading", { level: 1, name: "내 정보" })).toBeInTheDocument();
    expect(screen.getByTestId("tab-lock-told")).toBeEmptyDOMElement();
  });

  it("주소로 /check에 바로 와도 체크는 열리지 않는다 (탭은 잠긴 채)", async () => {
    renderApp({ mock: await pendingMock(), path: "/check" });
    expect(await screen.findByText(/예약이 확정되면 상담 전 체크를 할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).toBeNull();
    expect(await within(nav()).findByRole("button", { name: "상담 전 체크" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("승인 뒤 — 체크 탭이 열린다", () => {
  it("시연 '예약 확정' → 체크 탭이 링크로 바뀌고, 누르면 체크(생년월일)가 열린다. 상담 탭은 D-1", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    await demo(user, "예약 승인", "예약 확정");

    expect(await screen.findByTestId("stage-approved")).toBeInTheDocument();
    const tab = await within(nav()).findByRole("link", { name: "상담 전 체크" });
    expect(tab).not.toHaveAttribute("aria-disabled");
    expect(tabNames()).toEqual(["홈", "상담 전 체크", "상담", "내 경과", "내 정보"]);

    await user.click(within(nav()).getByRole("link", { name: "상담" }));
    expect(await screen.findByTestId("first-booking-state")).toHaveTextContent("D-1");

    await user.click(within(nav()).getByRole("link", { name: "상담 전 체크" }));
    expect(await screen.findByRole("heading", { level: 1, name: "생년월일" })).toBeInTheDocument();
    expect(within(nav()).getByRole("link", { name: "상담 전 체크" })).toHaveAttribute("aria-current", "page");
  });
});

describe("수령 뒤 — 탭 넷", () => {
  it("상담 날 수령 완료 → '상담 전 체크'가 빠지고 홈 · 상담 · 내 경과 · 내 정보", async () => {
    const mock = await pendingMock();
    const { user } = renderApp({ mock });
    await screen.findByTestId("stage-pending");
    await demo(user, "예약 승인", "예약 확정");
    await screen.findByTestId("stage-approved");
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" });

    await demo(user, "수령 완료", "수령 완료");
    expect(await screen.findByTestId("course-home")).toBeInTheDocument();
    await within(nav()).findByRole("link", { name: "내 정보" });
    expect(within(nav()).getAllByRole("link").map((a) => a.textContent)).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    expect(within(nav()).queryByRole("button", { name: "상담 전 체크" })).toBeNull();
  });
});

describe("거절 · 만료 뒤 — 소개 화면으로 (탭 없음)", () => {
  it("시연 '거절' → '예약이 어려워요' + 소개, 탭 없는 틀", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    await demo(user, "예약 승인", "거절");
    expect(await screen.findByTestId("stage-ended")).toHaveTextContent("한약사가 받지 못했어요");
    expect(screen.getByTestId("intro")).toBeInTheDocument();
    expect(await screen.findByTestId("onboarding-frame")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "주 메뉴" })).toBeNull();
  });

  it("4시간 안에 확정되지 않으면 '예약이 확정되지 않았어요' + 소개, 탭 없는 틀", async () => {
    const mock = await pendingMock();
    renderApp({ mock });
    await screen.findByTestId("stage-pending");
    expect(nav()).toBeInTheDocument();
    await act(async () => {
      mock.store.set("clock.offsetMs", 4 * HOUR);
      mock.demo.advanceDays(0);
    });
    expect(await screen.findByTestId("stage-ended")).toHaveTextContent("4시간 안에 확정되지 않아 닫혔어요");
    expect(await screen.findByTestId("onboarding-frame")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "주 메뉴" })).toBeNull();
  });
});
