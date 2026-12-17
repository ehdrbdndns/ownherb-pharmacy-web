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
const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
const atRegion = (ri: number) => seeded({ at: `region:${ri}`, body: { none: false, regions: [ri], picks: {}, urgent: [], etc: {} } });

describe("몸 그림 부위 화면 — 증상 찾기", () => {
  it("이름으로 찾으면 원문처럼 '‘두통’ 4개'와 그 증상만 보이고, 고르면 답에 들어간다", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    expect(box).toHaveAttribute("placeholder", "증상 찾기 (예: 두통)");
    await user.type(box, "두통");
    expect(screen.getByText("‘두통’ 4개")).toBeInTheDocument();
    // 찾는 동안은 원문처럼 자주 고르는 증상 · 묶음 목록 대신 결과만
    expect(screen.queryByText("자주 고르는 증상")).toBeNull();
    expect(screen.queryByRole("button", { name: "입 마름" })).toBeNull();
    for (const t of ["두통", "생리 전후 두통", "편두통(한쪽 머리)", "두통이 있으면 메스꺼움"]) expect(screen.getByRole("button", { name: t })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "편두통(한쪽 머리)" }));
    expect((await api.check.draft())?.body.picks).toEqual({ "0.0.1": {} });
  });

  it("없으면 원문 빈 결과 글 · 지우면 목록이 돌아온다", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    await user.type(box, "쥐");
    expect(screen.getByText("‘쥐’ 이 부위에서 찾지 못했어요 · 아래 ‘그 밖에’에 써 주세요")).toBeInTheDocument();
    await user.clear(box);
    expect(screen.getByText("자주 고르는 증상")).toBeInTheDocument();
  });

  it("숨긴 증상은 찾아도 안 나오고 세지도 않는다 ('눈' → 1개)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "증상 찾기" }), "눈");
    expect(screen.getByText("‘눈’ 1개")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "눈 뒤가 빠질 듯 아픔" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "눈 피로" })).toBeNull();
  });

  it("다른 부위로 넘어가면 찾던 글은 비워진다 (원문 nextReg :22132 q='')", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0, 6], picks: {}, urgent: [], etc: {} } });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "증상 찾기" }), "쥐");
    await user.type(screen.getByRole("textbox", { name: /그 밖에 · 직접 쓰기/ }), "턱이 뻐근해요");
    await user.click(screen.getByRole("button", { name: /^다음( · 확인으로)?$/ }));
    expect(await h1("마음")).toBeInTheDocument();
    const box = screen.getByRole("searchbox", { name: "증상 찾기" });
    expect(box).toHaveValue("");
    expect(box).toHaveAttribute("placeholder", "증상 찾기 (예: 땀)");
  });

  it("결과 줄 알림 자리(aria-live)는 찾기 전부터 늘 있고 글만 바뀐다", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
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
    expect(await h1("마음")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "증상 찾기" }), "땀");
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "증상 찾기" })).toHaveValue("땀");
  });
});

describe("몸 그림 부위 화면 — 자주 고르는 증상 · 묶음", () => {
  it("제목 위에 원문처럼 '부위 n / m'", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0, 6], picks: {}, urgent: [], etc: {} } });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    expect(screen.getByText("부위 1 / 2")).toBeInTheDocument();
  });

  it("맨 위는 앞 4칸 + 5~8번째 가운데 고른 것 (원문 :25652)", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0], picks: { "0.1.0": {} }, urgent: [], etc: {} } });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    const top = within(screen.getByRole("group", { name: "자주 고르는 증상" }));
    expect(top.getAllByRole("button").map((b) => b.textContent?.replace(/^✓/, ""))).toEqual(["두통", "아침 얼굴 붓기", "입 마름", "어지러움"]);
  });

  it("맨 위에 있는 증상도 묶음 안에 그대로 있다 · 숨긴 증상은 펼친 묶음에도 없고 머리 숫자 = 목록 수 (사용자 판단 2026-12-17)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    const head = document.querySelectorAll("main details.check-group")[0] as HTMLDetailsElement;
    expect(head.querySelector("summary")).toHaveTextContent(/^머리 · 11개$/);
    await user.click(head.querySelector("summary")!);
    const g = within(head);
    expect(g.getAllByRole("button").filter((b) => b.classList.contains("ui-chip"))).toHaveLength(11);
    expect(g.getByRole("button", { name: "두통" })).toBeInTheDocument();
    expect(g.queryByRole("button", { name: "이마가 아픔" })).toBeNull();
  });

  it("묶음을 펴면 원문처럼 맨 위 줄 · 찾기 · 그 밖에 · 바로 진료를 숨기고, 접으면 돌아온다 (G-ik4 :35631)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(0) });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    const summary = document.querySelector("main details.check-group summary") as HTMLElement;
    await user.click(summary);
    expect(screen.queryByRole("searchbox", { name: "증상 찾기" })).toBeNull();
    expect(screen.queryByRole("group", { name: "자주 고르는 증상" })).toBeNull();
    expect(screen.queryByRole("group", { name: "바로 진료가 먼저인 증상" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: /그 밖에 · 직접 쓰기/ })).toBeNull();
    expect(screen.getByRole("button", { name: "이 부위 빼기" })).toBeInTheDocument();
    await user.click(summary);
    expect(screen.getByRole("searchbox", { name: "증상 찾기" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "자주 고르는 증상" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "바로 진료가 먼저인 증상" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /그 밖에 · 직접 쓰기/ })).toBeInTheDocument();
  });

  it("펼친 묶음은 14개씩 쪽으로 나누고 '이전 쪽 · n / m · 다음 쪽'으로 넘긴다 (decoSym :35759-35771)", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await atRegion(1) });
    expect(await h1("목 · 어깨")).toBeInTheDocument();
    const box = document.querySelector("main details.check-group") as HTMLDetailsElement;
    expect(box.querySelector("summary")).toHaveTextContent(/^목 · 어깨 · 18개$/);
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
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    await user.click(document.querySelector("main details.check-group summary") as HTMLElement);
    expect(screen.queryByRole("button", { name: "다음 쪽" })).toBeNull();
  });
});
