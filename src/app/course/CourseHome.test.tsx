// 복약 중 홈 여정 (티켓 #113) — 시연 페이지 '수령 완료' → 홈이 복약 중으로 바뀐다 → 날짜를 넘기면 n일째 · 다음 점검이 바뀐다.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");


/** 시연 페이지 '수령 완료' 묶음에서 고르고 누른다 */
async function completePickup(user: ReturnType<typeof renderApp>["user"], opts: { days?: string; receivedOn?: string } = {}) {
  const group = screen.getByRole("group", { name: "수령 완료" });
  if (opts.days) {
    const days = within(group).getByLabelText("복용 일수");
    await user.clear(days);
    await user.type(days, opts.days);
  }
  if (opts.receivedOn) fireEvent.change(within(group).getByLabelText("수령일"), { target: { value: opts.receivedOn } });
  await user.click(within(group).getByRole("button", { name: "수령 완료" }));
}

describe("복약 중 홈", () => {
  it("수령 완료 전에는 탭 없는 온보딩 틀(앱 시작)이다", async () => {
    renderApp({ now: MON_1400_KST });
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(screen.queryByTestId("course-home")).not.toBeInTheDocument();
    expect(screen.queryByTestId("main-nav")).not.toBeInTheDocument();
  });

  it("수령 완료 뒤 홈이 복약 중으로 바뀌고, 처방 이름 없이 맞춤 한약 · n일째 · 다음 점검을 보인다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await screen.findByTestId("start");
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });

    const home = await screen.findByTestId("course-home");
    expect(screen.queryByTestId("booking-card")).not.toBeInTheDocument();
    // 화면 안 알림 카드('복약이 시작됐어요' · [확인했어요])는 없다 — 원문은 앱 밖 알림톡 (#123)
    expect(screen.queryByText("복약이 시작됐어요")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "알림" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "확인했어요" })).not.toBeInTheDocument();
    // 수령 완료 뒤(6단계)부터 탭
    expect(await screen.findByTestId("main-nav")).toBeInTheDocument();
    expect(within(home).getByText("김지수 님을 위한 맞춤 한약")).toBeInTheDocument();
    expect(within(home).getByText(/탕 · 14일치 중 8일째/)).toBeInTheDocument();
    const progress = within(home).getByRole("region", { name: "복용 진행" });
    expect(within(progress).getByText("8일째")).toBeInTheDocument();
    expect(within(progress).getByText("14일 가운데")).toBeInTheDocument();
    expect(within(progress).getByText(/다음 점검까지 13일/)).toBeInTheDocument();
    // 점검 날 칩: 3 · 7 · 21일째
    const chips = within(progress).getByRole("list", { name: "점검 날" });
    expect(within(chips).getAllByRole("listitem").map((li) => li.textContent)).toEqual([expect.stringContaining("3일"), expect.stringContaining("7일"), expect.stringContaining("21일")]);
    // 안전 안내가 맨 위
    expect(within(home).getByText(/숨이 차거나 입술/)).toBeInTheDocument();
  });

  it("오늘 복약은 시간표만 — 시간이 보이고 [먹었어요] · [건너뛰기]가 없다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });

    const today = await screen.findByRole("region", { name: "오늘 복약" });
    expect(within(today).getByText("08:00")).toBeInTheDocument();
    expect(within(today).getByText("18:30")).toBeInTheDocument();
    expect(within(today).getAllByText(/탕약 1봉/)).toHaveLength(2);
    expect(within(today).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /먹었어요|건너뛰기/ })).not.toBeInTheDocument();
    // 14:00이라 아침은 지난 시간, 저녁은 다음
    expect(within(today).getByText("지난 시간")).toBeInTheDocument();
    expect(within(today).getByText(/다음/)).toBeInTheDocument();
  });

  it("고객 화면 어디에도 처방 이름이 나오지 않는다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    const home = await screen.findByTestId("course-home");
    expect(home.textContent).not.toMatch(/귀비|보중익기|쌍화|처방/);
  });

  it("날짜를 넘기면 n일째와 다음 점검이 바뀐다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "30", receivedOn: "2026-12-07" }); // 오늘 8일째, 점검 3 · 7 · 15 · 30 · 37
    const progress = await screen.findByRole("region", { name: "복용 진행" });
    expect(within(progress).getByText("8일째")).toBeInTheDocument();
    expect(within(progress).getByText("다음 점검까지 7일")).toBeInTheDocument();

    await user.clear(screen.getByTestId("demo-days"));
    await user.type(screen.getByTestId("demo-days"), "7");
    await user.click(screen.getByTestId("demo-advance")); // 15일째 = 점검 날
    expect(await within(progress).findByText("15일째")).toBeInTheDocument();
    expect(within(progress).getByText("오늘은 점검 날이에요")).toBeInTheDocument();

    await user.clear(screen.getByTestId("demo-days"));
    await user.type(screen.getByTestId("demo-days"), "1");
    await user.click(screen.getByTestId("demo-advance")); // 16일째, 다음은 30일째
    expect(await within(progress).findByText("16일째")).toBeInTheDocument();
    expect(within(progress).getByText("다음 점검까지 14일")).toBeInTheDocument();
  });

  it("다음 상담 · 한약사 질문 · 지금 컨디션 남기기 자리가 있다 (뒤 티켓이 채운다)", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-14" });
    const home = await screen.findByTestId("course-home");
    expect(within(home).getByRole("link", { name: /지금 컨디션 남기기/ })).toHaveAttribute("href", "/condition");
    expect(within(home).getByRole("link", { name: /한약사에게 질문/ })).toHaveAttribute("href", "/consult");
    expect(within(home).getByRole("link", { name: /다음 상담 예약/ })).toHaveAttribute("href", "/book");
    // 수령일 = 오늘 = 1일째
    expect(within(home).getByText("1일째")).toBeInTheDocument();
  });

  it("수령일이 오늘보다 뒤면 만들지 않고 이유를 보인다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await screen.findByTestId("start");
    await completePickup(user, { receivedOn: "2026-12-20" });
    expect(await screen.findByTestId("demo-result")).toHaveTextContent("오늘보다 뒤");
    expect(screen.queryByTestId("course-home")).not.toBeInTheDocument();
  });

  it("'처음으로'를 누르면 앱 시작(탭 없음)으로 돌아온다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    await screen.findByTestId("course-home");
    await act(async () => {
      await user.click(screen.getByTestId("demo-reset"));
    });
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(screen.queryByTestId("main-nav")).not.toBeInTheDocument();
  });

  // #118 전체 여정: 홈에서 켠 글자 크게 보기가 내 정보 · 새로 고침에도 이어져야 한다 (내 정보 단추와 같은 설정)
  it("홈에서 '글자 크게 보기 켜기'를 누르면 저장되어 내 정보에서도 켜져 있다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    const home = await screen.findByTestId("course-home");
    await user.click(within(home).getByRole("button", { name: "글자 크게 보기 켜기" }));
    expect(document.documentElement).toHaveAttribute("data-text-size", "large");

    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "내 정보" }));
    expect(await screen.findByRole("checkbox", { name: /글자 크게 보기/ })).toBeChecked();
    document.documentElement.removeAttribute("data-text-size");
  });
});
