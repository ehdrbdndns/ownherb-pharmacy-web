// 점검 · 지금 컨디션 화면 여정 (티켓 #114) — 열린 점검(그날부터 다음 점검 날 전까지) · 한 화면 한 문항 n/N · 안전 신호 바로 보임 · 경보 '약국이 연락드릴게요'.
import { screen, within } from "@testing-library/react";
import { createMemoryMock } from "../../mock";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

/** 수령일 receivedOn으로 복약 시작한 mock (체크 답 없음 → 성별 모름 → 생리통 · 임신 질문 없음) */
function onCourse(receivedOn: string) {
  const mock = createMemoryMock({ now: NOW });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn });
  return mock;
}

const h1 = () => screen.getByRole("heading", { level: 1 });
const next = () => screen.getByRole("button", { name: /^(다음|보내기|기록하기)$/ });
type User = ReturnType<typeof renderApp>["user"];
const pick = (user: User, name: string | RegExp) => user.click(screen.getByRole("button", { name }));

describe("오늘의 점검", () => {
  it("첫 점검 날 전에는 홈에 점검이 없고, /check-in도 열리지 않는다", async () => {
    renderApp({ now: NOW, mock: onCourse("2026-12-13"), path: "/check-in" }); // 2일째
    expect(await screen.findByText(/지금 답할 점검이 없어요/)).toBeInTheDocument();
    expect(screen.getByText(/다음 점검: .* 3일째 첫 반응/)).toBeInTheDocument();
  });

  it("점검 날이 지나도 다음 점검 날 전까지는 홈에 점검이 남아 있다 (R1)", async () => {
    renderApp({ now: NOW, mock: onCourse("2026-12-10") }); // 5일째 — 3일째 점검에 아직 안 답함
    const card = await screen.findByTestId("today-check");
    expect(card).toHaveTextContent("3일째 · 첫 반응. 아직 답하지 않았어요 · 다음 점검 날 전까지 답할 수 있어요.");
  });

  it("점검 날: 홈 '오늘의 점검'(단계 이름) → 한 화면 한 문항 → 새 증상 '검은 변'이면 119 안내가 바로 → 보내면 경보 '약국이 연락드릴게요'", async () => {
    const { user, api } = renderApp({ now: NOW, mock: onCourse("2026-12-12") }); // 3일째 = 첫 반응
    const card = await screen.findByTestId("today-check");
    expect(within(card).getByText(/3일째 · 첫 반응/)).toBeInTheDocument();
    await user.click(within(card).getByRole("link", { name: "오늘의 점검 시작" }));

    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("3일째 · 첫 반응 · 질문 1 / 23");
    expect(h1()).toHaveTextContent("얼마나 챙겨 드셨나요?");
    expect(next()).toBeDisabled();
    await pick(user, "거의 안 빠뜨림");
    await user.click(next());

    expect(h1()).toHaveTextContent("복용 후 새로 생긴 증상이 있나요?");
    await pick(user, "있어요");
    await user.click(next());
    expect(screen.getByTestId("checkin-count")).toHaveTextContent("질문 3 / 24"); // 증상 고르기가 끼어든다
    expect(screen.queryByTestId("safety-signal")).not.toBeInTheDocument();
    await pick(user, "검은 변");
    const signal = screen.getByTestId("safety-signal");
    expect(signal).toHaveAttribute("data-level", "119");
    expect(within(signal).getByText(/안전 신호 119 — 바로 119 · 응급실/)).toBeInTheDocument();
    await user.click(next());

    // 핵심 문항 16개 (K01~K15 · 대변 모양) — 며칠 + 있었다면 얼마나
    expect(h1()).toHaveTextContent("복용을 시작한 뒤로, 오후가 되면 기운이 떨어졌나요?");
    await pick(user, "3~4일");
    expect(next()).toBeDisabled();
    expect(screen.getByText("10 견디기 힘듦")).toBeInTheDocument();
    await pick(user, "5");
    await user.click(next());
    for (let i = 0; i < 14; i++) {
      await pick(user, "없었어요");
      await user.click(next());
    }
    expect(h1()).toHaveTextContent("대변 모양은 어땠나요?");
    await pick(user, "보통");
    await user.click(next());

    expect(h1()).toHaveTextContent("'가장 불편한 것'은(는) 어느 정도였나요?");
    expect(screen.getByTestId("priority-scale-key")).toHaveTextContent("0 없었어요 · 1 가벼움 ~ 10 견디기 힘듦");
    await pick(user, "0");
    await user.click(next());
    await pick(user, "비슷함");
    await user.click(next());
    expect(h1()).toHaveTextContent("묽은 변");
    await pick(user, "아니요");
    await user.click(next());
    await pick(user, "아니요"); // 새 약
    await user.click(next());
    expect(h1()).toHaveTextContent("수술");
    await pick(user, "아니요");
    await user.click(next());

    expect(await screen.findByRole("heading", { level: 1, name: "점검을 보냈어요" })).toBeInTheDocument();
    expect(screen.getByTestId("safety-signal")).toHaveAttribute("data-level", "119");
    expect(screen.getByTestId("alert-notice")).toHaveTextContent("약국이 연락드릴게요");
    expect((await api.course.alerts()).map((a) => a.status)).toEqual(["연락 필요"]);

    await user.click(screen.getByRole("link", { name: "홈으로" }));
    expect(await screen.findByTestId("alert-notice")).toBeInTheDocument();
    expect(screen.queryByTestId("today-check")).not.toBeInTheDocument();
    expect(screen.getByText(/오늘 점검을 보냈어요/)).toBeInTheDocument();
  });

  it("하루 3번 이상 묽은 변 '예'를 누르면 그 화면에서 '오늘 연락' 안내", async () => {
    const mock = onCourse("2026-12-12");
    const { user } = renderApp({ now: NOW, mock, path: "/check-in" });
    await screen.findByTestId("checkin-count");
    // 묽은 변 화면까지: take · side · K 15 · 대변 모양 · 고민 · 전반
    await pick(user, "거의 안 빠뜨림");
    await user.click(next());
    await pick(user, "없어요");
    await user.click(next());
    for (let i = 0; i < 15; i++) {
      await pick(user, "없었어요");
      await user.click(next());
    }
    await pick(user, "보통");
    await user.click(next());
    await pick(user, "0");
    await user.click(next());
    await pick(user, "비슷함");
    await user.click(next());
    await pick(user, "예");
    expect(screen.getByTestId("safety-signal")).toHaveAttribute("data-level", "today");
    expect(screen.getByText(/오늘 바로 연락 · 복용 중단/)).toBeInTheDocument();
  });
});

describe("지금 컨디션", () => {
  it("'전부 없었어요'는 한 번 더 확인하고, 어느 쪽 문항(추위 · 더위)부터 이어서 묻는다 → 기록 → 홈 '마지막 기록'", async () => {
    const { user } = renderApp({ now: NOW, mock: onCourse("2026-12-10") }); // 5일째
    await user.click(await screen.findByRole("link", { name: "지금 컨디션 남기기" }));
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("지금 컨디션 · 질문 1 / 19");
    expect(h1()).toHaveTextContent("지난 7일 동안, 오후가 되면 기운이 떨어졌나요?");

    await user.click(screen.getByRole("button", { name: "지난 7일, 불편한 곳이 전부 없었어요" }));
    const dialog = screen.getByRole("dialog", { name: "지난 7일 동안 몸 상태 불편이 전부 없었나요?" });
    await user.click(within(dialog).getByRole("button", { name: "아니요, 하나씩 답할게요" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(h1()).toHaveTextContent("오후가 되면");

    await user.click(screen.getByRole("button", { name: "지난 7일, 불편한 곳이 전부 없었어요" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "네, 전부 없었어요" }));
    expect(h1()).toHaveTextContent("추위와 더위 중 무엇을 더 탔나요?");
    await pick(user, "비슷");
    await user.click(next());
    await pick(user, "보통");
    await user.click(next());
    expect(h1()).toHaveTextContent("약 맛은 어떤가요?");
    await pick(user, "괜찮아요");
    await user.click(next());
    await pick(user, "보통");
    await user.click(next());

    expect(await screen.findByRole("heading", { level: 1, name: "컨디션을 기록했어요" })).toBeInTheDocument();
    expect(screen.queryByTestId("alert-notice")).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "홈으로" }));
    expect(await screen.findByText(/마지막 기록: .* 5일째/)).toBeInTheDocument();
  });
});
