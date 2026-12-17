// 몸 그림 — 목각인형 SVG · 하루 중 언제 · 다른 부위는 어떠세요? (티켓 #132). 이어서 하기 저장으로 몸 그림 화면에서 시작해 눌러 본다.
// 원문 v13.15R: body() :22134-22146 · 화면 :22174-22178 · 질문 :22189 · '하루 중 언제' :22217 · 답한 부위 누르기 :22206
import { screen, within } from "@testing-library/react";
import type { AppConsentInput, CheckAnswers } from "../../api/types";
import { createMemoryMock } from "../../mock";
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
  await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", ...answers });
  return mock;
}
const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
const foot = () => document.querySelector(".check-foot > button") as HTMLButtonElement;
const figure = () => screen.getByRole("group", { name: "몸 그림 · 경락 마네킹" });
const row = (name: RegExp) => within(screen.getByRole("group", { name: "부위" })).getByRole("button", { name });

describe("몸 그림 — 부위 고르기 (어디가 불편하세요?)", () => {
  it("원문 SVG 조각 12개가 단추(이름 · 눌림)이고, 누르거나 Enter · Space로 그 부위를 고른다", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "body" }) });
    expect(await h1("어디가 불편하세요?")).toBeInTheDocument();
    const parts = within(figure()).getAllByRole("button");
    expect(parts.map((p) => p.getAttribute("aria-label"))).toEqual([
      "머리 頭", "얼굴 面", "목 頸", "어깨 肩", "가슴 胸", "배 腹", "위팔 · 팔꿈치 臂", "아래팔 · 손 手", "아랫배 · 허리 腰腹", "허벅지 股", "무릎 膝", "종아리 · 발 足",
    ]);
    for (const p of parts) {
      expect(p).toHaveAttribute("tabindex", "0");
      expect(p).toHaveAttribute("aria-pressed", "false");
    }
    // 부위 줄 7개 (마음은 그림에 없어 줄로만)
    expect(within(screen.getByRole("group", { name: "부위" })).getAllByRole("button")).toHaveLength(7);
    expect(foot()).toHaveTextContent("다음");
    expect(foot()).toBeDisabled();

    await user.click(within(figure()).getByRole("button", { name: "머리 頭" }));
    // 조각을 눌러도 부위 전체를 고른다 (원문 v12.79 :28069)
    expect(within(figure()).getByRole("button", { name: "얼굴 面" })).toHaveAttribute("aria-pressed", "true");
    expect(row(/머리 · 얼굴/)).toHaveAttribute("aria-pressed", "true");
    expect(foot()).toHaveTextContent("1곳 고름 · 증상 고르기");

    within(figure()).getByRole("button", { name: "목 頸" }).focus();
    await user.keyboard("{Enter}");
    expect(row(/목 · 어깨/)).toHaveAttribute("aria-pressed", "true");
    within(figure()).getByRole("button", { name: "종아리 · 발 足" }).focus();
    await user.keyboard(" ");
    expect(row(/다리 · 발/)).toHaveAttribute("aria-pressed", "true");
    expect(foot()).toHaveTextContent("3곳 고름 · 증상 고르기");
    // 고른 뒤에는 작은 '불편한 곳이 없어요' (원문 :22178)
    expect(screen.getByRole("button", { name: "불편한 곳이 없어요" })).toBeInTheDocument();
    expect((await api.check.draft())?.body.regions).toEqual([0, 1, 5]);
  });

  it("버그: 증상을 답한 부위를 다시 눌러도 답이 지워지지 않고 그 부위를 고치러 연다", async () => {
    const picks = { "0.0.0": { since: 1, days: 2, tod: [0], intensity: 7 } };
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "body", body: { none: false, regions: [0], picks, urgent: [], etc: {}, done: [0] } }) });
    expect(await h1("어디가 불편하세요?")).toBeInTheDocument();
    expect(row(/머리 · 얼굴/)).toHaveTextContent("1가지 답함");
    await user.click(row(/머리 · 얼굴/));
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "자주 고르는 증상" })).getByRole("button", { name: "두통" })).toHaveAttribute("aria-pressed", "true");
    expect((await api.check.draft())?.body).toMatchObject({ regions: [0], picks });
  });
});

describe("하루 중 언제 · 다른 부위는 어떠세요?", () => {
  it("증상 자세히에 원문 '하루 중 언제'(여러 개 · 때 없음은 혼자) → 부위를 마치면 '다른 부위는 어떠세요?'", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "since:0.0.0", body: { none: false, regions: [0], picks: { "0.0.0": {} }, urgent: [], etc: {} } }) });
    expect(await h1("두통")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1달 안" }));
    await user.click(foot());
    await user.click(screen.getByRole("button", { name: "3~4일" }));
    await user.click(foot());

    const tod = screen.getByRole("group", { name: "하루 중 언제 · 여러 개" });
    expect(within(tod).getAllByRole("button").map((b) => b.textContent)).toEqual(["아침", "오후", "저녁", "밤", "식후", "때 없음"]);
    expect(foot()).toBeEnabled(); // 원문도 막지 않는다 (:55978)
    await user.click(within(tod).getByRole("button", { name: "아침" }));
    await user.click(within(tod).getByRole("button", { name: "밤" }));
    expect(within(tod).getByRole("button", { name: "밤" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(tod).getByRole("button", { name: "때 없음" }));
    expect(within(tod).getByRole("button", { name: "아침" })).toHaveAttribute("aria-pressed", "false");
    await user.click(within(tod).getByRole("button", { name: "식후" }));
    expect(within(tod).getByRole("button", { name: "때 없음" })).toHaveAttribute("aria-pressed", "false");
    await user.click(foot());
    await user.click(screen.getByRole("button", { name: "7" }));
    await user.click(foot());

    // 다른 부위는 어떠세요? — 제목은 몸 그림 그대로, 답한 조각은 강도 색 · '1가지 답함'
    expect(await h1("어디가 불편하세요?")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    expect(within(figure()).getByRole("button", { name: "머리 頭 · 가장 센 7" })).toHaveAttribute("aria-pressed", "true");
    expect(row(/머리 · 얼굴/)).toHaveTextContent("1가지 답함");
    expect(foot()).toHaveTextContent("더 없어요 · 다음");
    expect((await api.check.draft())?.body).toMatchObject({ picks: { "0.0.0": { since: 1, days: 2, tod: [4], intensity: 7 } }, done: [0] });

    // 새 부위를 고르면 'n곳 더 고름 · 증상 고르기' → 그 부위 → 마치면 다시 여기로
    await user.click(row(/^마음/));
    expect(foot()).toHaveTextContent("1곳 더 고름 · 증상 고르기");
    expect(screen.getByRole("button", { name: "없어요 · 몸 그림 확인" })).toBeInTheDocument();
    await user.click(foot());
    expect(await h1("마음")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "잠들기 어려움" })[0]);
    await user.click(foot());
    await user.click(screen.getByRole("button", { name: "1년 넘게" }));
    await user.click(foot());
    await user.click(screen.getByRole("button", { name: "매일" }));
    await user.click(foot());
    await user.click(foot()); // 하루 중 언제는 비워 둬도 된다
    await user.click(screen.getByRole("button", { name: "9" }));
    await user.click(foot());
    expect(await screen.findByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    expect(row(/^마음/)).toHaveTextContent("1가지 답함");

    // 답한 부위를 누르면 고치러 들어가고, 다시 여기로 돌아온다
    await user.click(row(/머리 · 얼굴/));
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    await user.click(foot());
    await user.click(foot());
    await user.click(foot());
    await user.click(foot());
    await user.click(foot());
    expect(await screen.findByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    expect((await api.check.draft())?.body.picks["0.0.0"]).toMatchObject({ intensity: 7 });

    await user.click(foot());
    expect(await h1("가장 불편한 것 하나")).toBeInTheDocument();
  });

  it("'자주 놓치는 것'을 누르면 그 부위에서 그 말로 찾고, '없어요 · 몸 그림 확인'은 아직 안 한 부위를 빼고 넘어간다", async () => {
    const picks = { "0.0.0": { since: 1, days: 2, intensity: 7 } };
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await seeded({ at: "more", body: { none: false, regions: [0], picks, urgent: [], etc: {}, done: [0] } }) });
    expect(await screen.findByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    const miss = screen.getByRole("group", { name: "자주 놓치는 것" });
    expect(within(miss).getAllByRole("button").map((b) => b.textContent)).toEqual(["잠", "대변", "생리", "추위 · 더위", "소변"]);
    await user.click(within(miss).getByRole("button", { name: "대변" }));
    expect(await h1("아랫배 · 허리")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "증상 찾기" })).toHaveValue("대변");

    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    expect(await screen.findByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    expect(foot()).toHaveTextContent("1곳 더 고름 · 증상 고르기");
    await user.click(screen.getByRole("button", { name: "없어요 · 몸 그림 확인" }));
    expect((await api.check.draft())?.body.regions).toEqual([0]);
    expect(await h1("하루 시계")).toBeInTheDocument();
  });
});
