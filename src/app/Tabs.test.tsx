// 메뉴 넷 · 홈의 '상담 전 체크하기' 칸 (이슈 #123 → #124 → #126): 앱 연결 · 동의 뒤부터 메뉴는 늘 홈 · 상담 · 내 경과 · 내 정보 (예약 없음에서도).
// 체크는 탭이 아니라 홈 칸 — 네이버 예약이 확정돼 들어오면 열림, 6단계 다음 상담 확정 때는 홈의 다음 상담 카드 안에 같은 칸.
// 예약 없는 홈 · 상담 탭의 '상담 예약하기'는 네이버 예약으로 보낸다 (ADR 0003).
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { NAVER_BOOKING_URL } from "../config";
import { bookedMock, linkedMock } from "../test/onboard";
import { renderApp } from "../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

const nav = () => screen.getByRole("navigation", { name: "주 메뉴" });
const tabNames = () => within(nav()).getAllByRole("link").map((a) => a.textContent);

async function demo(user: UserEvent, group: string, label: string) {
  await user.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name: label }));
}

function expectNaver(link: HTMLElement) {
  expect(link).toHaveAttribute("href", NAVER_BOOKING_URL);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
}

describe("메뉴는 연결 · 동의 뒤부터 늘 넷 (#124)", () => {
  it("예약 없는 홈부터 탭 넷 — 시연 [네이버 예약 들어옴]이면 '상담까지 1일' 홈, 탭은 그대로", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);

    await demo(user, "네이버 예약", "네이버 예약 들어옴");
    expect(await screen.findByTestId("stage-confirmed")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "상담까지 1일" })).toBeInTheDocument();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    expect(within(nav()).getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).queryByText("상담 전 체크")).toBeNull();
    expect(screen.queryByTestId("onboarding-frame")).toBeNull();
  });

  it("상담 탭은 '첫 상담 예약' 시각 · D-1 · [네이버 예약에서 바꾸기 · 취소], 내 경과 탭은 원문 빈 상태 글 — 다른 탭 화면에서도 넷", async () => {
    const { user } = renderApp({ mock: bookedMock({ now: NOW }) });
    await screen.findByTestId("stage-confirmed");

    await user.click(within(nav()).getByRole("link", { name: "상담" }));
    const first = await screen.findByTestId("first-booking");
    expect(within(first).getByRole("heading", { name: "첫 상담 예약" })).toBeInTheDocument();
    expect(first).toHaveTextContent("12월 15일 (화) 11:00");
    expect(first).toHaveTextContent("약국 방문 · 현대백화점 판교점 지하 1층 토탈 헬스케어"); // 원문 :18613 그대로
    expect(screen.getByTestId("first-booking-state")).toHaveTextContent("D-1");
    expectNaver(within(first).getByRole("link", { name: "네이버 예약에서 바꾸기 · 취소" }));
    expect(screen.getByText("상담 전 체크는 홈에서 할 수 있어요. 바꾸기와 취소는 네이버 예약에서 받아요.")).toBeInTheDocument();

    await user.click(within(nav()).getByRole("link", { name: "내 경과" }));
    const empty = await screen.findByRole("region", { name: "아직 쌓인 경과가 없어요" });
    expect(empty).toHaveTextContent("복약을 시작하면 열려요");
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
  });

  it("잠긴 탭 코드는 없다 — 메뉴 안에 aria-disabled · 단추가 없다", async () => {
    renderApp({ mock: bookedMock({ now: NOW }) });
    await screen.findByTestId("stage-confirmed");
    expect(within(nav()).queryAllByRole("button")).toHaveLength(0);
    expect(nav().querySelector("[aria-disabled]")).toBeNull();
  });
});

describe("확정된 네이버 예약 — 칸이 열린다", () => {
  it("칸이 링크고, 누르면 체크(맨 앞 '누가 상담받으세요?')가 열린다", async () => {
    const { user } = renderApp({ mock: bookedMock({ now: NOW }) });
    expect(await screen.findByTestId("stage-confirmed")).toBeInTheDocument();
    const slot = await screen.findByRole("link", { name: "상담 전 체크하기" });
    expect(slot).toHaveAttribute("href", "/check");
    expect(slot).toHaveAttribute("data-state", "open");
    expect(slot).toHaveAccessibleDescription("미리 해 두면 상담 때 한약사와 더 자세히 이야기할 수 있어요");
    // 안내 문장은 단추 밖, 바로 아래 (사용자 결정 2026-12-21 — 단추 안 긴 문장이 어색함). 단추 글은 제목 하나
    expect(slot).toHaveTextContent(/^상담 전 체크하기$/);
    const lead = screen.getByText("미리 해 두면 상담 때 한약사와 더 자세히 이야기할 수 있어요");
    expect(slot).not.toContainElement(lead);
    expect(slot.nextElementSibling).toBe(lead);
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);

    await user.click(slot);
    expect(await screen.findByRole("heading", { level: 1, name: "누가 상담받으세요?" })).toBeInTheDocument();
  });
});

describe("수령 뒤 — 탭 넷 그대로 · 다음 상담 확정 때 카드 안의 체크 칸", () => {
  it("수령 완료 → 복약 중 홈 탭 넷. 다음 네이버 예약이 들어오면 '다음 상담' 카드 안에 '상담 전 체크하기' 칸", async () => {
    const mock = bookedMock({ now: NOW });
    const { user } = renderApp({ mock });
    await screen.findByTestId("stage-confirmed");
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" });

    await demo(user, "수령 완료", "수령 완료");
    expect(await screen.findByTestId("course-home")).toBeInTheDocument();
    await within(nav()).findByRole("link", { name: "내 정보" });
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    expect(screen.queryByTestId("next-booking")).toBeNull();

    await act(async () => {
      mock.demo.naverBooking({ date: "2026-12-18", time: "15:00" });
    });
    const card = await screen.findByTestId("next-booking");
    expect(await within(card).findByRole("heading", { name: "다음 상담까지 3일" })).toBeInTheDocument();
    const slot = await within(card).findByRole("link", { name: "상담 전 체크하기" });
    expect(slot).toHaveAttribute("href", "/check");
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
  });
});

describe("예약 없는 홈 (#124)", () => {
  it("모양: 작은 OWNHERB · 이름 님 · 큰 '아직 예약이 없어요' · '상담 예약하기' 칸(체크 칸과 같은 모양 · 보조 설명 없음 · 네이버 예약) · 안내(119 문장 없음)", async () => {
    renderApp({ mock: linkedMock({ now: NOW }) });
    const hero = await screen.findByTestId("stage-none");
    expect(within(hero).getByRole("link", { name: "오너브 처음 화면" })).toHaveTextContent(/^OWNHERB$/);
    expect(hero).toHaveTextContent("김지수 님");
    expect(within(hero).getByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    const slot = screen.getByRole("link", { name: "상담 예약하기" });
    expectNaver(slot);
    expect(slot).toHaveClass("home-check", "glow-box");
    expect(slot).toHaveTextContent(/^상담 예약하기$/);
    expect(slot).not.toHaveAccessibleDescription();
    // '숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.'는 홈에서 뺀다 (사용자 결정 2026-12-18)
    expect(screen.getByText("진단이 아닌 상담 참고용이에요.")).toBeInTheDocument();
    expect(screen.queryByText(/119/)).toBeNull();
    expect(screen.queryByRole("group", { name: "날짜" })).toBeNull();
  });

  it("예약이 네이버에서 취소되면 다시 예약 없는 홈 (까닭 줄 없음)", async () => {
    const mock = bookedMock({ now: NOW });
    renderApp({ mock });
    await screen.findByTestId("stage-confirmed");
    await act(async () => {
      const list = mock.store.get<{ status: string }[]>("booking.list")!;
      mock.store.set("booking.list", list.map((b) => ({ ...b, status: "취소" })));
      mock.notify();
    });
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByTestId("stage-ended")).toBeNull();
    expect(tabNames()).toEqual(["홈", "상담", "내 경과", "내 정보"]);
  });

  it("상담 탭: 예약이 없다는 것 + 같은 '상담 예약하기' 칸 / 내 경과 탭: 원문 빈 문구", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByTestId("stage-none");
    await user.click(within(nav()).getByRole("link", { name: "상담" }));
    const none = await screen.findByTestId("first-booking-none");
    expect(none).toHaveTextContent("아직 예약이 없어요");
    expectNaver(screen.getByRole("link", { name: "상담 예약하기" }));
    await user.click(within(nav()).getByRole("link", { name: "내 경과" }));
    expect(await screen.findByRole("region", { name: "아직 쌓인 경과가 없어요" })).toHaveTextContent("복약을 시작하면 열려요");
  });
});
