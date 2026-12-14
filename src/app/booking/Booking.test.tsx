// 1단계 예약 여정 (티켓 #107) — API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
import { screen, within } from "@testing-library/react";
import { DEMO_CODE } from "../../mock";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");

describe("예약 신청 → 승인", () => {
  it("찬 시간 · 지난 시간은 고를 수 없다", async () => {
    const { user, store } = renderApp({ now: MON_1400_KST });
    store.set("booking.others", [{ date: "2026-12-15", time: "11:00" }]);

    await user.click(await screen.findByRole("link", { name: "상담 예약하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약" })).toBeInTheDocument();

    // 오늘: 지금(14:00)부터 20분 안 · 지난 시간은 막힘
    const times = await screen.findByRole("group", { name: "시간" });
    expect(within(times).getByRole("button", { name: /13:30/ })).toBeDisabled();
    expect(within(times).getByRole("button", { name: /14:00/ })).toBeDisabled();
    expect(within(times).getByRole("button", { name: /14:30/ })).toBeEnabled();

    // 내일: 찬 시간은 막힘
    await user.click(within(screen.getByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
    const tomorrow = screen.getByRole("group", { name: "시간" });
    expect(within(tomorrow).getByRole("button", { name: /11:00/ })).toBeDisabled();
    expect(within(tomorrow).getByRole("button", { name: /11:00/ })).toHaveAccessibleName(/마감/);
    expect(within(tomorrow).getByRole("button", { name: /10:30/ })).toBeEnabled();
  });

  it("앱 연결: 틀린 인증번호는 안내하고, 정해 둔 번호로 통과한 뒤 신청하면 홈에 승인 대기가 보인다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await pickTomorrow1100(user);

    expect(await screen.findByRole("heading", { level: 1, name: "앱 연결" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));

    const code = await screen.findByRole("textbox", { name: "인증번호 6자리" });
    await user.type(code, "000000");
    await user.click(screen.getByRole("button", { name: "확인" }));
    expect(await screen.findByText(/인증번호가 맞지 않아요/)).toBeInTheDocument();
    expect(code).toHaveAttribute("aria-invalid", "true");
    expect(await api.link.status()).toEqual({ linked: false });

    await user.clear(code);
    await user.type(code, DEMO_CODE);
    await user.click(screen.getByRole("button", { name: "확인" }));

    expect(await screen.findByRole("heading", { level: 1, name: "예약 확인" })).toBeInTheDocument();
    expect(screen.getByText("12월 15일 (화) 11:00")).toBeInTheDocument();
    expect(screen.getByText("김지수 · 010-1234-5678")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "예약 신청" }));

    const card = await screen.findByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "한약사 승인 대기" })).toBeInTheDocument();
    expect(within(card).getByText("12월 15일 (화) 11:00")).toBeInTheDocument();
    const [b] = await api.booking.mine();
    expect(b).toMatchObject({ date: "2026-12-15", time: "11:00", status: "승인 대기", name: "김지수", phone: "010-1234-5678" });
  });
});

describe("예약 확인 화면", () => {
  it("고른 사이에 시간이 차면 안내하고 다시 고르게 한다", async () => {
    const { user, store } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);
    await demo(user, "거절");
    await user.click(await within(await screen.findByTestId("booking-card")).findByRole("link", { name: "다른 시간으로 예약하기" }));
    await user.click(within(await screen.findByRole("group", { name: "시간" })).getByRole("button", { name: "16:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await screen.findByRole("button", { name: "예약 신청" });

    store.set("booking.others", [{ date: "2026-12-14", time: "16:00" }]); // 다른 고객이 먼저 잡음
    await user.click(screen.getByRole("button", { name: "예약 신청" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("그 시간은 이미 찼어요");
    await user.click(screen.getByRole("link", { name: "시간 다시 고르기" }));
    expect(within(await screen.findByRole("group", { name: "시간" })).getByRole("button", { name: /16:00/ })).toBeDisabled();
  });
});

describe("시연 판의 예약 승인 결과", () => {
  it("확정 → 알림 카드와 홈 '예약이 확정됐어요'", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);

    await demo(user, "예약 확정");
    const notices = await screen.findByRole("region", { name: "알림" });
    expect(within(notices).getByRole("heading", { name: /예약이 확정됐어요/ })).toBeInTheDocument();
    expect(within(notices).getByText(/12월 15일 \(화\) 11:00 · 예약번호/)).toBeInTheDocument();
    const card = screen.getByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "예약이 확정됐어요" })).toBeInTheDocument();

    // 알림 카드는 [확인했어요]로 닫는다
    await user.click(within(notices).getByRole("button", { name: "확인했어요" }));
    expect(screen.queryByRole("region", { name: "알림" })).not.toBeInTheDocument();
    expect(within(screen.getByTestId("booking-card")).getByRole("heading", { name: "예약이 확정됐어요" })).toBeInTheDocument();
  });

  it("시간 제안 → 알림 카드와 홈 제안 카드, [제안 시간으로 확정]을 누르면 확정", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);

    await demo(user, "시간 제안");
    const notices = await screen.findByRole("region", { name: "알림" });
    expect(within(notices).getByRole("heading", { name: /한약사가 다른 시간을 제안했어요/ })).toBeInTheDocument();
    const card = screen.getByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "한약사가 다른 시간을 제안했어요" })).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "12월 15일 (화) 11:30로 확정" }));
    expect(await within(screen.getByTestId("booking-card")).findByRole("heading", { name: "예약이 확정됐어요" })).toBeInTheDocument();
    expect((await api.booking.mine())[0]).toMatchObject({ date: "2026-12-15", time: "11:30", status: "확정" });
  });

  it("시간 제안 → [다른 시간 고르기]로 다른 시간을 고르면 다시 승인 대기", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);
    await demo(user, "시간 제안");

    await user.click(await within(await screen.findByTestId("booking-card")).findByRole("link", { name: "다른 시간 고르기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "예약 시간 바꾸기" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 16일/ }));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "15:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));

    expect(await screen.findByRole("heading", { level: 1, name: "바꿀 시간 확인" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "이 시간으로 바꾸기" }));

    const card = await screen.findByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "한약사 승인 대기" })).toBeInTheDocument();
    expect(within(card).getByText("12월 16일 (수) 15:00")).toBeInTheDocument();
    const mine = await api.booking.mine();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ date: "2026-12-16", time: "15:00", status: "승인 대기" });
    expect(mine[0].proposed).toBeUndefined();
  });

  it("거절 → 알림 카드와 홈 '예약이 어려워요'(사유), 다시 예약하면 연결 없이 확인으로 간다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);

    await demo(user, "거절");
    const notices = await screen.findByRole("region", { name: "알림" });
    expect(within(notices).getByRole("heading", { name: /예약이 어려워요/ })).toBeInTheDocument();
    const card = screen.getByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "예약이 어려워요" })).toBeInTheDocument();
    expect(within(card).getByText("그 시간에는 상담이 어려워요")).toBeInTheDocument();

    await user.click(within(card).getByRole("link", { name: "다른 시간으로 예약하기" }));
    await user.click(within(await screen.findByRole("group", { name: "시간" })).getByRole("button", { name: "16:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(await screen.findByRole("button", { name: "예약 신청" }));
    expect(within(await screen.findByTestId("booking-card")).getByRole("heading", { name: "한약사 승인 대기" })).toBeInTheDocument();
    expect((await api.booking.mine()).map((b) => b.status)).toEqual(["거절", "승인 대기"]);
  });

  it("승인 대기 예약이 없으면 시연 판이 그렇다고 알려 준다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await demo(user, "예약 확정");
    expect(await screen.findByText("승인 대기 예약이 없어요")).toBeInTheDocument();
  });
});

type User = ReturnType<typeof renderApp>["user"];

/** 시연 판을 펼쳐(접혀 있으면) 예약 승인 단추를 누른다 */
async function demo(user: User, label: "예약 확정" | "시간 제안" | "거절") {
  const toggle = screen.getByRole("button", { name: "시연 판" });
  if (toggle.getAttribute("aria-expanded") !== "true") await user.click(toggle);
  await user.click(within(screen.getByRole("group", { name: "예약 승인" })).getByRole("button", { name: label }));
}

/** 내일 11:00을 골라 연결하고 신청까지 (홈 '한약사 승인 대기') */
async function requestTomorrow1100(user: User) {
  await pickTomorrow1100(user);
  await user.type(await screen.findByRole("textbox", { name: "이름" }), "김지수");
  await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "010-1234-5678");
  await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
  await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), DEMO_CODE);
  await user.click(screen.getByRole("button", { name: "확인" }));
  await user.click(await screen.findByRole("button", { name: "예약 신청" }));
  await within(await screen.findByTestId("booking-card")).findByRole("heading", { name: "한약사 승인 대기" });
}

async function pickTomorrow1100(user: User) {
  await user.click(await screen.findByRole("link", { name: "상담 예약하기" }));
  await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
  await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" }));
  await user.click(screen.getByRole("button", { name: "다음" }));
}
