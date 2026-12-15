// 예약 대상 · 바꾸기 · 취소 · 내 정보 · 방문 전 확인 · 글자 크게 보기 (티켓 #108) — API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
// #123: 2단계 홈에는 예약 카드가 없고 '바꾸기 · 취소' 링크가 내 정보의 예약 카드로 보낸다.
import { act, screen, waitFor, within } from "@testing-library/react";
import { setTextSize } from "../../design/textSize";
import { linkedMock } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");

type Rendered = ReturnType<typeof renderApp>;

afterEach(() => setTextSize("normal"));

/** 연결 · 앱 동의까지 끝낸 가짜 구현으로 그린다 */
async function linkedApp(path = "/") {
  return renderApp({ path, mock: linkedMock({ now: MON_1400_KST }) });
}

/** 홈의 '바꾸기 · 취소' → 내 정보의 예약 카드 */
async function toManage(user: Rendered["user"]) {
  await user.click(await screen.findByRole("link", { name: "바꾸기 · 취소" }));
  await screen.findByRole("heading", { level: 1, name: "내 정보" });
}

async function reload(app: Rendered) {
  await act(async () => app.demo.advanceDays(0));
}

async function demo(user: Rendered["user"], label: string) {
  await user.click(within(screen.getByRole("group", { name: "예약 승인" })).getByRole("button", { name: label }));
}

describe("대상 고르기 (예약 확인 화면)", () => {
  it("다른 분이 방문: 그분 이름 · 휴대폰이 예약자가 된다", async () => {
    const { user, api } = await linkedApp("/book/confirm?date=2026-12-15&time=11:00");
    await screen.findByRole("heading", { level: 1, name: "예약 확인" });
    const who = screen.getByRole("group", { name: "누가 상담받으세요?" });
    expect(within(who).getByRole("button", { name: "본인" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("김지수 · 010-1234-5678")).toBeInTheDocument();

    await user.click(within(who).getByRole("button", { name: "다른 분이 방문" }));
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 이름" }), "이민수");
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 휴대폰 번호" }), "01099998888");
    expect(screen.getByText("이민수 · 01099998888")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "예약 신청" }));

    expect(await screen.findByTestId("stage-pending")).toHaveTextContent("이민수 님");
    await toManage(user);
    expect(within(await screen.findByTestId("booking-card")).getByText("이민수 (다른 분)")).toBeInTheDocument();
    expect(await api.booking.mine()).toMatchObject([{ target: "다른 분", name: "이민수", phone: "010-9999-8888" }]);
  });

  it("휴대폰 없는 아이: 아이 이름만 넣고, 휴대폰은 보호자 번호 그대로", async () => {
    const { user, api } = await linkedApp("/book/confirm?date=2026-12-15&time=11:00");
    await screen.findByRole("heading", { level: 1, name: "예약 확인" });
    await user.click(screen.getByRole("button", { name: "휴대폰 없는 아이" }));
    await user.type(screen.getByRole("textbox", { name: "아이 이름" }), "김하준");
    await user.click(screen.getByRole("button", { name: "예약 신청" }));

    await screen.findByTestId("stage-pending");
    await toManage(user);
    expect(within(await screen.findByTestId("booking-card")).getByText("김하준 (아이)")).toBeInTheDocument();
    expect(await api.booking.mine()).toMatchObject([{ target: "아이", name: "김하준", phone: "010-1234-5678", guardianName: "김지수" }]);
  });

  it("다른 분 번호가 내 번호이거나 이름이 비면 안내하고 신청하지 않는다", async () => {
    const { user, api } = await linkedApp("/book/confirm?date=2026-12-15&time=11:00");
    await screen.findByRole("heading", { level: 1, name: "예약 확인" });
    await user.click(screen.getByRole("button", { name: "다른 분이 방문" }));
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 이름" }), "이민수");
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 휴대폰 번호" }), "010-1234-5678");
    await user.click(screen.getByRole("button", { name: "예약 신청" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("본인이면 ‘본인’을 골라 주세요");
    expect(await api.booking.mine()).toHaveLength(0);
  });
});

describe("내 정보에 대상별 예약", () => {
  it("본인과 아이 예약이 따로 카드로 보이고, 다른 대상도 새로 예약할 수 있다", async () => {
    const app = await linkedApp("/me");
    await act(async () => {
      await app.api.booking.request({ date: "2026-12-15", time: "11:00" });
      await app.api.booking.request({ date: "2026-12-15", time: "12:00", target: { kind: "아이", name: "김하준" } });
    });
    await reload(app);
    await screen.findAllByTestId("booking-card");
    const cards = screen.getAllByTestId("booking-card");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText("본인")).toBeInTheDocument();
    expect(within(cards[1]).getByText("김하준 (아이)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "상담 예약하기" })).toHaveAttribute("href", "/book");
  });
});

describe("예약 바꾸기 · 취소", () => {
  it("[바꾸기 · 취소] → [예약 바꾸기]로 시간을 옮기면 홈에 바로 반영되고 다시 승인 대기가 된다", async () => {
    const app = await linkedApp();
    const { user, api } = app;
    await act(async () => void (await api.booking.request({ date: "2026-12-15", time: "11:00" })));
    await reload(app);
    await toManage(user);
    await user.click(within(await screen.findByTestId("booking-card")).getByRole("link", { name: "예약 바꾸기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "예약 시간 바꾸기" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 16일/ }));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "15:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(await screen.findByRole("button", { name: "이 시간으로 바꾸기" }));

    const hero = await screen.findByTestId("stage-pending");
    expect(hero).toHaveTextContent("15:00");
    expect(hero).toHaveTextContent("12월 16일 (수) · 첫 상담");
    expect(await api.booking.mine()).toMatchObject([{ date: "2026-12-16", time: "15:00", status: "승인 대기" }]);
  });

  it("확정 예약이 4시간 안이면 바꾸기는 막히고 이유가 보인다 (취소는 된다)", async () => {
    const app = await linkedApp();
    const { api } = app;
    await act(async () => void (await api.booking.request({ date: "2026-12-14", time: "18:00" })));
    await act(async () => void app.demo.approveBooking());
    await reload(app);
    await toManage(app.user);
    const card = await screen.findByTestId("booking-card");
    expect(within(card).queryByRole("link", { name: "예약 바꾸기" })).not.toBeInTheDocument();
    expect(within(card).getByText("변경은 예약 4시간 전까지만 가능해요")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "예약 취소" })).toBeEnabled();
  });

  it("[예약 취소] → 이유 고르기 → 취소하면 탭 없는 틀 · 지난 예약에 남고, 홈은 날짜 · 시간 고르기(예약 없음)", async () => {
    const app = await linkedApp();
    const { user, api } = app;
    await act(async () => void (await api.booking.request({ date: "2026-12-15", time: "11:00" })));
    await reload(app);
    await toManage(user);
    const card = await screen.findByTestId("booking-card");
    await user.click(within(card).getByRole("button", { name: "예약 취소" }));
    const box = within(card).getByRole("group", { name: "취소하는 이유" });
    await user.click(within(box).getByRole("button", { name: "일정이 생겼어요" }));
    await user.click(within(card).getByRole("button", { name: "예약 취소하기" }));

    expect(await screen.findByText("다음 예약이 없어요")).toBeInTheDocument();
    expect(await api.booking.mine()).toMatchObject([{ status: "취소", cancelReason: "일정이 생겼어요" }]);
    const past = await screen.findByRole("region", { name: "지난 예약" });
    expect(within(past).getByText(/12월 15일 \(화\) 11:00/)).toBeInTheDocument();
    expect(within(past).getByText(/취소/)).toBeInTheDocument();

    // 예약이 없어지면 탭 없는 틀로 돌아간다 — 위 띠 로고로 홈에 가면 날짜 · 시간 고르기
    await waitFor(() => expect(screen.queryByRole("navigation", { name: "주 메뉴" })).not.toBeInTheDocument());
    await user.click(screen.getByRole("link", { name: "오너브 처음 화면" }));
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약" })).toBeInTheDocument();
  });
});

describe("내 정보", () => {
  it("다음 예약 · 지난 예약 목록과 연결 정보가 보인다", async () => {
    const app = await linkedApp("/me");
    await act(async () => {
      await app.api.booking.request({ date: "2026-12-15", time: "11:00" });
      const kid = await app.api.booking.request({ date: "2026-12-16", time: "12:00", target: { kind: "아이", name: "김하준" } });
      await app.api.booking.cancel(kid.id);
    });
    await reload(app);
    expect(await screen.findByRole("heading", { level: 1, name: "내 정보" })).toBeInTheDocument();
    const next = await screen.findByRole("region", { name: "다음 예약" });
    expect(within(next).getAllByTestId("booking-card")).toHaveLength(1);
    expect(within(next).getByText("12월 15일 (화) 11:00")).toBeInTheDocument();
    const past = screen.getByRole("region", { name: "지난 예약" });
    expect(within(past).getByText(/12월 16일 \(수\) 12:00/)).toBeInTheDocument();
    expect(within(past).getByText(/김하준 \(아이\)/)).toBeInTheDocument();
    expect(screen.getByText("김지수 · 010-1234-5678")).toBeInTheDocument();
  });
});

describe("방문 전 확인 카드 (시계로 시험)", () => {
  it("확정된 예약이 시작 4시간 전 ~ 1시간 전이 되면 뜨고, [그대로 갈게요]로 답한다", async () => {
    const app = await linkedApp();
    const { user, api } = app;
    await act(async () => void (await api.booking.request({ date: "2026-12-15", time: "11:00" })));
    await act(async () => void app.demo.approveBooking());
    await reload(app);
    await screen.findByTestId("stage-approved");
    expect(screen.queryByRole("region", { name: "방문 전 확인" })).not.toBeInTheDocument();

    await demo(user, "방문 3시간 전으로");
    const check = await screen.findByRole("region", { name: "방문 전 확인" });
    expect(within(check).getByText("오늘 11:00 예약이에요")).toBeInTheDocument();
    await user.click(within(check).getByRole("button", { name: "그대로 갈게요" }));
    expect(await within(screen.getByRole("region", { name: "방문 전 확인" })).findByText("확인했어요")).toBeInTheDocument();
    expect((await api.booking.mine())[0].visitConfirmed).toBe(true);
  });
});

describe("글자 크게 보기", () => {
  it("켜고 끌 수 있고, 다시 열어도 저장돼 있다", async () => {
    const first = renderApp({ path: "/me" });
    const toggle = await screen.findByRole("checkbox", { name: "글자 크게 보기" });
    expect(toggle).not.toBeChecked();
    await first.user.click(toggle);
    expect(document.documentElement).toHaveAttribute("data-text-size", "large");
    first.unmount();

    setTextSize("normal"); // 새로 열기 = html 속성은 처음 상태, 저장된 것만 남는다
    const second = renderApp({ path: "/me" });
    expect(await screen.findByRole("checkbox", { name: "글자 크게 보기" })).toBeChecked();
    expect(document.documentElement).toHaveAttribute("data-text-size", "large");

    await second.user.click(screen.getByRole("checkbox", { name: "글자 크게 보기" }));
    expect(document.documentElement).not.toHaveAttribute("data-text-size");
    expect(localStorage.getItem("pharmacy-web.textSize")).toBe("normal");
  });
});

describe("네이버 · 카카오", () => {
  it("홈 · 내 정보 · 예약 화면에 네이버 · 카카오로 가는 곳이 없다", async () => {
    for (const path of ["/", "/me", "/book"]) {
      const { unmount } = renderApp({ path, now: MON_1400_KST });
      await screen.findByRole("heading", { level: 1 });
      expect(document.body.textContent).not.toMatch(/네이버|카카오/);
      expect(document.querySelectorAll('a[href*="naver"], a[href*="kakao"]')).toHaveLength(0);
      unmount();
    }
  });
});
