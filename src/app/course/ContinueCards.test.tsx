// 이어서 받기 · 보류 카드 · 복약 끝난 홈 · 자녀 띠 여정 (티켓 #117) — 시연 페이지로 상황을 만들고 홈에서 보이는 글로 확인한다.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { setTextSize } from "../../design/textSize";
import { NAVER_BOOKING_URL } from "../../config";
import { linkedMock } from "../../test/onboard";
import { renderOldCourse as renderApp } from "../../test/oldCourse";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");

type App = ReturnType<typeof renderApp>;


/** 시연 페이지 '수령 완료' (14일치 기본). 수령일로 오늘이 며칠째인지 정한다: 2026-12-14 − 수령일 + 1 */
async function pickup(user: App["user"], opts: { days?: string; receivedOn: string; child?: string }) {
  const group = screen.getByRole("group", { name: "수령 완료" });
  const days = within(group).getByLabelText("복용 일수");
  await user.clear(days);
  await user.type(days, opts.days ?? "14");
  fireEvent.change(within(group).getByLabelText("수령일"), { target: { value: opts.receivedOn } });
  if (opts.child) await user.type(within(group).getByLabelText(/아이 이름/), opts.child);
  await user.click(within(group).getByRole("button", { name: "수령 완료" }));
  return screen.findByTestId("course-home");
}

afterEach(() => setTextSize("normal"));

describe("이어서 받기 카드 — 노출 기간", () => {
  it("끝나기 4일 전(10일째)에는 보이지 않고, 3일 전(11일째)부터 '약이 3일 뒤에 끝나요'로 보인다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-05" }); // 10일째
    expect(screen.queryByTestId("continue-card")).not.toBeInTheDocument();

    await user.clear(screen.getByTestId("demo-days"));
    await user.type(screen.getByTestId("demo-days"), "1");
    await user.click(screen.getByTestId("demo-advance")); // 11일째
    const card = await screen.findByTestId("continue-card");
    expect(within(card).getByText("약이 3일 뒤에 끝나요")).toBeInTheDocument();
  });

  it("마지막 날은 '오늘 약이 끝나요', 다 드신 뒤에는 홈과 같은 '다 드신 뒤 n일'", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-01" }); // 14일째
    expect(within(await screen.findByTestId("continue-card")).getByText("오늘 약이 끝나요")).toBeInTheDocument();

    await user.click(screen.getByTestId("demo-advance")); // 15일째
    await screen.findAllByText(/다 드신 뒤 1일/);
    const card = screen.getByTestId("continue-card");
    expect(within(card).getByText("다 드신 뒤 1일")).toBeInTheDocument();
    // 홈의 끝난 줄은 원문 글 그대로 '다 드신 지 n일째' (원문 f3-end, 사용자 결정 2026-12-21 원문 홈과 맞추기)
    expect(screen.getByText("복약이 끝났어요 · 다 드신 지 1일째")).toBeInTheDocument();
  });

  it("다 드신 뒤에는 광고 수신 칸에 '다 드시기 전에'가 없다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-11-30" }); // 15일째 = 다 드신 뒤 1일
    const card = await screen.findByTestId("continue-card");
    expect(within(card).getByText(/^앱 알림으로 안내받기/)).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "받을게요" }));
    expect(await within(card).findByText(/^앱 알림으로 이어 받는 방법을 보내 드려요/)).toBeInTheDocument();
    expect(within(card).queryByText(/다 드시기 전에/)).not.toBeInTheDocument();
  });

  it("다 드신 뒤 14일(28일째)까지 보이고 15일(29일째)부터 사라진다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-11-17" }); // 28일째
    expect(within(await screen.findByTestId("continue-card")).getByText("다 드신 뒤 14일")).toBeInTheDocument();

    await user.click(screen.getByTestId("demo-advance")); // 29일째
    await screen.findByText("복약이 끝났어요 · 다 드신 지 15일째");
    expect(screen.queryByTestId("continue-card")).not.toBeInTheDocument();
  });
});

describe("이어서 받기 카드 — 예약 · 광고 수신", () => {
  it("[맞춤 한약 이어서 받기]는 네이버 예약을 새 탭으로 연다 (ADR 0003)", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-04" });
    const card = await screen.findByTestId("continue-card");
    const link = within(card).getByRole("link", { name: /맞춤 한약 이어서 받기/ });
    expect(link).toHaveAttribute("href", NAVER_BOOKING_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("광고 수신은 처음에 묻고(선택 · 기본은 안 받음), [받을게요]를 고르면 저장되고 다시 묻지 않는다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-04" });
    const card = await screen.findByTestId("continue-card");
    expect(await api.course.continueMarketing()).toBe("unset");
    expect(within(card).getByText(/광고 · 선택/)).toBeInTheDocument();
    expect(within(card).getByText(/동의하지 않아도 이어 받기는 그대로/)).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "받을게요" }));
    expect(await within(card).findByText(/'내 정보'에서 언제든 끌 수 있어요/)).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "받을게요" })).not.toBeInTheDocument();
    expect(await api.course.continueMarketing()).toBe("agree");
  });

  it("[괜찮아요]를 고르면 더 묻지 않고, 이어서 받기는 그대로 쓸 수 있다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-04" });
    const card = await screen.findByTestId("continue-card");
    await user.click(within(card).getByRole("button", { name: "괜찮아요" }));
    await act(async () => {});
    expect(within(card).queryByRole("button", { name: "괜찮아요" })).not.toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /맞춤 한약 이어서 받기/ })).toBeInTheDocument();
    expect(await api.course.continueMarketing()).toBe("decline");
  });
});

describe("조제 보류 · 진료 뒤 재방문 카드", () => {
  async function demoButton(user: App["user"], name: string) {
    await user.click(within(screen.getByRole("group", { name: "조제 보류 · 진료 뒤 재방문" })).getByRole("button", { name }));
  }

  it("예약 없는 홈(복약 문서 전)에는 보류 카드가 뜨지 않는다 — 조제 보류 · 진료 뒤 재방문 모두", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: MON_1400_KST }) });
    await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
    await demoButton(user, "조제 보류");
    await act(async () => {});
    expect(screen.queryByTestId("hold-card")).not.toBeInTheDocument();
    await demoButton(user, "진료 뒤 재방문");
    await act(async () => {});
    expect(screen.queryByTestId("hold-card")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "상담 예약하기" })).toHaveAttribute("href", NAVER_BOOKING_URL);
  });

  it("복약 중 홈: 조제 보류면 '다음 약을 만들기 전에 확인이 필요해요' 카드가 뜬다 (지금 드시는 약이 아니라 다음 약 이야기)", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-07" });
    await demoButton(user, "조제 보류");
    const card = await within(await screen.findByTestId("course-home")).findByTestId("hold-card");
    expect(within(card).getByRole("heading", { name: "다음 약을 만들기 전에 확인이 필요해요" })).toBeInTheDocument();
    expect(within(card).getByText(/확인해야 하는 답이 3건/)).toBeInTheDocument();
    expect(within(card).queryByText(/진료 뒤에 다시 오세요/)).not.toBeInTheDocument();
    // 원문 단추 글 그대로 → 네이버 예약 (원문 :59887)
    expect(within(card).getByRole("link", { name: "다음 방문 예약하기 (네이버)" })).toHaveAttribute("href", NAVER_BOOKING_URL);
  });

  it("복약 중 홈: 진료 뒤 재방문이면 '진료 뒤에 다시 오세요' 카드가 뜬다 (보류 카드와 따로)", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-07" });
    await demoButton(user, "진료 뒤 재방문");
    const card = await within(await screen.findByTestId("course-home")).findByTestId("hold-card");
    expect(within(card).getByRole("heading", { name: "진료 뒤에 다시 오세요" })).toBeInTheDocument();
    expect(within(card).queryByText(/확인해야 하는 답/)).not.toBeInTheDocument();
    expect(within(card).getByText(/다음 약은 아직 만들지 않고/)).toBeInTheDocument();
    expect(within(card).queryByText(/오늘은 약을 만들지 않고/)).not.toBeInTheDocument();
  });

  it("복약 중 홈: 보류가 풀리면 카드가 사라진다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-07" });
    await demoButton(user, "조제 보류");
    await screen.findByTestId("hold-card");
    await demoButton(user, "보류 풀기");
    await act(async () => {});
    expect(screen.queryByTestId("hold-card")).not.toBeInTheDocument();
  });

  it("복약 중 홈에서도 보류 카드가 뜬다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await pickup(user, { receivedOn: "2026-12-07" });
    await demoButton(user, "진료 뒤 재방문");
    const home = await screen.findByTestId("course-home");
    expect(within(home).getByTestId("hold-card")).toBeInTheDocument();
  });
});

describe("복약 끝난 홈 · 자녀 띠", () => {
  it("다 드신 뒤에는 '복약이 끝났어요 · 다 드신 지 n일째'(원문 f3-end 한 줄)이고 오늘 복약 시간표는 없다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    const home = await pickup(user, { receivedOn: "2026-11-25" }); // 14일치, 20일째 = 다 드신 뒤 6일
    const ended = within(home).getByRole("region", { name: "복약이 끝났어요" });
    expect(within(ended).getByText("복약이 끝났어요 · 다 드신 지 6일째")).toBeInTheDocument();
    expect(within(home).queryByRole("region", { name: "오늘 복약" })).not.toBeInTheDocument();
  });

  it("복약 중에는 끝난 홈 안내가 없다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    const home = await pickup(user, { receivedOn: "2026-12-07" });
    expect(within(home).queryByRole("region", { name: "복약이 끝났어요" })).not.toBeInTheDocument();
    expect(within(home).getByRole("region", { name: "오늘 복약" })).toBeInTheDocument();
  });

  it("아이 계정이면 '자녀 ○○ 님의 기록이에요' 띠가 보인다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    const home = await pickup(user, { receivedOn: "2026-12-07", child: "서연" });
    expect(within(home).getByRole("note")).toHaveTextContent("자녀 서연 님의 기록이에요");
  });

  it("본인 계정이면 자녀 띠가 없다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    const home = await pickup(user, { receivedOn: "2026-12-07" });
    expect(within(home).queryByText(/자녀 .* 님의 기록이에요/)).not.toBeInTheDocument();
  });
});
