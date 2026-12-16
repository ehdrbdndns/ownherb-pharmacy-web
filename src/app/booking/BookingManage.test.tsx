// 예약 대상 · 바꾸기 · 취소 · 내 정보 · 글자 크게 보기 (티켓 #108) — API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
// #123: 2단계 홈에는 예약 카드가 없고 '바꾸기 · 취소' 링크가 내 정보의 예약 카드로 보낸다.
import { act, screen, within } from "@testing-library/react";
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

    // 홈 인사는 예약자(이민수)가 아니라 앱을 연결한 사람 (QA 6)
    expect((await screen.findByTestId("stage-pending")).querySelector(".stage-name")).toHaveTextContent(/^김지수 님$/);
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

describe("예약 확인 화면 작은 고침 (QA 3 · 12)", () => {
  it("대상을 바꾸면 앞 대상의 안내가 지워진다", async () => {
    const { user } = await linkedApp("/book/confirm?date=2026-12-15&time=11:00");
    await screen.findByRole("heading", { level: 1, name: "예약 확인" });
    await user.click(screen.getByRole("button", { name: "다른 분이 방문" }));
    await user.click(screen.getByRole("button", { name: "예약 신청" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("방문하실 분 이름을 두 글자 이상 넣어 주세요");
    await user.click(screen.getByRole("button", { name: "휴대폰 없는 아이" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("'다른 분' · '아이'를 아직 안 넣었으면 예약자 칸에 입력 칸 이름 대신 줄표(—)", async () => {
    const { user } = await linkedApp("/book/confirm?date=2026-12-15&time=11:00");
    await screen.findByRole("heading", { level: 1, name: "예약 확인" });
    const booker = () => screen.getByText("예약자").nextElementSibling;
    await user.click(screen.getByRole("button", { name: "다른 분이 방문" }));
    expect(booker()).toHaveTextContent(/^—$/);
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 이름" }), "이민수");
    expect(booker()).toHaveTextContent(/^이민수 · —$/);
    await user.click(screen.getByRole("button", { name: "휴대폰 없는 아이" }));
    expect(booker()).toHaveTextContent(/^— · 010-1234-5678 \(보호자 휴대폰\)$/);
  });
});

describe("이미 본인 예약이 있을 때 /book (QA 5)", () => {
  it("맨 위에 '본인 예약이 이미 있어요' + 내 정보 링크, 아이 · 다른 분은 그대로 예약할 수 있다", async () => {
    const app = await linkedApp();
    await act(async () => void (await app.api.booking.request({ date: "2026-12-15", time: "11:00" })));
    await reload(app);
    await screen.findByTestId("stage-pending");
    await app.user.click(within(screen.getByRole("navigation", { name: "주 메뉴" })).getByRole("link", { name: "내 정보" }));
    await app.user.click(await screen.findByRole("link", { name: "상담 예약하기" }));
    const note = await screen.findByTestId("book-self-booked");
    expect(note).toHaveTextContent("본인 예약이 이미 있어요");
    expect(within(note).getByRole("link", { name: "내 정보" })).toHaveAttribute("href", "/me");

    // 아이 예약은 그대로 신청된다
    await app.user.click(within(screen.getByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 16일/ }));
    await app.user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "12:00" }));
    await app.user.click(screen.getByRole("button", { name: "다음" }));
    await app.user.click(await screen.findByRole("button", { name: "휴대폰 없는 아이" }));
    await app.user.type(screen.getByRole("textbox", { name: "아이 이름" }), "김하준");
    await app.user.click(screen.getByRole("button", { name: "예약 신청" }));
    await screen.findByTestId("stage-home");
    expect(await app.api.booking.mine()).toHaveLength(2);
  });

  it("본인으로 또 신청하면 '이미 진행 중인 예약이 있어요' ('이 분은' 없이)", async () => {
    const app = await linkedApp("/book/confirm?date=2026-12-16&time=12:00");
    await act(async () => void (await app.api.booking.request({ date: "2026-12-15", time: "11:00" })));
    await app.user.click(await screen.findByRole("button", { name: "예약 신청" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/^이미 진행 중인 예약이 있어요$/);
  });

  it("본인 예약이 없으면 안내가 없다", async () => {
    await linkedApp("/book");
    await screen.findByRole("group", { name: "날짜" });
    expect(screen.queryByTestId("book-self-booked")).toBeNull();
  });
});

describe("거절 뒤 취소하면 옛 까닭이 다시 보이지 않는다 (QA 1)", () => {
  it("거절 → 새로 신청 → 취소 → 예약 없는 홈에 거절 까닭이 없다", async () => {
    const app = await linkedApp();
    await act(async () => {
      await app.api.booking.request({ date: "2026-12-15", time: "11:00" });
      app.demo.declineBooking();
      const again = await app.api.booking.request({ date: "2026-12-16", time: "12:00" });
      await app.api.booking.cancel(again.id);
    });
    await reload(app);
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByTestId("stage-ended")).toBeNull();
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
    expect(within(card).getByText("예약 4시간 전까지만 바꿀 수 있어요")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "예약 취소" })).toBeEnabled();
  });

  it("[예약 취소] → 이유 고르기 → 취소하면 끝난 예약에 남고, 탭 넷 그대로 · 홈은 예약 없는 홈", async () => {
    const app = await linkedApp();
    const { user, api } = app;
    await act(async () => void (await api.booking.request({ date: "2026-12-15", time: "11:00" })));
    await reload(app);
    await toManage(user);
    const card = await screen.findByTestId("booking-card");
    await user.click(within(card).getByRole("button", { name: "예약 취소" }));
    const box = within(card).getByRole("group", { name: "취소하는 이유 (선택)" });
    await user.click(within(box).getByRole("button", { name: "일정이 생겼어요" }));
    await user.click(within(card).getByRole("button", { name: "예약 취소하기" }));

    expect(await screen.findByText("다음 예약이 없어요")).toBeInTheDocument();
    expect(await api.booking.mine()).toMatchObject([{ status: "취소", cancelReason: "일정이 생겼어요" }]);
    const past = await screen.findByRole("region", { name: "끝난 예약" });
    expect(within(past).getByText(/12월 15일 \(화\) 11:00/)).toBeInTheDocument();
    expect(within(past).getByText(/취소/)).toBeInTheDocument();

    // 예약이 없어져도 탭 넷은 그대로 — 홈은 예약 없는 홈 (#124)
    const nav = screen.getByRole("navigation", { name: "주 메뉴" });
    await user.click(within(nav).getByRole("link", { name: "홈" }));
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByTestId("stage-ended")).toBeNull();
  });
});

describe("내 정보", () => {
  it("다음 예약 · 끝난 예약 목록과 연결 정보가 보인다", async () => {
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
    const past = screen.getByRole("region", { name: "끝난 예약" });
    expect(within(past).getByText(/12월 16일 \(수\) 12:00/)).toBeInTheDocument();
    expect(within(past).getByText(/김하준 \(아이\)/)).toBeInTheDocument();
    expect(screen.getByText("김지수 · 010-1234-5678")).toBeInTheDocument();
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
