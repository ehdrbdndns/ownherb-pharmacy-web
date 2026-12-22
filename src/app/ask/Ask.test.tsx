// 한약사에게 묻기 여정 (티켓 #116) — 질문 보내기 → 보냄 화면 → 시연 페이지 답 → 상담 목록 '새 답' → 답 읽음, 목록이 남는다.
import { NAVER_BOOKING_URL } from "../../config";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderOldCourse as renderApp } from "../../test/oldCourse";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");

type User = ReturnType<typeof renderApp>["user"];


async function completePickup(user: User) {
  const group = screen.getByRole("group", { name: "수령 완료" });
  fireEvent.change(within(group).getByLabelText("수령일"), { target: { value: "2026-12-07" } });
  await user.click(within(group).getByRole("button", { name: "수령 완료" }));
}

async function demoAnswer(user: User) {
  await user.click(within(screen.getByRole("group", { name: "질문 답" })).getByRole("button", { name: "답 넣기" }));
}

/** 아래 탭 '상담' → [질문 남기기] → 분야 → 다음 → 글 → 보내기 */
async function sendQuestion(user: User, cat: string, text: string) {
  await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "상담" }));
  await user.click(await screen.findByRole("link", { name: "질문 남기기" }));
  await user.click(await screen.findByRole("button", { name: cat }));
  await user.click(screen.getByRole("button", { name: "다음" }));
  await user.type(screen.getByLabelText("질문 내용"), text);
  await user.click(screen.getByRole("button", { name: "질문 보내기" }));
}

describe("한약사에게 묻기", () => {
  it("앱 연결 전이면 탭이 없고, 상담 화면(/consult)으로 와도 예약 없음 · '상담 예약하기' 칸만 보인다", async () => {
    renderApp({ now: MON_1400_KST, path: "/consult" });
    expect(await screen.findByRole("heading", { name: "상담" })).toBeInTheDocument();
    expect(await screen.findByTestId("first-booking-none")).toHaveTextContent("아직 예약이 없어요");
    expect(screen.getByRole("link", { name: "상담 예약하기" })).toHaveAttribute("href", NAVER_BOOKING_URL);
    expect(screen.queryByTestId("main-nav")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "질문 남기기" })).not.toBeInTheDocument();
  });

  it("분야를 고르고 글을 적어야 보낼 수 있고, 보내면 '질문을 받았어요'와 답 시각을 보인다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "상담" }));
    await user.click(await screen.findByRole("link", { name: "질문 남기기" }));

    // 1/2 분야: 고르기 전에는 [다음]이 꺼져 있다. 119 안내가 맨 위
    expect(screen.getByText(/119/)).toBeInTheDocument();
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "복용 방법" }));
    expect(screen.getByRole("button", { name: "복용 방법" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "다음" }));

    // 2/2 질문 쓰기: 자주 묻는 문장을 누르면 칸이 채워진다. 비면 [질문 보내기]가 꺼져 있다
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "질문 보내기" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "데워서 먹어야 하나요?" }));
    expect(screen.getByLabelText("질문 내용")).toHaveValue("데워서 먹어야 하나요?");
    await user.click(screen.getByRole("button", { name: "질문 보내기" }));

    expect(await screen.findByRole("heading", { name: "질문을 받았어요" })).toBeInTheDocument();
    expect(screen.getByText(/16:00까지/)).toBeInTheDocument();
    expect(screen.queryByText(/사진/)).not.toBeInTheDocument();
    expect(await api.course.questions()).toHaveLength(1);
  });

  it("[이전]으로 분야를 바꿀 수 있고, 보낸 질문은 목록에 '답변 대기'로 남는다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "상담" }));
    await user.click(await screen.findByRole("link", { name: "질문 남기기" }));
    await user.click(screen.getByRole("button", { name: "복용 방법" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(screen.getByRole("button", { name: "이전" }));
    await user.click(screen.getByRole("button", { name: "생활 · 식사" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.type(screen.getByLabelText("질문 내용"), "커피 마셔도 되나요?");
    await user.click(screen.getByRole("button", { name: "질문 보내기" }));

    await user.click(await screen.findByRole("link", { name: "질문 목록 보기" }));
    const list = await screen.findByRole("list", { name: "보낸 질문" });
    const item = within(list).getByRole("listitem");
    expect(within(item).getByText("커피 마셔도 되나요?")).toBeInTheDocument();
    expect(within(item).getByText("생활 · 식사")).toBeInTheDocument();
    expect(within(item).getByText("답변 대기")).toBeInTheDocument();
  });

  it("시연 페이지에서 답을 넣으면 상담 목록에 '새 답'이 붙고, 읽음으로 표시하면 '읽었어요' (홈에 알림 카드는 없다 — 원문은 알림톡)", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await sendQuestion(user, "생활 · 식사", "커피 마셔도 되나요?");
    await screen.findByRole("heading", { name: "질문을 받았어요" });

    await demoAnswer(user);
    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "홈" }));
    await screen.findByTestId("course-home");
    expect(screen.queryByText(/한약사가 질문에 답했어요/)).not.toBeInTheDocument();

    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "상담" }));
    const item = within(await screen.findByRole("list", { name: "보낸 질문" })).getByRole("listitem");
    expect(within(item).getByText("답변 완료")).toBeInTheDocument();
    expect(within(item).getByText(/남겨 주신 내용 확인했어요/)).toBeInTheDocument();
    expect(within(item).getByText("새 답")).toBeInTheDocument();

    await user.click(within(item).getByRole("button", { name: "답 읽었어요" }));
    expect(await within(item).findByText("읽었어요")).toBeInTheDocument();
    expect(within(item).queryByText("새 답")).not.toBeInTheDocument();
    expect((await api.course.questions())[0].readAt).toBeDefined();
  });

  it("보냄 화면을 보는 동안 시연 페이지가 답을 넣으면 '답변 시각'에 머물지 않고 답이 보이는 상담 목록으로 간다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await sendQuestion(user, "복용 방법", "데워 먹어요?");
    await screen.findByRole("heading", { name: "질문을 받았어요" });
    await demoAnswer(user);
    const item = within(await screen.findByRole("list", { name: "보낸 질문" })).getByRole("listitem");
    expect(within(item).getByText("답변 완료")).toBeInTheDocument();
    expect(within(item).getByText(/1봉만 드시고/)).toBeInTheDocument(); // 탕약은 '봉'
    expect(screen.queryByText(/답변 시각/)).not.toBeInTheDocument();
  });

  it("답 시각이 오늘이 아니면 날짜도 보인다 (보낸 날 16:00 → 하루 넘긴 뒤 다시 보면 '12월 14일 (월) 16:00까지')", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await sendQuestion(user, "복용 방법", "데워 먹어요?");
    await screen.findByRole("heading", { name: "질문을 받았어요" });
    expect(screen.getByText("16:00까지")).toBeInTheDocument();
    await user.click(screen.getByTestId("demo-advance"));
    expect(await screen.findByText("12월 14일 (월) 16:00까지")).toBeInTheDocument();
  });

  it("홈의 작은 칸 [한약사 질문]으로도 들어간다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await user.click(await screen.findByRole("link", { name: /^한약사 질문/ }));
    expect(await screen.findByRole("link", { name: "질문 남기기" })).toBeInTheDocument();
  });

  it("답할 질문이 없을 때 시연 페이지 '답 넣기'는 이유를 알려 준다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await demoAnswer(user);
    expect(screen.getByTestId("demo-result")).toHaveTextContent("답할 질문이 없어요");
  });
});
