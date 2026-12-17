// 몸 그림 부위 화면 — 증상 찾기 · 자주 고르는 증상 (티켓 #131). 이어서 하기 저장으로 부위 화면에서 시작해 눌러 본다.
import { screen } from "@testing-library/react";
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
  await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", start: "body", body: { none: true, regions: [], picks: {}, urgent: [], etc: {} }, ...answers });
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
});
