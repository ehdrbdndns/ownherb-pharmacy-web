// 몸 그림 확인 '이렇게 보낼게요' · 진행 칸 수 · 확인 화면에서 분야 바꾸기 (티켓 #134).
// 원문 v13.15R 최종 휴대폰 (ego-browser로 눌러 확인):
//   몸 그림 확인(b81 'map') :22194-22200 · 꾸밈 decoOk :35774-35787 · 모양 :35670-35697 · 범례 legend :22145
//   v12.58 확인을 앞 화면에 합침 :26908-26926 · 확인 칸은 [다음]을 막지 않음 :27379-27386 → 앞으로 갈 때는 건너뛰고, 다음 화면에서 [이전]으로 돌아오면 보인다
//   부위를 눌러 고치고 돌아오면(b81Edit :22222) 아래 단추가 '확인했어요'(두 칸 다 눌러야, b81Done :22224) · '다른 부위 더 고르기'(b81More :22221)
//   마지막 확인(마지막으로 확인해 주세요)에는 몸 그림 · 범례 · 확인 칸이 없다 (G-ik7 postReview :36453-36495)
//   진행 'n / N'은 단계로 센다 — 몸 그림은 부위 · 증상 화면이 몇 개든 한 칸 (posN :54509-54529)
//   확인했는지(b.done)는 저장된다 — 고치러 가거나(b81Edit) '다른 부위 더 고르기'(b81More)면 0, ‹ 이전은 그대로 (b81Back :22213)
import { screen, within } from "@testing-library/react";
import type { AppConsentInput, CheckAnswers } from "../../api/types";
import { createMemoryMock } from "../../mock";
import { setAllNo, setDx } from "../../rules/check/life";
import { FIG_HEAT } from "../../rules/check/figureData";
import { newAnswers } from "../../rules/check/order";
import { renderApp } from "../../test/renderApp";

const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김지수", phone: "010-1234-5678" };
const REQ_ONLY: AppConsentInput = {
  req: { age: true, basic: true, sens: true },
  opt: { noti: false, track: false, hq: false, mkt: false, wear: false },
};

async function seeded(answers: Partial<CheckAnswers>) {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: NOW.toISOString() }]);
  await mock.api.link.saveConsent(REQ_ONLY);
  await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "남", height: 172, weight: 70, start: "body", ...answers });
  return mock;
}
const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
const h2 = (name: string) => screen.findByRole("heading", { level: 2, name });
const foot = () => document.querySelector(".check-strip > :last-child") as HTMLButtonElement;
const count = () => screen.getByRole("progressbar").getAttribute("aria-valuetext") ?? "";
const prev = () => screen.getByRole("button", { name: "이전" });
const figure = () => screen.getByRole("group", { name: "몸 그림" });

const HEAD = { "0.0.0": { since: 1, days: 2, tod: [0], intensity: 7 } };
const body = (b: Partial<CheckAnswers["body"]>): CheckAnswers["body"] => ({ none: false, regions: [0], picks: HEAD, urgent: [], etc: {}, done: [0], ...b });

describe("몸 그림 확인 '이렇게 보낼게요' (원문 b81 map)", () => {
  it("앞으로 갈 때는 건너뛰고, 다음 화면에서 [이전]으로 오면 색칠 몸 그림 · 부위 줄 · 범례 · 확인 칸 2개", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "more", body: body({}) }) });
    expect(await h2("다른 부위는 어떠세요?")).toBeInTheDocument();
    const moreCount = count();
    await user.click(foot()); // 더 없어요 · 다음 — 확인 칸을 안 눌러도 넘어간다 (:27385)
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();

    await user.click(prev());
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "어디가 불편하세요?" })).toBeInTheDocument();
    expect(screen.getByText("부위를 누르면 답을 고칠 수 있어요")).toBeInTheDocument();
    // 같은 몸 그림 단계 — 진행 칸 수가 그대로
    expect(count()).toBe(moreCount);
    // 강도 색 조각 (원문 bodyState 'map' — 누르면 고치러)
    expect(within(figure()).getByRole("button", { name: "머리 頭 · 가장 센 7" })).toBeInTheDocument();
    // 부위 줄: 조각 이름 · 막대 · 가장 센 값 (decoOk aria-label)
    const row = screen.getByRole("button", { name: "머리 가장 센 값 7 · 눌러서 답 고치기" });
    // 막대 색은 그 줄의 강도 색 (원문 decoOk heat(m) :35785 — 조각 · 범례와 같은 색)
    const want = document.createElement("i");
    want.style.background = FIG_HEAT[6];
    expect((row.querySelector(".check-map-trk i") as HTMLElement).style.background).toBe(want.style.background);
    // 범례: 1~10 강도 색 10칸 + 양 끝 글
    const legend = screen.getByRole("img", { name: "강도 색 범례 · 1 가벼움 ~ 10 견디기 힘듦" });
    expect(legend.querySelectorAll(".check-legend-sw i")).toHaveLength(10);
    expect(within(legend).getByText("1 가벼움")).toBeInTheDocument();
    expect(within(legend).getByText("10 견디기 힘듦")).toBeInTheDocument();
    // 확인 칸 2개 · 이미 마친 확인
    expect(screen.getByRole("checkbox", { name: "표시된 부위와 답이 맞아요" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "진단이 아닌 상담 참고임을 확인했어요" })).toBeInTheDocument();
    expect(screen.getByText("확인했어요 · 아래 ‘다음’을 눌러 주세요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "다른 부위 더 고르기" })).toBeNull();
    expect(foot()).toHaveTextContent(/^다음$/);
    expect(foot()).toBeEnabled();
    await user.click(foot());
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
  });

  it("[이전]은 몸 그림 단계 앞 화면으로 (원문 ikPrev — 몸 그림 앞 단계)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "map", body: body({}) }) });
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    await user.click(prev());
    expect(await h1("무엇부터 이야기할까요?")).toBeInTheDocument();
  });

  it("부위를 눌러 고치고 돌아오면 '확인했어요'는 두 칸을 다 눌러야 · '다른 부위 더 고르기'", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "map", body: body({}) }) });
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "머리 가장 센 값 7 · 눌러서 답 고치기" }));
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    // 고치러 들어간 부위의 [이전]은 다시 확인으로 (원문 b81Back ret 'map') — 고치러 간 순간 확인은 풀린다 (b81Edit done 0, ‹ 이전은 그대로)
    await user.click(prev());
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(foot()).toHaveTextContent("확인했어요");
    expect(foot()).toBeDisabled();
    expect(screen.getByText("두 가지를 확인하고 ‘확인했어요’를 눌러 주세요")).toBeInTheDocument();

    await user.click(within(figure()).getByRole("button", { name: "머리 頭 · 가장 센 7" }));
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    await user.click(foot()); // 증상 고르기 → 증상 자세히 한 화면 (사용자 결정 2026-12-21)
    await user.click(screen.getByRole("button", { name: "9" }));
    await user.click(foot());

    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "머리 가장 센 값 9 · 눌러서 답 고치기" })).toBeInTheDocument();
    expect(screen.queryByText("확인했어요 · 아래 ‘다음’을 눌러 주세요")).toBeNull();
    expect(foot()).toHaveTextContent("확인했어요");
    expect(foot()).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "표시된 부위와 답이 맞아요" }));
    expect(foot()).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "진단이 아닌 상담 참고임을 확인했어요" }));
    expect(foot()).toBeEnabled();
    expect((await api.check.draft())?.body).toMatchObject({ ok1: true, ok2: true, confirmed: false });

    // 다른 부위 더 고르기 → 다른 부위는 어떠세요? → 더 없어요 · 다음은 바로 다음 단계 (원문 b81More → b81None :27380-27386)
    await user.click(screen.getByRole("button", { name: "다른 부위 더 고르기" }));
    expect(await h2("다른 부위는 어떠세요?")).toBeInTheDocument();
    await user.click(foot());
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
    await user.click(prev());
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(screen.getByText("확인했어요 · 아래 ‘다음’을 눌러 주세요")).toBeInTheDocument();
  });

  it("다시 열어도 확인 여부 · 돌아갈 곳이 남는다 (원문 b.done · b.ret 저장 :22224)", async () => {
    const mock = await seeded({ at: "map", body: body({}) });
    const first = renderApp({ now: NOW, path: "/check", mock });
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    await first.user.click(screen.getByRole("button", { name: "머리 가장 센 값 7 · 눌러서 답 고치기" }));
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    expect(await mock.api.check.draft()).toMatchObject({ at: "region:0", ret: { via: "map" }, body: { confirmed: false } });
    first.unmount();

    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    await user.click(prev());
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(foot()).toHaveTextContent("확인했어요");
    expect(foot()).toBeDisabled();
  });

  it("'확인했어요'를 누르면 다음 단계로", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "map", body: body({ ok1: true, ok2: true }) }) });
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "머리 가장 센 값 7 · 눌러서 답 고치기" }));
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    for (let i = 0; i < 2; i++) await user.click(foot()); // 부위 → 증상 자세히 한 화면
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(foot()).toHaveTextContent("확인했어요");
    await user.click(foot());
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
  });

  it("증상 없이 마친 부위는 '… · 고른 증상 없음' (원문 :22196) · 바로 진료 경고 줄은 원문대로 없다 (:27856)", async () => {
    const { unmount } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "map", body: body({ regions: [0, 3], done: [0, 3] }) }) });
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(screen.getByText("팔 · 손 · 고른 증상 없음")).toBeInTheDocument();
    expect(screen.queryByText(/바로 진료가 먼저인 증상/)).toBeNull();
    unmount();

    renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "map", body: body({ urgent: ["0.w.0"] }) }) });
    expect(await h2("이렇게 보낼게요")).toBeInTheDocument();
    expect(screen.queryByText(/바로 진료가 먼저인 증상/)).toBeNull(); // 전에 고른 값이 남아 있어도
  });
});

describe("버그: 진행 칸 수가 뛰지 않는다 (원문 ikPos — 몸 그림은 한 단계)", () => {
  it("부위 · 증상을 골라도 'n / N'의 N이 그대로", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "body" }) });
    expect(await h1("어디가 불편하세요?")).toBeInTheDocument();
    const before = count();
    await user.click(within(figure()).getByRole("button", { name: "머리 頭" }));
    expect(count()).toBe(before);
    await user.click(foot()); // 1곳 고름 · 증상 고르기
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    expect(count()).toBe(before);
    const top = within(screen.getByRole("group", { name: "자주 고르는 증상" })).getAllByRole("button");
    await user.click(top[0]);
    await user.click(top[1]);
    expect(count()).toBe(before);
    await user.click(foot());
    expect(await screen.findByText(/증상 1 \/ 2/)).toBeInTheDocument();
    expect(count()).toBe(before);
  });
});

describe("확인 화면 (마지막으로 확인해 주세요)", () => {
  /** 확인까지 다 답한 남자 만 36세 · 고민 분야(소화)로 시작 · 분야 체크로 고른 증상 하나 */
  const goalDone = (): Partial<CheckAnswers> => {
    const health = setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "남" }).health;
    return {
      at: "review",
      start: "goal",
      goal: "소화",
      body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true, since: 1, days: 2, tod: [1, 4], intensity: 5 } }, urgent: [], etc: {}, done: [] },
      priority: { id: "2.3.0", value: 5 },
      health,
    };
  };

  it("확인 화면에는 몸 그림 · 범례 · 확인 칸이 없다 (원문 G-ik7 마지막 확인)", async () => {
    renderApp({ now: NOW, path: "/check", mock: await seeded(goalDone()) });
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "몸 그림" })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("원문 점검판: '고칠 칸을 누르면 그 화면으로 가요.' · 채움 고리 'n칸 중 m칸 채움' · 13칸 · '모두 채웠어요' · '불편한 곳' 증상 줄 없음 · [제출하기] (#135)", async () => {
    renderApp({ now: NOW, path: "/check", mock: await seeded(goalDone()) });
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect(screen.getByText("고칠 칸을 누르면 그 화면으로 가요.")).toBeInTheDocument();
    const board = screen.getByRole("group", { name: "마지막 확인 점검판" });
    const cells = within(board).getAllByRole("button");
    const ring = screen.getByRole("img", { name: new RegExp(`^${cells.length}칸 중 \\d+칸 채움$`) });
    expect(ring).toBeInTheDocument();
    expect(within(board).getByRole("button", { name: "관심 분야 · 소화·숙취 · 눌러서 고치기" })).toBeInTheDocument();
    expect(within(board).queryByRole("button", { name: /^불편한 곳/ })).toBeNull();
    expect(screen.queryByText(/식후 더부룩 · 1달 안 · 3~4일/)).toBeNull();
    expect(foot()).toHaveTextContent("제출하기");
  });

  it("빈 칸이 있으면 '빈 칸 n개' · '빈 칸은 상담 때 한약사가 확인해요', 칸은 '아직'", async () => {
    renderApp({ now: NOW, path: "/check", mock: await seeded(goalDone()) });
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    const board = screen.getByRole("group", { name: "마지막 확인 점검판" });
    expect(within(board).getByRole("button", { name: "식사·소변 · 아직 · 눌러서 고치기" })).toBeInTheDocument();
    expect(screen.getByText(/^빈 칸 \d+개$/)).toBeInTheDocument();
    expect(screen.getByText("빈 칸은 상담 때 한약사가 확인해요")).toBeInTheDocument();
  });

  it("확인 화면에서 고치러 들어간 뒤 다시 열어도 '확인으로 돌아가기' (원문 k-foot :3112)", async () => {
    const mock = await seeded(goalDone());
    const first = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    await first.user.click(screen.getByRole("button", { name: "관심 분야 · 소화·숙취 · 눌러서 고치기" }));
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument(); // 분야 카드 — 제목은 문 화면과 같은 '무엇부터 이야기할까요?' (원문 ik-goal)
    expect(foot()).toHaveTextContent("확인으로 돌아가기");
    first.unmount();

    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument(); // 분야 카드 — 제목은 문 화면과 같은 '무엇부터 이야기할까요?' (원문 ik-goal)
    expect(foot()).toHaveTextContent("확인으로 돌아가기");
    await user.click(foot());
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
  });

  it("버그: 확인에서 분야를 바꾸면 고른 증상이 사라지지 않고, 새 분야 체크를 건너뛰지 않는다", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await seeded(goalDone()) });
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    const total = count().split("/")[1];
    await user.click(screen.getByRole("button", { name: "관심 분야 · 소화·숙취 · 눌러서 고치기" }));
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument(); // 분야 카드 — 제목은 문 화면과 같은 '무엇부터 이야기할까요?' (원문 ik-goal)
    expect(count().split("/")[1]).toBe(total);
    await user.click(screen.getByRole("button", { name: /원기회복/ }));
    expect((await api.check.draft())?.body.picks["2.3.0"]).toMatchObject({ since: 1, days: 2, intensity: 5 });
    expect(count().split("/")[1]).toBe(total);
    await user.click(foot());
    // 새 분야 체크 화면이 나온다 (전에는 바로 확인으로 건너뜀) — 제목 '분야 추가 확인' · 본문에 '[분야]'
    expect(await h1("분야 추가 확인")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "[원기회복]" })).toBeInTheDocument();
    expect(count().split("/")[1]).toBe(total);
    await user.click(foot());
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("마지막으로 확인해 주세요");
    expect(screen.getByRole("button", { name: "자세히 여쭤볼 증상 · 식후 더부룩 · 눌러서 고치기" })).toBeInTheDocument();
  });
});
