// 주소 · 틀 · 스크롤 (QA 4 · 7 · 8 · 10): 경로가 바뀌면 맨 위로, /book이 고른 날짜 · 시간을 주소에 남김, 틀이 바뀌어도 본문을 다시 그리지 않음, 연결 뒤 /start/link는 홈으로.
// 주소를 보려고 renderApp 대신 직접 그린다 — 지금 주소를 글로 보이는 칸과 [뒤로] 단추를 옆에 둔다.
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { createMemoryMock, type Mock } from "../mock";
import { linkedMock } from "../test/onboard";
import { App } from "./App";
import { AppProviders } from "./AppProviders";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

function Probe() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <aside aria-label="시험 도구">
      <p data-testid="where">{pathname + search}</p>
      <button type="button" onClick={() => navigate(-1)}>
        뒤로
      </button>
      <button type="button" onClick={() => navigate("/me")}>
        내 정보로
      </button>
    </aside>
  );
}

function draw(mock: Mock, path: string) {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={["/", path]} initialIndex={1}>
      <AppProviders api={mock.api} clock={mock.clock}>
        <App />
        <Probe />
      </AppProviders>
    </MemoryRouter>,
  );
  return { user, where: () => screen.getByTestId("where").textContent };
}

describe("경로가 바뀌면 맨 위로 (QA 4)", () => {
  it("/me에서 /me/consent로 가면 맨 위로 올리고, 주소 뒤 검색 값만 바뀔 때는 그대로 둔다", async () => {
    const { user } = draw(linkedMock({ now: NOW }), "/me");
    await screen.findByRole("heading", { level: 1, name: "내 정보" });
    const scroll = vi.spyOn(window, "scrollTo");
    await user.click(await screen.findByTestId("consent-row"));
    await screen.findByRole("heading", { level: 1 });
    expect(scroll).toHaveBeenCalledWith({ top: 0 });

    // /book에서 날짜를 고르면 주소(?date=)만 바뀐다 — 맨 위로 올리지 않는다
    await user.click(within(screen.getByRole("navigation", { name: "주 메뉴" })).getByRole("link", { name: "내 정보" }));
    await user.click(await screen.findByRole("link", { name: "상담 예약하기" }));
    await screen.findByRole("heading", { level: 1, name: "상담 예약" });
    scroll.mockClear();
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });
});

describe("/book — 고른 날짜 · 시간이 주소에 남는다 (QA 7)", () => {
  it("고르면 주소가 바뀌고(기록은 쌓지 않음), 다른 화면에 갔다가 뒤로 오면 그대로 골라져 있다", async () => {
    const { user, where } = draw(linkedMock({ now: NOW }), "/book");
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
    expect(where()).toBe("/book?date=2026-12-15");
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" }));
    expect(where()).toBe("/book?date=2026-12-15&time=11%3A00");

    await user.click(screen.getByRole("button", { name: "내 정보로" }));
    await screen.findByRole("heading", { level: 1, name: "내 정보" });
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(await screen.findByText("12월 15일 (화) 11:00")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" })).toHaveAttribute("aria-pressed", "true");

    // 고를 때 기록을 쌓지 않았으니 한 번 더 뒤로 가면 처음 주소(/)
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(where()).toBe("/");
  });

  it("주소에 값이 없으면 달력은 비어 있다", async () => {
    draw(linkedMock({ now: NOW }), "/book");
    await screen.findByRole("group", { name: "날짜" });
    expect(screen.queryByRole("group", { name: "시간" })).toBeNull();
    expect(screen.getByText("날짜를 골라 주세요")).toBeInTheDocument();
  });
});

describe("틀이 바뀌어도 본문을 다시 그리지 않는다 (QA 8)", () => {
  it("동의를 마치고 홈으로 가면 온보딩 틀 → 탭 틀로 바뀌어도 main은 같은 요소다", async () => {
    const { user } = draw(linkedMock({ now: NOW, consent: false }), "/start/consent");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    const main = document.getElementById("main");
    expect(screen.getByTestId("onboarding-frame")).toContainElement(main);
    await user.click(screen.getByRole("checkbox", { name: "필수 항목만 모두 동의" }));
    await user.click(screen.getByRole("button", { name: "동의하고 시작" }));
    await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(document.getElementById("main")).toBe(main);
  });

  it("확정 뒤 2단계 홈: '상담 전 체크하기' 칸이 홈과 함께 나타난다 (늦게 떠서 아래를 밀지 않는다)", async () => {
    const mock = linkedMock({ now: NOW });
    await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
    mock.demo.approveBooking();
    draw(mock, "/");
    const hero = await screen.findByTestId("stage-approved");
    // 홈이 그려진 그 순간에 칸도 이미 있다
    expect(hero.parentElement).toContainElement(screen.getByTestId("check-card"));
    expect(screen.getByTestId("check-card")).toHaveAttribute("data-state", "open");
  });
});

describe("/start/link — 연결 뒤에는 다시 열지 않는다 (QA 10)", () => {
  it("연결 · 동의를 마쳤으면 홈으로", async () => {
    const { where } = draw(linkedMock({ now: NOW }), "/start/link");
    await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
    expect(where()).toBe("/");
  });

  it("연결만 하고 동의 전이면 동의 화면으로", async () => {
    const { where } = draw(linkedMock({ now: NOW, consent: false }), "/start/link");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    expect(where()).toBe("/start/consent");
  });

  it("연결 전이면 연결 화면 그대로", async () => {
    draw(createMemoryMock({ now: NOW }), "/start/link");
    expect(await screen.findByRole("heading", { level: 1, name: "앱 연결" })).toBeInTheDocument();
    await act(async () => {});
    expect(screen.getByRole("textbox", { name: "이름" })).toBeInTheDocument();
  });
});
