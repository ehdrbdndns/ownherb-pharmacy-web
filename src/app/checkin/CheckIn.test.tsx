// 점검 · 지금 컨디션 화면 여정 (티켓 #114) — 열린 점검(그날부터 다음 점검 날 전까지) · 한 화면 한 문항 n/N · 안전 신호 바로 보임 · 경보 '약국이 연락드릴게요'.
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate, type InitialEntry } from "react-router";
import { App } from "../App";
import { AppProviders } from "../AppProviders";
import { createMemoryMock } from "../../mock";
import { renderOldCourse as renderApp } from "../../test/oldCourse";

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
    // 원문처럼 따로 카드는 없고 그 점검 날 칩이 [오늘의 점검] 링크로 남는다 (원문 kqDay)
    const card = await screen.findByTestId("today-check");
    expect(card).toHaveAccessibleName("3일째 · 첫 반응 · 오늘의 점검 시작");
  });

  it("점검 날: 홈 '오늘의 점검'(단계 이름) → 한 화면 한 문항 → 새 증상 '검은 변'이면 119 안내가 바로 → 보내면 경보 '약국이 연락드릴게요'", async () => {
    const { user, api } = renderApp({ now: NOW, mock: onCourse("2026-12-12") }); // 3일째 = 첫 반응
    const card = await screen.findByTestId("today-check");
    expect(card).toHaveAccessibleName(/3일째 · 첫 반응/);
    await user.click(card);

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
    expect(within(signal).getByText(/안전 신호 · 바로 119 · 응급실/)).toBeInTheDocument();
    await user.click(next());

    // 핵심 문항 16개 (K01~K15 · 대변 모양) — 며칠 + 있었다면 얼마나
    expect(h1()).toHaveTextContent("복용을 시작한 뒤로, 오후가 되면 기운이 떨어졌나요?");
    // 3일째라 '며칠'도 복용을 시작한 뒤로 — 3일 안에 있을 수 없는 '3~4일' · '5~6일'은 없다
    const days = screen.getByRole("group", { name: "복용을 시작한 뒤로 며칠 있었나요?" });
    expect(within(days).getAllByRole("button").map((b) => b.textContent)).toEqual(["없었어요", "1~2일", "매일"]);
    await pick(user, "1~2일");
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

    expect(h1()).toHaveTextContent("'가장 불편한 것'은 어느 정도였나요?");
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
    // 홈도 결과 화면과 같은 안전 신호 · 복용 멈춤 (연락 전) — '▶ 다음' 복용 표시는 없다
    expect(screen.getByTestId("safety-signal")).toHaveAttribute("data-level", "119");
    expect(screen.getByTestId("safety-signal")).toHaveTextContent("복용을 멈추고 바로 119에 전화하거나 응급실로 가세요.");
    const doses = screen.getByRole("region", { name: "오늘 복약" });
    expect(within(doses).getByTestId("dose-stop")).toHaveTextContent("복용을 멈춰 주세요");
    expect(within(doses).queryByText("▶ 다음")).not.toBeInTheDocument();

    // 약국이 연락하면(연락 완료) 다시 평소 홈 — 머리 글이 '… · 조제 기록대로'로 돌아온다
    await user.click(screen.getByTestId("demo-contact"));
    expect(await within(screen.getByRole("region", { name: "오늘 복약" })).findByText(/· 조제 기록대로$/)).toBeInTheDocument();
    expect(screen.queryByTestId("safety-signal")).not.toBeInTheDocument();
  });

  it("7일째 중간 점검의 '며칠'은 지난 점검 이후 — 4일 안에 있을 수 없는 '5~6일'은 없다", async () => {
    const { user } = renderApp({ now: NOW, mock: onCourse("2026-12-08"), path: "/check-in" }); // 7일째
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("7일째 · 중간 점검");
    await pick(user, "거의 안 빠뜨림");
    await user.click(next());
    await pick(user, "없어요");
    await user.click(next());
    expect(h1()).toHaveTextContent("지난 점검 이후, 오후가 되면");
    const days = screen.getByRole("group", { name: "지난 점검 이후(최근 7일 안) 며칠 있었나요?" });
    expect(within(days).getAllByRole("button").map((b) => b.textContent)).toEqual(["없었어요", "1~2일", "3~4일", "매일"]);
  });

  it("'오늘 연락' 안전 신호(묽은 변)여도 홈은 복용을 멈추라고 하고 '▶ 다음'을 띄우지 않는다", async () => {
    const mock = onCourse("2026-12-12");
    await mock.api.course.submitCheckIn(3, {
      take: 0,
      sideAny: false,
      side: [],
      core: { ...Object.fromEntries(["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"].map((k) => [k, { days: 0 }])), A02: { direction: 1 } },
      priority: 0,
      overall: 2,
      loose: true,
      newMed: false,
      surgery: false,
    });
    renderApp({ now: NOW, mock });
    const home = await screen.findByTestId("course-home");
    expect(within(home).getByTestId("safety-signal")).toHaveAttribute("data-level", "today");
    expect(within(home).getByTestId("alert-notice")).toBeInTheDocument();
    expect(within(home).getByTestId("dose-stop")).toBeInTheDocument();
    expect(within(home).queryByText("▶ 다음")).not.toBeInTheDocument();
  });

  it("경보가 있어도 안전 신호가 아니면(전반 나빠짐) 오늘 복약은 평소대로", async () => {
    const mock = onCourse("2026-12-12");
    await mock.api.course.submitCheckIn(3, {
      take: 0,
      sideAny: false,
      side: [],
      core: { ...Object.fromEntries(["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"].map((k) => [k, { days: 0 }])), A02: { direction: 1 } },
      priority: 0,
      overall: 4,
      loose: false,
      newMed: false,
      surgery: false,
    });
    renderApp({ now: NOW, mock });
    const home = await screen.findByTestId("course-home");
    expect(within(home).getByTestId("alert-notice")).toBeInTheDocument();
    expect(within(home).queryByTestId("safety-signal")).not.toBeInTheDocument();
    expect(within(home).queryByTestId("dose-stop")).not.toBeInTheDocument();
    expect(within(home).getByText(/· 조제 기록대로$/)).toBeInTheDocument();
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
    await user.click(await screen.findByRole("link", { name: /^지금 컨디션 남기기/ }));
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("지금 컨디션 · 질문 1 / 19");
    expect(h1()).toHaveTextContent("지난 7일 동안, 오후가 되면 기운이 떨어졌나요?");

    await user.click(screen.getByRole("button", { name: "지난 7일, 불편한 곳이 하나도 없었어요" }));
    const dialog = screen.getByRole("dialog", { name: "지난 7일 동안 불편한 곳이 하나도 없었나요?" });
    await user.click(within(dialog).getByRole("button", { name: "아니요, 하나씩 답할게요" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(h1()).toHaveTextContent("오후가 되면");

    await user.click(screen.getByRole("button", { name: "지난 7일, 불편한 곳이 하나도 없었어요" }));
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
    expect(await screen.findByText("1분 · 마지막 기록 오늘")).toBeInTheDocument();
  });
});

describe("진행 남기기 — 브라우저 뒤로 · 새로 고침", () => {
  /** 앱 + '브라우저 뒤로' 단추. key를 바꾸면 같은 기록(entries)으로 다시 그린다 — 새로 고침 흉내 */
  function renderWithHistory(mock: ReturnType<typeof onCourse>, path: string) {
    const user = userEvent.setup();
    let nav: ReturnType<typeof useNavigate> | null = null;
    let loc: ReturnType<typeof useLocation> | null = null;
    function Spy() {
      nav = useNavigate();
      loc = useLocation();
      return null;
    }
    const tree = (entries: InitialEntry[], index?: number) => (
      <MemoryRouter initialEntries={entries} initialIndex={index}>
        <AppProviders api={mock.api} clock={mock.clock}>
          <App />
          <Spy />
        </AppProviders>
      </MemoryRouter>
    );
    const utils = render(tree([path]));
    return {
      user,
      back: () => act(() => nav!(-1)),
      /** 지금 기록 칸 그대로 다시 그린다 (새로 고침) */
      reload: () => {
        const here = loc!;
        utils.unmount();
        render(tree([{ pathname: here.pathname, state: here.state }]));
      },
    };
  }

  it("브라우저 뒤로는 앞 질문으로 가고, 고른 답이 남아 있다", async () => {
    const { user, back } = renderWithHistory(onCourse("2026-12-10"), "/condition");
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("질문 1 / 19");
    await pick(user, "없었어요");
    await user.click(next());
    expect(screen.getByTestId("checkin-count")).toHaveTextContent("질문 2 / 19");
    await back();
    expect(screen.getByTestId("checkin-count")).toHaveTextContent("질문 1 / 19");
    expect(screen.getByRole("button", { name: "없었어요" })).toHaveAttribute("aria-pressed", "true");
  });

  it("[이전]도 브라우저 뒤로와 같게 앞 질문으로 간다", async () => {
    const { user } = renderWithHistory(onCourse("2026-12-10"), "/condition");
    await screen.findByTestId("checkin-count");
    await pick(user, "없었어요");
    await user.click(next());
    await user.click(screen.getByRole("button", { name: /이전/ }));
    expect(screen.getByTestId("checkin-count")).toHaveTextContent("질문 1 / 19");
  });

  it("새로 고침해도 그 질문 · 답에서 이어 가고, 보낸 뒤 새로 고침하면 결과 화면이 그대로다", async () => {
    const mock = onCourse("2026-12-10");
    const { user, reload } = renderWithHistory(mock, "/condition");
    await screen.findByTestId("checkin-count");
    await pick(user, "없었어요");
    await user.click(next());
    await pick(user, "없었어요");
    reload();
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("질문 2 / 19");
    expect(screen.getByRole("button", { name: "없었어요" })).toHaveAttribute("aria-pressed", "true");

    // 나머지를 '전부 없었어요'로 채우려면 1번으로 — 여기서는 끝까지 하나씩
    const u2 = userEvent.setup();
    await u2.click(next());
    while (!/기록하기/.test(next().textContent ?? "")) {
      const none = screen.queryByRole("button", { name: "없었어요" });
      if (none) await u2.click(none);
      else await u2.click(within(screen.getByRole("main")).getAllByRole("button", { pressed: false })[0]);
      await u2.click(next());
    }
    await u2.click(within(screen.getByRole("main")).getAllByRole("button", { pressed: false })[0]);
    await u2.click(next());
    expect(await screen.findByRole("heading", { level: 1, name: "컨디션을 기록했어요" })).toBeInTheDocument();
    expect(await mock.api.course.checkIns()).toHaveLength(1);

    reload();
    expect(await screen.findByRole("heading", { level: 1, name: "컨디션을 기록했어요" })).toBeInTheDocument();
    expect(await mock.api.course.checkIns()).toHaveLength(1);
  });

  it("결과 화면에서 브라우저 뒤로 가면 질문으로 돌아가지 않고 홈으로", async () => {
    const mock = onCourse("2026-12-10");
    const { user, back } = renderWithHistory(mock, "/condition");
    await screen.findByTestId("checkin-count");
    await user.click(screen.getByRole("button", { name: "지난 7일, 불편한 곳이 하나도 없었어요" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "네, 전부 없었어요" }));
    for (const name of ["비슷", "보통", "괜찮아요", "보통"]) {
      await pick(user, name);
      await user.click(next());
    }
    expect(await screen.findByRole("heading", { level: 1, name: "컨디션을 기록했어요" })).toBeInTheDocument();
    await back();
    expect(await screen.findByRole("heading", { level: 1, name: /님 · 오늘 \d+일째$/ })).toBeInTheDocument();
  });
});
