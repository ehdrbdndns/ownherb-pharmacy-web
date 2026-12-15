// 내 정보 '앱 동의' 한 줄 → /me/consent (필수 글 · 선택 스위치 · 자세히 펼침) — 메모리 가짜 구현 위에서 화면을 눌러 확인한다.
import { screen, within } from "@testing-library/react";
import { createMemoryMock } from "../../mock";
import { APP_CONS, APP_CONS_RETRACT } from "../../rules/check/consent";
import { linkedMock } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });

describe("내 정보의 '앱 동의' 한 줄", () => {
  it("이름 · 짧은 상태(선택 n / 5) · › 한 줄만 있고, 동의 항목은 펼쳐져 있지 않다", async () => {
    renderApp({ path: "/me", mock: linkedMock({ now: NOW }) });
    await h1("내 정보");
    const row = await screen.findByTestId("consent-row");
    expect(row).toHaveAttribute("href", "/me/consent");
    expect(row).toHaveTextContent("앱 동의");
    expect(row).toHaveTextContent("선택 0 / 5");
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /광고성/ })).toBeNull();
    expect(screen.queryByText(/자세히 보기 ·/)).toBeNull();
  });

  it("선택 동의를 켜면 한 줄의 상태가 바뀐다 (선택 1 / 5)", async () => {
    const { user } = renderApp({ path: "/me", mock: linkedMock({ now: NOW }) });
    await user.click(await screen.findByTestId("consent-row"));
    await h1("앱 동의");
    await user.click(screen.getByRole("switch", { name: "알림 · 앱 점검 받기" }));
    await user.click(screen.getByRole("link", { name: "‹ 내 정보" }));
    expect(await screen.findByTestId("consent-row")).toHaveTextContent("선택 1 / 5");
  });

  it("앱 동의를 아직 안 한 사람은 '아직 안 했어요'", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });
    renderApp({ path: "/me", mock });
    expect(await screen.findByTestId("consent-row")).toHaveTextContent("아직 안 했어요");
  });
});

describe("앱 동의 화면 (/me/consent)", () => {
  it("필수 셋은 '필수 · 동의함' 아래 글로만 — 스위치 · 체크 칸이 없다", async () => {
    renderApp({ path: "/me/consent", mock: linkedMock({ now: NOW }) });
    await h1("앱 동의");
    const req = screen.getByRole("region", { name: "필수 · 동의함" });
    const names = APP_CONS.filter((c) => c.req).map((c) => c.t);
    expect(names).toHaveLength(3);
    for (const t of names) expect(within(req).getByRole("button", { name: t })).toBeInTheDocument();
    expect(within(req).queryByRole("switch")).toBeNull();
    expect(within(req).queryByRole("checkbox")).toBeNull();
  });

  it("선택 다섯은 스위치(aria-checked) — 켜면 저장되고 알려 준다, 끄면 다시 꺼진다", async () => {
    const { user, api } = renderApp({ path: "/me/consent", mock: linkedMock({ now: NOW }) });
    await h1("앱 동의");
    const opt = screen.getByRole("region", { name: "선택" });
    expect(within(opt).getAllByRole("switch")).toHaveLength(5);
    const mkt = within(opt).getByRole("switch", { name: "광고성 정보 받기" });
    expect(mkt).toHaveAttribute("aria-checked", "false");
    expect(mkt).toHaveTextContent("");

    await user.click(mkt);
    expect(await screen.findByText("광고성 정보 받기: 동의로 바꿨어요")).toBeInTheDocument();
    expect((await api.link.consent())?.opt.mkt).toBe(true);
    expect(screen.getByRole("switch", { name: "광고성 정보 받기" })).toHaveAttribute("aria-checked", "true");

    await user.click(screen.getByRole("switch", { name: "광고성 정보 받기" }));
    expect(await screen.findByText("광고성 정보 받기: 동의 안 함으로 바꿨어요")).toBeInTheDocument();
    expect((await api.link.consent())?.opt.mkt).toBe(false);
  });

  it("키보드(Space)로도 스위치를 켠다", async () => {
    const { user, api } = renderApp({ path: "/me/consent", mock: linkedMock({ now: NOW }) });
    await h1("앱 동의");
    screen.getByRole("switch", { name: "점검 답을 경과 기록으로 저장" }).focus();
    await user.keyboard(" ");
    expect(await screen.findByText(/동의로 바꿨어요/)).toBeInTheDocument();
    expect((await api.link.consent())?.opt.track).toBe(true);
  });

  it("줄마다 '자세히 보기 · 항목 이름'을 되풀이하지 않고, 줄(›)을 누르면 법정 고지가 펼쳐진다 (하나씩)", async () => {
    const { user } = renderApp({ path: "/me/consent", mock: linkedMock({ now: NOW }) });
    await h1("앱 동의");
    expect(screen.queryByText(/자세히 보기 ·/)).toBeNull();
    expect(screen.queryByText("보유 · 이용 기간")).toBeNull();

    const mkt = APP_CONS.find((c) => c.k === "mkt")!;
    const line = screen.getByTestId("consent-mkt");
    const expander = within(line).getByRole("button", { name: mkt.t });
    expect(expander).toHaveAttribute("aria-expanded", "false");
    await user.click(expander);
    expect(expander).toHaveAttribute("aria-expanded", "true");
    for (const [k] of mkt.rows) expect(within(line).getByText(k)).toBeInTheDocument();
    expect(within(line).getByText(mkt.law)).toBeInTheDocument();
    expect(within(line).getByText(mkt.no)).toBeInTheDocument();

    // 다른 줄(필수)을 열면 앞의 것은 접힌다
    const age = screen.getByTestId("consent-age");
    await user.click(within(age).getByRole("button", { name: /만 14세 이상입니다/ }));
    expect(within(age).getByText("개인정보 보호법 제22조의2")).toBeInTheDocument();
    expect(within(line).queryByText(mkt.law)).toBeNull();
  });

  it("맨 아래에 '언제든 철회' 안내가 있다", async () => {
    renderApp({ path: "/me/consent", mock: linkedMock({ now: NOW }) });
    await h1("앱 동의");
    expect(screen.getByText(APP_CONS_RETRACT)).toBeInTheDocument();
  });

  it("앱 동의를 아직 안 했으면 안내만", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });
    renderApp({ path: "/me/consent", mock });
    await h1("앱 동의");
    expect(screen.getByText(/아직 앱 동의를 하지 않았어요/)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
  });
});
