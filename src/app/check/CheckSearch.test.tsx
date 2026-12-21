// 몸 그림 부위 화면 — 증상 찾기 · 자주 고르는 증상 (티켓 #131). 이어서 하기 저장으로 부위 화면에서 시작해 눌러 본다.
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
  await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: true, regions: [], picks: {}, urgent: [], etc: {} }, ...answers });
  return mock;
}
const atRegion = (ri: number) => seeded({ at: `region:${ri}`, body: { none: false, regions: [ri], picks: {}, urgent: [], etc: {} } });

describe("몸 그림 부위 화면 — 증상 찾기", () => {
  it("이름으로 찾으면 원문처럼 '‘두통’ 4개'와 그 증상만 보이고, 고르면 답에 들어간다", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    expect(box).toHaveAttribute("placeholder", "증상 이름으로 찾기 (예: 두통)");
    await user.type(box, "두통");
    expect(screen.getByText("‘두통’ 4개")).toBeInTheDocument();
    // 찾는 동안은 원문처럼 결과만 — 찾기 칸이 맨 위라 아래만 바뀐다 · 바로 진료 칸도 숨김 (사용자 결정 2026-12-21)
    expect(screen.queryByRole("group", { name: "자주 고르는 증상" })).toBeNull();
    expect(document.querySelector(".check-groups")).toBeNull();
    expect(screen.queryByRole("group", { name: "이런 증상은 병원 진료가 먼저예요" })).toBeNull();
    const found = within(document.querySelector(".check-search-line + .check-chips") as HTMLElement); // 결과 줄 아래
    for (const t of ["두통", "생리 전후 두통", "편두통(한쪽 머리)", "두통이 있으면 메스꺼움"]) expect(found.getByRole("button", { name: t })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "편두통(한쪽 머리)" }));
    expect((await api.check.draft())?.body.picks).toEqual({ "0.0.1": {} });
  });

  it("없으면 원문 빈 결과 글 · 지우면 목록이 돌아온다", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    await user.type(box, "쥐");
    expect(screen.getByText("‘쥐’ 이 부위에서 찾지 못했어요 · 아래 ‘그 밖에’에 써 주세요")).toBeInTheDocument();
    await user.clear(box);
    expect(screen.getByText("자주 고르는 증상")).toBeInTheDocument();
  });

  it("숨긴 증상은 찾아도 안 나오고 세지도 않는다 ('눈' → 1개)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "증상 찾기" }), "눈");
    expect(screen.getByText("‘눈’ 1개")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "눈 뒤가 빠질 듯 아픔" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "눈 피로" })).toBeNull();
  });

  it("다른 부위로 넘어가면 찾던 글은 비워진다 (원문 nextReg :22132 q='')", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0, 6], picks: {}, urgent: [], etc: {} } });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "증상 찾기" }), "쥐");
    await user.click(screen.getByRole("button", { name: "+ 목록에 없는 증상 적기" })); // 직접 쓰기는 접혀 있다 (사용자 결정 2026-12-21)
    await user.type(screen.getByRole("textbox", { name: /목록에 없는 증상/ }), "턱이 뻐근해요");
    await user.click(screen.getByRole("button", { name: "증상 없음" }));
    expect(await screen.findByText(/^마음 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    expect(box).toHaveValue("");
    expect(box).toHaveAttribute("placeholder", "증상 이름으로 찾기 (예: 땀)");
  });

  it("결과 줄 알림 자리(aria-live)는 찾기 전부터 늘 있고 글만 바뀐다", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    const live = document.getElementById(box.getAttribute("aria-describedby")!);
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveTextContent("");
    await user.type(box, "두통");
    expect(document.getElementById(box.getAttribute("aria-describedby")!)).toBe(live);
    expect(live).toHaveTextContent("‘두통’ 4개");
  });

  it("이전 부위로 돌아가도 찾던 글은 남는다 (원문 b81Back :22219)", async () => {
    const mock = await seeded({ at: "region:6", body: { none: false, regions: [0, 6], picks: {}, urgent: [], etc: { "0": "턱이 뻐근해요" } } });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByText(/^마음 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "증상 찾기" }), "땀");
    await user.click(screen.getByRole("button", { name: "이전" }));
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "증상 찾기" })).toHaveValue("땀");
  });
});

describe("몸 그림 부위 화면 — 자주 고르는 증상 · 묶음", () => {
  it("제목 위에 원문처럼 '부위 n / m'", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0, 6], picks: {}, urgent: [], etc: {} } });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    expect(screen.getByText("머리 · 얼굴 · 부위 1 / 2")).toBeInTheDocument(); // 이름 먼저 (사용자 결정 2026-12-21)
  });

  it("맨 위는 앞 4칸 + 5~8번째 가운데 고른 것 (원문 :25652)", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0], picks: { "0.1.0": {} }, urgent: [], etc: {} } });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const top = within(screen.getByRole("group", { name: "자주 고르는 증상" }));
    expect(top.getAllByRole("button").map((b) => b.textContent?.replace(/^✓/, ""))).toEqual(["두통", "아침 얼굴 붓기", "입 마름", "어지러움"]);
  });

  it("맨 위에 있는 증상도 묶음 안에 그대로 있다 · 숨긴 증상은 펼친 묶음에도 없고 머리 숫자 = 목록 수 (사용자 판단 2026-12-17)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const head = document.querySelectorAll("main details.check-group")[0] as HTMLDetailsElement;
    expect(head.querySelector("summary")).toHaveTextContent(/^머리 · 11개$/);
    await user.click(head.querySelector("summary")!);
    const g = within(head);
    expect(g.getAllByRole("button").filter((b) => b.classList.contains("ui-chip"))).toHaveLength(11);
    expect(g.getByRole("button", { name: "두통" })).toBeInTheDocument();
    expect(g.queryByRole("button", { name: "이마가 아픔" })).toBeNull();
  });

  it("묶음은 그 자리에서 하나만 펼치고 다른 칸은 그대로 둔다 (사용자 결정 2026-12-21 — 원문 G-ik4 :35631은 숨김)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const [a, b] = [...document.querySelectorAll<HTMLDetailsElement>("main details.check-group")];
    await user.click(a.querySelector("summary")!);
    expect(a.open).toBe(true);
    expect(screen.getByRole("searchbox", { name: "증상 찾기" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "자주 고르는 증상" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "이런 증상은 병원 진료가 먼저예요" })).toBeInTheDocument();
    await user.click(b.querySelector("summary")!);
    expect(b.open).toBe(true);
    expect(a.open).toBe(false);
  });

  it("부위 화면 순서 · 문구 (사용자 결정 2026-12-21): 찾기 → 자주 고르는 증상 → 증상 전체 보기 → 목록에 없는 증상 적기 → 바로 진료 상자 · '이 부위 빼기' 없음", async () => {
    renderApp({ now: NOW, path: "/check", mock: await atRegion(1) });
    expect(await screen.findByRole("heading", { level: 1, name: "어떤 증상이 있나요?" })).toBeInTheDocument();
    expect(screen.getByText("있는 증상을 모두 골라 주세요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "이 부위 빼기" })).toBeNull();
    expect(screen.queryByText("더 찾아보기")).toBeNull();
    const order = [
      screen.getByRole("searchbox", { name: "증상 찾기" }),
      screen.getByRole("group", { name: "자주 고르는 증상" }),
      screen.getByText(/^증상 전체 보기 · \d+개$/),
      screen.getByRole("button", { name: "+ 목록에 없는 증상 적기" }),
      screen.getByRole("group", { name: "이런 증상은 병원 진료가 먼저예요" }),
    ];
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: /목록에 없는 증상/ })).toBeNull();
    expect(screen.getByRole("button", { name: "증상 없음" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전" })).toHaveClass("ui-btn--secondary");
  });


  it("펼친 묶음은 14개씩 쪽으로 나누고 '이전 쪽 · n / m · 다음 쪽'으로 넘긴다 (decoSym :35759-35771)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(1) });
    expect(await screen.findByText(/^목 · 어깨 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    const box = document.querySelector("main details.check-group") as HTMLDetailsElement;
    expect(box.querySelector("summary")).toHaveTextContent(/^증상 전체 보기 · 18개$/); // 묶음이 하나면 부위 이름 대신 (사용자 결정 2026-12-21)
    await user.click(box.querySelector("summary")!);
    const g = within(box);
    const chips = () => g.getAllByRole("button").filter((b) => b.classList.contains("ui-chip"));
    expect(chips()).toHaveLength(14);
    expect(g.getByText("1 / 2")).toBeInTheDocument();
    expect(g.getByRole("button", { name: "이전 쪽" })).toBeDisabled();
    await user.click(g.getByRole("button", { name: "다음 쪽" }));
    expect(chips()).toHaveLength(4);
    expect(g.getByText("2 / 2")).toBeInTheDocument();
    expect(g.getByRole("button", { name: "다음 쪽" })).toBeDisabled();
    await user.click(g.getByRole("button", { name: "이전 쪽" }));
    expect(chips()).toHaveLength(14);
  });

  it("14개 이하 묶음에는 쪽 넘기기가 없다", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await screen.findByText(/^머리 · 얼굴 · 부위 \d+ \/ \d+$/)).toBeInTheDocument();
    await user.click(document.querySelector("main details.check-group summary") as HTMLElement);
    expect(screen.queryByRole("button", { name: "다음 쪽" })).toBeNull();
  });
});
