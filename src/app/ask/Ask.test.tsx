// 한약사에게 묻기 여정 (티켓 #116) — 질문 보내기 → 보냄 화면 → 시연 판 답 → 알림 카드 → 답 읽음, 목록이 남는다.
import { fireEvent, screen, within } from "@testing-library/react";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const MON_1400_KST = new Date("2026-12-14T05:00:00Z");

type User = ReturnType<typeof renderApp>["user"];

async function openPanel(user: User) {
  const toggle = screen.getByTestId("demo-toggle");
  if (toggle.getAttribute("aria-expanded") !== "true") await user.click(toggle);
}

async function completePickup(user: User) {
  await openPanel(user);
  const group = screen.getByRole("group", { name: "수령 완료" });
  fireEvent.change(within(group).getByLabelText("수령일"), { target: { value: "2026-12-07" } });
  await user.click(within(group).getByRole("button", { name: "수령 완료" }));
}

async function demoAnswer(user: User) {
  await openPanel(user);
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
  it("복약 중이 아니면 탭이 없고, 상담 화면(/consult)으로 와도 안내만 보인다", async () => {
    renderApp({ now: MON_1400_KST, path: "/consult" });
    expect(await screen.findByRole("heading", { name: "상담" })).toBeInTheDocument();
    expect(await screen.findByText(/복약이 시작되면/)).toBeInTheDocument();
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

  it("시연 판에서 답을 넣으면 홈에 알림 카드가 뜨고, 상담에서 답을 읽음으로 표시하면 카드가 사라진다", async () => {
    const { user, api } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await sendQuestion(user, "생활 · 식사", "커피 마셔도 되나요?");
    await screen.findByRole("heading", { name: "질문을 받았어요" });

    await demoAnswer(user);
    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "홈" }));
    const card = await screen.findByRole("article", { name: /한약사가 질문에 답했어요/ });
    expect(card).toHaveTextContent("커피 마셔도 되나요?");

    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "상담" }));
    const item = within(await screen.findByRole("list", { name: "보낸 질문" })).getByRole("listitem");
    expect(within(item).getByText("답변 완료")).toBeInTheDocument();
    expect(within(item).getByText(/커피는 하루 한 잔/)).toBeInTheDocument();
    expect(within(item).getByText("새 답")).toBeInTheDocument();

    await user.click(within(item).getByRole("button", { name: "답 읽었어요" }));
    expect(await within(item).findByText("읽었어요")).toBeInTheDocument();
    expect(within(item).queryByText("새 답")).not.toBeInTheDocument();
    expect((await api.course.questions())[0].readAt).toBeDefined();

    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "홈" }));
    await screen.findByTestId("course-home");
    expect(screen.queryByRole("article", { name: /한약사가 질문에 답했어요/ })).not.toBeInTheDocument();
  });

  it("홈의 [한약사에게 질문]으로도 들어간다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await user.click(await screen.findByRole("link", { name: "한약사에게 질문" }));
    expect(await screen.findByRole("link", { name: "질문 남기기" })).toBeInTheDocument();
  });

  it("답할 질문이 없을 때 시연 판 '답 넣기'는 이유를 알려 준다", async () => {
    const { user } = renderApp({ now: MON_1400_KST });
    await completePickup(user);
    await demoAnswer(user);
    expect(screen.getByTestId("demo-result")).toHaveTextContent("답할 질문이 없어요");
  });
});
