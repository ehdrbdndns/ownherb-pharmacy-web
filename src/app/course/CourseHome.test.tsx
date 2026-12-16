// 복약 중 홈 여정 (티켓 #113) — 시연 페이지 '수령 완료' → 홈이 복약 중으로 바뀐다 → 날짜를 넘기면 n일째 · 다음 점검이 바뀐다.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NAVER_BOOKING_URL } from "../../config";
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
    const next = within(home).getByRole("link", { name: "네이버 예약 열기" });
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

describe("복약 중 홈 — 넘침 · 칸 (QA)", () => {
  it("다 드신 뒤 고리는 작은 글자 모양(course-ring--after)으로 '다 드신 뒤 n일'을 고리 안에 넣는다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-11-25" }); // 20일째 = 다 드신 뒤 6일
    const progress = within(await screen.findByTestId("course-home")).getByRole("region", { name: "복용 진행" });
    const main = within(progress).getByText("다 드신 뒤 6일");
    expect(main.closest(".course-ring")).toHaveClass("course-ring--after");
    // 글자는 본문 크기(16px · 글자 크게 19.2px, 14px 이상)로 줄이고 고리 안 폭에서 낱말 단위로 줄바꿈
    const css = readFileSync(join(__dirname, "course.css"), "utf8");
    expect(css).toMatch(/\.course-ring--after \.course-ring-main \{\s*font-size: var\(--font-size-body\);/);
    expect(css).toMatch(/\.course-ring--after \.course-ring-text \{[^}]*word-break: keep-all;/);
  });

  it("복용 중 고리는 평소 모양이다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    const progress = within(await screen.findByTestId("course-home")).getByRole("region", { name: "복용 진행" });
    expect(within(progress).getByText("8일째").closest(".course-ring")).not.toHaveClass("course-ring--after");
  });

  it("'오늘' 알약은 위치 비율만큼 당겨 띠 안에 둔다 — 마지막 점검 날 뒤(100%)면 오른쪽 끝 맞춤", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "2", receivedOn: "2026-12-04" }); // 11일째 — 마지막 점검 9일째 뒤
    const tag = within(await screen.findByTestId("course-home")).getByText("오늘", { selector: ".course-strip-today" });
    expect(tag.style.left).toBe("100%");
    expect(tag.style.transform).toBe("translateX(-100%)");
  });

  it("[한약사에게 질문]은 혼자 한 줄을 다 쓰고(빈 오른쪽 반 없음), 다음 상담은 그 아래 카드 [네이버 예약 열기] (원문 :18755)", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user, { days: "14", receivedOn: "2026-12-07" });
    const home = await screen.findByTestId("course-home");
    const pair = within(home).getByRole("link", { name: "한약사에게 질문" }).parentElement!;
    expect(pair).toHaveClass("course-pair");
    expect(pair.children).toHaveLength(1);
    expect(pair.nextElementSibling).toHaveAttribute("data-testid", "next-consult");
    // 2열 고정(1fr 1fr)이 아니라 단추 수만큼 열 — 브라우저 배치는 jsdom이 못 재니 CSS 글로 확인
    const css = readFileSync(join(__dirname, "course.css"), "utf8");
    const rule = css.slice(css.indexOf(".course-pair {"), css.indexOf("}", css.indexOf(".course-pair {")));
    expect(rule).toMatch(/grid-auto-flow:\s*column/);
    expect(rule).not.toMatch(/grid-template-columns:\s*1fr 1fr/);
  });
});
