// 1단계 예약 여정 (티켓 #107) — API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
import { screen, within } from "@testing-library/react";
import { DEMO_CODE } from "../../mock";
import { onboard, toBook } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");

describe("예약 신청 → 승인", () => {
  it("찬 시간 · 지난 시간은 고를 수 없다", async () => {
    const { user, store } = renderApp({ now: MON_1400_KST });
    store.set("booking.others", [{ date: "2026-12-15", time: "11:00" }]);

    await onboard(user);
    await toBook(user);

    // 처음에는 날짜가 골라져 있지 않아 시간 칸이 없다
    const dateGroup = await screen.findByRole("group", { name: "날짜" });
    expect(screen.queryByRole("group", { name: "시간" })).not.toBeInTheDocument();

    // 오늘: 지금(14:00)부터 20분 안 · 지난 시간은 막힘
    await user.click(within(dateGroup).getByRole("button", { name: /12월 14일/ }));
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

  it("연결 전에 예약 화면(/book)으로 바로 오면: 시간을 고른 뒤 앱 연결 — 틀린 인증번호는 안내하고, 정해 둔 번호로 통과한 뒤 동의 · 신청하면 홈에 '예약 확인 중'이 보인다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST, path: "/book" });
    await pickTomorrow1100(user);

    expect(await screen.findByRole("heading", { level: 1, name: "앱 연결" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    // 하이픈 없이 넣어도 보낸 번호는 010-1234-5678 꼴로 보인다 (QA 12)
    expect(await screen.findByText("010-1234-5678 번호로 인증번호를 보냈어요.")).toBeInTheDocument();

    const code = await screen.findByRole("textbox", { name: "인증번호 6자리" });
    await user.type(code, "000000");
    await user.click(screen.getByRole("button", { name: "확인" }));
    expect(await screen.findByText(/인증번호가 맞지 않아요/)).toBeInTheDocument();
    expect(code).toHaveAttribute("aria-invalid", "true");
    expect(await api.link.status()).toEqual({ linked: false });

    await user.clear(code);
    await user.type(code, DEMO_CODE);
    await user.click(screen.getByRole("button", { name: "확인" }));

    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    await user.click(screen.getByRole("checkbox", { name: "필수 항목만 모두 동의" }));
    await user.click(screen.getByRole("button", { name: "동의하고 시작" }));

    expect(await screen.findByRole("heading", { level: 1, name: "예약 확인" })).toBeInTheDocument();
    expect(screen.getByText("12월 15일 (화) 11:00")).toBeInTheDocument();
    expect(screen.getByText("김지수 · 010-1234-5678")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "예약 신청" }));

    const hero = await screen.findByTestId("stage-pending");
    expect(within(hero).getByRole("heading", { level: 1, name: "예약 확인 중" })).toBeInTheDocument();
    expect(hero).toHaveTextContent("12월 15일 (화) · 첫 상담");
    const [b] = await api.booking.mine();
    expect(b).toMatchObject({ date: "2026-12-15", time: "11:00", status: "승인 대기", name: "김지수", phone: "010-1234-5678" });
  });
});

describe("예약 확인 화면", () => {
  it("고른 사이에 시간이 차면 안내하고 다시 고르게 한다", async () => {
    const { user, store } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);
    await demo(user, "거절");
    await screen.findByTestId("stage-ended");
    await toBook(user);
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 14일/ }));
    await user.click(within(await screen.findByRole("group", { name: "시간" })).getByRole("button", { name: "16:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await screen.findByRole("button", { name: "예약 신청" });

    store.set("booking.others", [{ date: "2026-12-14", time: "16:00" }]); // 다른 고객이 먼저 잡음
    await user.click(screen.getByRole("button", { name: "예약 신청" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("그 시간은 이미 마감됐어요");
    await user.click(screen.getByRole("link", { name: "시간 다시 고르기" }));
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 14일/ })); // 시간이 찬 경우엔 날짜를 다시 고른다
    expect(within(await screen.findByRole("group", { name: "시간" })).getByRole("button", { name: /16:00/ })).toBeDisabled();
  });
});

describe("시연 페이지의 예약 승인 결과", () => {
  it("확정 → 홈은 '상담까지 1일'(알림 카드는 두지 않는다), 내 정보 예약 카드는 '예약이 확정됐어요'", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);

    await demo(user, "예약 확정");
    expect(await screen.findByRole("heading", { level: 1, name: "상담까지 1일" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "알림" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "바꾸기 · 취소" }));
    const card = await screen.findByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "예약이 확정됐어요" })).toBeInTheDocument();
  });

  it("시간 제안 → 홈에 제안 안내 한 줄, [바꾸기 · 취소] → 제안 카드에서 [제안 시간으로 확정]을 누르면 확정", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);

    await demo(user, "시간 제안");
    expect(await within(screen.getByTestId("stage-pending")).findByText(/한약사가 위 시간을 제안했어요/)).toBeInTheDocument();
    // 큰 시각은 제안받은 시간, 신청한 시각은 안내 한 줄에만 (QA 2)
    const pending = screen.getByTestId("stage-pending");
    expect(pending.querySelector(".stage-when")).toHaveTextContent(/^11:30$/);
    expect(pending).toHaveTextContent("제안 · 12월 15일 (화) · 첫 상담 · 현대백화점 판교점");
    expect(pending).toHaveTextContent("(신청: 12월 15일 (화) 11:00)");
    expect(pending).toHaveTextContent("‘바꾸기 · 취소’에서 이 시간으로 확정하거나 다른 시간을 골라 주세요");
    await user.click(screen.getByRole("link", { name: "바꾸기 · 취소" }));
    const card = await screen.findByTestId("booking-card");
    expect(within(card).getByRole("heading", { name: "한약사가 다른 시간을 제안했어요" })).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "이 시간으로 확정" }));
    expect(await within(screen.getByTestId("booking-card")).findByRole("heading", { name: "예약이 확정됐어요" })).toBeInTheDocument();
    expect((await api.booking.mine())[0]).toMatchObject({ date: "2026-12-15", time: "11:30", status: "확정" });
    await user.click(within(screen.getByRole("navigation", { name: "주 메뉴" })).getByRole("link", { name: "홈" }));
    const hero = await screen.findByTestId("stage-approved");
    expect(hero).toHaveTextContent("11:30");
  });

  it("시간 제안 → [다른 시간 고르기]로 다른 시간을 고르면 다시 승인 대기", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);
    await demo(user, "시간 제안");
    await user.click(await screen.findByRole("link", { name: "바꾸기 · 취소" }));

    await user.click(await within(await screen.findByTestId("booking-card")).findByRole("link", { name: "다른 시간 고르기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "예약 시간 바꾸기" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 16일/ }));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "15:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));

    expect(await screen.findByRole("heading", { level: 1, name: "바꿀 시간 확인" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "이 시간으로 바꾸기" }));

    const hero = await screen.findByTestId("stage-pending");
    expect(hero).toHaveTextContent("15:00");
    expect(hero).toHaveTextContent("12월 16일 (수) · 첫 상담");
    const mine = await api.booking.mine();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ date: "2026-12-16", time: "15:00", status: "승인 대기" });
    expect(mine[0].proposed).toBeUndefined();
  });

  it("거절 → 예약 없는 홈 '아직 예약이 없어요' 아래 까닭(사유), '상담 예약하기'로 다시 고르면 연결 없이 확인으로 간다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await requestTomorrow1100(user);

    await demo(user, "거절");
    expect(await screen.findByTestId("stage-ended")).toHaveTextContent("12월 15일 (화) 11:00 예약은 상담이 어려워요 · 그날은 예약이 꽉 찼어요.");
    expect(screen.getByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByTestId("booking-card")).not.toBeInTheDocument();
    await toBook(user);

    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 14일/ }));
    await user.click(within(await screen.findByRole("group", { name: "시간" })).getByRole("button", { name: "16:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(await screen.findByRole("button", { name: "예약 신청" }));
    expect(await screen.findByTestId("stage-pending")).toHaveTextContent("16:00");
    expect((await api.booking.mine()).map((b) => b.status)).toEqual(["거절", "승인 대기"]);
  });

  it("승인 대기 예약이 없으면 시연 페이지가 그렇다고 알려 준다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await screen.findByTestId("start");
    await demo(user, "예약 확정");
    expect(await screen.findByText("승인 대기 예약이 없어요")).toBeInTheDocument();
  });
});

type User = ReturnType<typeof renderApp>["user"];

/** 시연 페이지(옆에 그린 조작 묶음)의 예약 승인 단추를 누른다 */
async function demo(user: User, label: "예약 확정" | "시간 제안" | "거절") {
  await user.click(within(screen.getByRole("group", { name: "예약 승인" })).getByRole("button", { name: label }));
}

/** 앱 시작 → 연결 → 동의 → 날짜 · 시간 → 내일 11:00 신청까지 (홈 '예약 확인 중') */
async function requestTomorrow1100(user: User) {
  await onboard(user);
  await toBook(user);
  await pickTomorrow1100(user);
  await user.click(await screen.findByRole("button", { name: "예약 신청" }));
  await screen.findByTestId("stage-pending");
}

/** 예약 화면에서 내일 11:00을 고르고 [다음] */
async function pickTomorrow1100(user: User) {
  await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
  await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" }));
  await user.click(screen.getByRole("button", { name: "다음" }));
}
