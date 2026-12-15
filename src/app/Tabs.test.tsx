// 메뉴 넷 · 홈의 '상담 전 체크하기' 칸 (이슈 #123 → #124): 앱 연결 · 동의 뒤부터 메뉴는 늘 홈 · 상담 · 내 경과 · 내 정보 (예약 없음에서도).
// 체크는 탭이 아니라 홈 칸 — 승인 전에는 잠김(글로 까닭 · 눌러도 안 열림 · 주소 /check도 안 열림), 승인 뒤 열림,
// 6단계 다음 상담 확정 때는 홈의 다음 상담 카드 안에 같은 칸. 거절 · 만료 뒤에는 예약 없는 홈 + 까닭 한 줄(탭 넷).
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { linkedMock } from "../test/onboard";
import { renderApp } from "../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const HOUR = 3600e3;

const nav = () => screen.getByRole("navigation", { name: "주 메뉴" });
const tabNames = () => within(nav()).getAllByRole("link").map((a) => a.textContent);

/** 연결 · 동의를 마친 사람이 내일 11:00을 신청해 둔 상태 */
async function pendingMock() {
  const mock = linkedMock({ now: NOW });
  await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
  return mock;
}

async function demo(user: UserEvent, group: string, label: string) {
  await user.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name: label }));
}

describe("메뉴는 연결 · 동의 뒤부터 늘 넷 (#124)", () => {
  it("예약 없는 홈부터 탭 넷 — '상담 예약하기' 칸 → 날짜 · 시간(탭 넷) → 신청하면 '예약 확인 중' 홈", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);

    await user.click(screen.getByRole("link", { name: "상담 예약하기" }));
    await screen.findByRole("heading", { level: 1, name: "상담 예약" });
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(await screen.findByRole("button", { name: "예약 신청" }));

    expect(await screen.findByTestId("stage-pending")).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    expect(within(nav()).getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).queryByText("상담 전 체크")).toBeNull();
    expect(screen.queryByTestId("onboarding-frame")).toBeNull();
  });

  it("상담 탭은 '첫 상담 예약' 시각과 확정 전 '확인 중', 내 경과 탭은 원문 빈 상태 글 — 다른 탭 화면에서도 넷", async () => {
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
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
  });

  it("잠긴 탭 코드는 없다 — 메뉴 안에 aria-disabled · 단추가 없다", async () => {
    renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    expect(within(nav()).queryAllByRole("button")).toHaveLength(0);
    expect(nav().querySelector("[aria-disabled]")).toBeNull();
  });
});

describe("승인 전 — 홈의 '상담 전 체크하기' 칸은 잠김", () => {
  it("칸은 보이되 단추 · 링크가 아니고, 까닭을 글로 보인다", async () => {
    renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    const slot = await screen.findByTestId("check-card");
    expect(slot).toHaveAttribute("data-state", "locked");
    expect(slot).toHaveTextContent("상담 전 체크하기");
    expect(slot).toHaveTextContent("예약이 확정되면 열려요");
    expect(slot.tagName).not.toBe("A");
    expect(within(slot).queryByRole("link")).toBeNull();
    expect(within(slot).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link", { name: /상담 전 체크/ })).toBeNull();
  });

  it("눌러도 체크가 열리지 않는다 (홈 그대로)", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await user.click(await screen.findByTestId("check-card"));
    expect(screen.getByRole("heading", { level: 1, name: "예약 확인 중" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).toBeNull();
  });

  it("주소로 /check에 바로 와도 체크는 열리지 않는다", async () => {
    renderApp({ mock: await pendingMock(), path: "/check" });
    expect(await screen.findByText(/예약이 확정되면 상담 전 체크를 할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).toBeNull();
  });
});

describe("승인 뒤 — 칸이 열린다", () => {
  it("시연 '예약 확정' → 칸이 링크로 바뀌고, 누르면 체크(생년월일)가 열린다. 상담 탭은 D-1", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    await demo(user, "예약 승인", "예약 확정");

    expect(await screen.findByTestId("stage-approved")).toBeInTheDocument();
    const slot = await screen.findByRole("link", { name: "상담 전 체크하기" });
    expect(slot).toHaveAttribute("href", "/check");
    expect(slot).toHaveAttribute("data-state", "open");
    expect(slot).toHaveAccessibleDescription("미리 해 두면 상담 때 한약사와 더 자세히 이야기할 수 있어요");
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);

    await user.click(within(nav()).getByRole("link", { name: "상담" }));
    expect(await screen.findByTestId("first-booking-state")).toHaveTextContent("D-1");

    await user.click(within(nav()).getByRole("link", { name: "홈" }));
    await user.click(await screen.findByRole("link", { name: "상담 전 체크하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "생년월일" })).toBeInTheDocument();
  });
});

describe("수령 뒤 — 탭 넷 그대로 · 다음 상담 확정 때 카드 안의 체크 칸", () => {
  it("수령 완료 → 복약 중 홈 탭 넷. 다음 상담을 신청하면 칸 없음, 확정되면 '다음 상담' 카드 안에 '상담 전 체크하기' 칸", async () => {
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
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);

    // 다음 상담 신청 → 확인 중에는 칸이 없다
    await act(async () => {
      await mock.api.booking.request({ date: "2026-12-18", time: "15:00" });
      mock.demo.advanceDays(0);
    });
    const next = await screen.findByTestId("next-booking");
    expect(within(next).getByRole("heading", { name: "다음 상담 · 예약 확인 중" })).toBeInTheDocument();
    expect(within(next).queryByTestId("check-card")).toBeNull();

    // 확정 → 같은 칸이 카드 안에
    await demo(user, "예약 승인", "예약 확정");
    const card = await screen.findByTestId("next-booking");
    expect(await within(card).findByRole("heading", { name: "다음 상담까지 3일" })).toBeInTheDocument();
    const slot = await within(card).findByRole("link", { name: "상담 전 체크하기" });
    expect(slot).toHaveAttribute("href", "/check");
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
  });
});

describe("거절 · 만료 뒤 — 예약 없는 홈 + 까닭 한 줄 (탭 넷)", () => {
  it("시연 '거절' → '아직 예약이 없어요' 아래 까닭 한 줄, 날짜 · 시간은 칸을 눌러야 열린다", async () => {
    const { user } = renderApp({ mock: await pendingMock() });
    await screen.findByTestId("stage-pending");
    await demo(user, "예약 승인", "거절");
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(await screen.findByTestId("stage-ended")).toHaveTextContent("12월 15일 (화) 11:00 예약은 상담이 어려워요");
    expect(screen.queryByRole("group", { name: "날짜" })).toBeNull();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    await user.click(screen.getByRole("link", { name: "상담 예약하기" }));
    expect(await screen.findByRole("group", { name: "날짜" })).toBeInTheDocument();
  });

  it("4시간 안에 확정되지 않으면 '아직 예약이 없어요' 아래 '4시간 안에 확정되지 않아 닫혔어요', 탭 넷", async () => {
    const mock = await pendingMock();
    renderApp({ mock });
    await screen.findByTestId("stage-pending");
    expect(nav()).toBeInTheDocument();
    await act(async () => {
      mock.store.set("clock.offsetMs", 4 * HOUR);
      mock.demo.advanceDays(0);
    });
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(await screen.findByTestId("stage-ended")).toHaveTextContent("12월 15일 (화) 11:00 예약이 4시간 안에 확정되지 않아 닫혔어요.");
    expect(screen.queryByTestId("onboarding-frame")).toBeNull();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
  });
});

describe("예약 없는 홈 (#124)", () => {
  it("모양: 작은 OWNHERB · 이름 님 · 큰 '아직 예약이 없어요' · '상담 예약하기' 칸(체크 칸과 같은 모양 · 보조 설명 없음) · 119 안내", async () => {
    renderApp({ mock: linkedMock({ now: NOW }) });
    const hero = await screen.findByTestId("stage-none");
    expect(within(hero).getByRole("link", { name: "오너브 처음 화면" })).toHaveTextContent(/^OWNHERB$/);
    expect(hero).toHaveTextContent("김지수 님");
    expect(within(hero).getByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByTestId("stage-ended")).toBeNull();
    const slot = screen.getByRole("link", { name: "상담 예약하기" });
    expect(slot).toHaveAttribute("href", "/book");
    expect(slot).toHaveClass("home-check", "glow-box");
    expect(slot).toHaveTextContent(/^상담 예약하기$/);
    expect(slot).not.toHaveAccessibleDescription();
    expect(screen.getByText("진단이 아닌 상담 참고용이에요. 숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "날짜" })).toBeNull();
  });

  it("칸 → 날짜 · 시간, [그만두기] → 예약 없는 홈으로 돌아온다", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await user.click(await screen.findByRole("link", { name: "상담 예약하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "그만두기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
  });

  it("상담 탭: 예약이 없다는 것 + 같은 '상담 예약하기' 칸 / 내 경과 탭: 원문 빈 문구", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByTestId("stage-none");
    await user.click(within(nav()).getByRole("link", { name: "상담" }));
    const none = await screen.findByTestId("first-booking-none");
    expect(none).toHaveTextContent("아직 예약이 없어요");
    expect(screen.getByRole("link", { name: "상담 예약하기" })).toHaveAttribute("href", "/book");
    await user.click(within(nav()).getByRole("link", { name: "내 경과" }));
    expect(await screen.findByRole("region", { name: "아직 쌓인 경과가 없어요" })).toHaveTextContent("복약을 시작하면 열려요");
  });

});
