// 복약 중 홈 여정 (티켓 #113) — 시연 페이지 '수령 완료' → 홈이 복약 중으로 바뀐다 → 날짜를 넘기면 n일째 · 다음 점검이 바뀐다.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { NAVER_BOOKING_URL } from "../../config";
import { renderOldCourse as renderApp } from "../../test/oldCourse";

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
    // 원문 kq-hi: '맞춤 한약 탕 · 14일치 중 8일째'
    expect(within(home).getByText("김지수 님, 오늘 몸은 어떠세요?")).toBeInTheDocument();
    expect(within(home).getByText("맞춤 한약 탕 · 14일치 중 8일째")).toBeInTheDocument();
    const progress = within(home).getByRole("region", { name: "복용 진행" });
    expect(within(progress).getByText("8일째")).toBeInTheDocument();
    expect(within(progress).getByText("14일 중")).toBeInTheDocument();
    expect(within(progress).getByText(/다음 점검까지 13일/)).toBeInTheDocument();
    // 점검 날 칩: 3 · 7 · 21일째
    const chips = within(progress).getByRole("list", { name: "점검 날" });
    expect(within(chips).getAllByRole("listitem").map((li) => li.textContent)).toEqual([expect.stringContaining("3일"), expect.stringContaining("7일"), expect.stringContaining("21일")]);
    // 맨 위 119 띠는 뺀다 (사용자 결정 2026-12-21)
    expect(within(home).queryByText(/숨이 차거나 입술/)).toBeNull();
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
    // 원문 ap73-kq: 머리 '오늘 복약 | 식후 30분 · 조제 기록대로', 줄은 '아침 / 탕약 1봉 · 시간' (지난 시간 · 다음 표시 없음)
    expect(within(today).getByText(/· 조제 기록대로$/)).toBeInTheDocument();
    expect(within(today).getByText("아침")).toBeInTheDocument();
    expect(within(today).queryByText("지난 시간")).not.toBeInTheDocument();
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

  it("지금 컨디션 남기기(1분) · 글자 크게 보기 · 작은 칸 한약사 질문 · 다음 상담(네이버 예약) — 원문 g5-main · g5-t", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-14" });
    const home = await screen.findByTestId("course-home");
    const cond = within(home).getByRole("link", { name: /지금 컨디션 남기기/ });
    expect(cond).toHaveAttribute("href", "/condition");
    expect(cond).toHaveTextContent("언제든 · 1분");
    expect(within(home).getByRole("button", { name: "글자 크게 보기" })).toHaveAttribute("aria-pressed", "false");
    expect(within(home).getByRole("link", { name: /^한약사 질문\s*2시간 안에$/ })).toHaveAttribute("href", "/consult");
    // 원문의 '오늘의 점검' 카드 · 다음 상담 큰 카드는 없다
    expect(screen.queryByTestId("next-consult")).not.toBeInTheDocument();
    const next = within(home).getByRole("link", { name: /^다음 상담\s*네이버 예약$/ });
    expect(next).toHaveAttribute("href", NAVER_BOOKING_URL); // 다음 상담도 네이버 예약에서 (ADR 0003)
    expect(next).toHaveAttribute("target", "_blank");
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
  it("홈에서 '글자 크게 보기'를 누르면 저장되어 내 정보에서도 켜져 있다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    const home = await screen.findByTestId("course-home");
    await user.click(within(home).getByRole("button", { name: "글자 크게 보기" }));
    expect(within(home).getByRole("button", { name: "글자 크게 보기" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-text-size", "large");

    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "내 정보" }));
    expect(await screen.findByRole("checkbox", { name: /글자 크게 보기/ })).toBeChecked();
    document.documentElement.removeAttribute("data-text-size");
  });
});

describe("복약 중 홈 — 원문 짜임 (원문 :46855-46906)", () => {
  it("다 드신 뒤: 고리 '다 드셨어요 · 14일치', 오늘 복약 대신 '복약이 끝났어요 · 다 드신 지 n일째', 컨디션 단추는 보조", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-11-25" }); // 20일째 = 다 드신 지 6일째
    const home = await screen.findByTestId("course-home");
    const progress = within(home).getByRole("region", { name: "복용 진행" });
    expect(within(progress).getByText("다 드셨어요")).toBeInTheDocument();
    expect(within(progress).getByText("14일치")).toBeInTheDocument();
    expect(within(home).getByText("복약이 끝났어요 · 다 드신 지 6일째")).toBeInTheDocument();
    expect(within(home).getByText("맞춤 한약 탕 · 14일치")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "오늘 복약" })).not.toBeInTheDocument();
    expect(within(home).getByRole("link", { name: /지금 컨디션 남기기/ })).toHaveClass("ui-btn--secondary");
  });

  it("복용 중에는 컨디션 단추가 주 단추다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    const home = await screen.findByTestId("course-home");
    expect(within(home).getByRole("link", { name: /지금 컨디션 남기기/ })).toHaveClass("ui-btn--primary");
  });

  it("점검 날에는 그 칩이 [오늘의 점검] 링크다 — 따로 '오늘의 점검' 카드는 없다 (원문 kqDay)", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-12" }); // 3일째
    const progress = within(await screen.findByTestId("course-home")).getByRole("region", { name: "복용 진행" });
    const chip = within(progress).getByRole("link", { name: "3일째 · 첫 반응 · 오늘의 점검 시작" });
    expect(chip).toHaveAttribute("href", "/check-in");
    expect(chip).toHaveAttribute("data-testid", "today-check");
    expect(within(progress).getAllByRole("link")).toHaveLength(1);
    expect(within(progress).getByText("오늘은 점검 날이에요")).toBeInTheDocument();
  });

  it("날짜 띠: '오늘' 표는 위치 비율만큼 당겨 띠 안에 둔다 — 마지막 점검 날 뒤(100%)면 오른쪽 끝 맞춤 · 7일마다 눈금", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "2", receivedOn: "2026-12-04" }); // 11일째 — 마지막 점검 9일째 뒤
    const home = await screen.findByTestId("course-home");
    const tag = within(home).getByText("오늘", { selector: ".course-band-today" });
    expect(tag.style.left).toBe("100%");
    expect(tag.style.transform).toBe("translateX(-100%)");
    expect(within(home).getByText("7일", { selector: ".course-band-ticks span" })).toBeInTheDocument();
  });

  it("답이 온 질문이 있으면 작은 칸 '답변 n개'와 최근 답변 한 줄(그 질문 화면으로)", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    await screen.findByTestId("course-home");
    const q = await api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
    await user.click(screen.getByTestId("demo-answer"));
    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "상담" }));
    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "홈" }));
    const home = await screen.findByTestId("course-home");
    expect(await within(home).findByRole("link", { name: /^한약사 질문\s*답변 1개$/ })).toBeInTheDocument();
    expect(within(home).getByRole("link", { name: /^최근 답변\s*커피 마셔도 되나요\?$/ })).toHaveAttribute("href", `/consult/asked/${q.id}`);
  });
});
