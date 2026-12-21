// 주소 · 틀 · 스크롤 (QA 4 · 8 · 10): 경로가 바뀌면 맨 위로, 틀이 바뀌어도 본문을 다시 그리지 않음, 연결 뒤 /start/link는 홈으로.
// 주소를 보려고 renderApp 대신 직접 그린다 — 지금 주소를 글로 보이는 칸과 [뒤로] 단추를 옆에 둔다.
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { createMemoryMock, type Mock } from "../mock";
import { bookedMock, linkedMock } from "../test/onboard";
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
      <button type="button" onClick={() => navigate({ search: "?x=1" }, { replace: true })}>
        검색 값만 바꾸기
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
    const { user, where } = draw(linkedMock({ now: NOW }), "/me");
    await screen.findByRole("heading", { level: 1, name: "내 정보" });
    const scroll = vi.spyOn(window, "scrollTo");
    await user.click(await screen.findByTestId("consent-row"));
    await screen.findByRole("heading", { level: 1 });
    expect(scroll).toHaveBeenCalledWith({ top: 0 });

    // 주소 뒤 검색 값(?x=)만 바뀌면 맨 위로 올리지 않는다
    await user.click(within(screen.getByRole("navigation", { name: "주 메뉴" })).getByRole("link", { name: "내 정보" }));
    await screen.findByRole("heading", { level: 1, name: "내 정보" });
    scroll.mockClear();
    await user.click(screen.getByRole("button", { name: "검색 값만 바꾸기" }));
    expect(where()).toBe("/me?x=1");
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });
});

describe("틀이 바뀌어도 본문을 다시 그리지 않는다 (QA 8)", () => {
  it("동의를 마치고 홈으로 가면 온보딩 틀 → 탭 틀로 바뀌어도 main은 같은 요소다", async () => {
    const { user } = draw(linkedMock({ now: NOW, consent: false }), "/start/consent");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    const main = document.getElementById("main");
    expect(screen.getByTestId("onboarding-frame")).toContainElement(main);
    for (const n of [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/]) await user.click(screen.getByRole("checkbox", { name: n }));
    await user.click(screen.getByRole("button", { name: "동의하고 시작" }));
    await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(document.getElementById("main")).toBe(main);
  });

  it("확정 뒤 2단계 홈: '상담 전 체크하기' 칸이 홈과 함께 나타난다 (늦게 떠서 아래를 밀지 않는다)", async () => {
    draw(bookedMock({ now: NOW }), "/");
    const hero = await screen.findByTestId("stage-confirmed");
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

  it("연결만 하고 동의 전이면 동의로 건너뛰지 않고 연결 화면부터 (사용자 결정 2026-12-18)", async () => {
    const { where } = draw(linkedMock({ now: NOW, consent: false }), "/start/link");
    await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" });
    expect(where()).toBe("/start/link");
  });

  it("연결 전이면 연결 화면 그대로", async () => {
    draw(createMemoryMock({ now: NOW }), "/start/link");
    expect(await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" })).toBeInTheDocument();
    await act(async () => {});
    expect(screen.getByRole("textbox", { name: "이름" })).toBeInTheDocument();
  });
});

describe("/r/예약코드 — 링크를 여는 동안 틀 머리 로고 줄이 끼지 않는다 (#127)", () => {
  it("링크를 확인하는 동안에도 앱 시작처럼 머리 로고 줄이 없다 → 처음 화면(/)", async () => {
    const mock = createMemoryMock({ now: NOW });
    const link = mock.demo.naverBooking({ name: "김지수", phone: "010-1234-5678", date: "2026-12-15", time: "11:00" }).link!;
    let open: (v: boolean) => void = () => {};
    const real = mock.api.link.openLink;
    mock.api.link.openLink = () => new Promise((r) => (open = (v) => r(v)));
    const { where } = draw(mock, link);
    // 틀(Frame)은 다 그렸고 링크 확인만 기다리는 중
    await screen.findByTestId("onboarding-frame");
    expect(within(screen.getByTestId("onboarding-frame")).getByRole("status", { name: "앱을 여는 중" })).toBeInTheDocument();
    expect(document.querySelector(".onb-head")).toBeNull();
    await act(async () => open(await real(link.slice("/r/".length))));
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(where()).toBe("/");
  });
});
