import { screen, within } from "@testing-library/react";
import { renderApp } from "../../test/renderApp";
import { MOCKUPS } from ".";

describe("대표 화면 시안 /mockups (시연 · 개발용, 전달 때 지움)", () => {
  it("화면 3가지마다 꼴이 다른 안 3개가 있다", () => {
    expect(MOCKUPS.map((s) => s.id)).toEqual(["check", "home", "pc"]);
    for (const s of MOCKUPS) {
      expect(s.options).toHaveLength(3);
      expect(new Set(s.options.map((o) => o.form)).size, s.id).toBe(3);
    }
  });

  it("모아 보기: 안마다 이름 · 좋은 점 · 약점, 휴대폰 · PC 틀을 나란히 보인다", async () => {
    const { user } = renderApp({ path: "/mockups" });
    expect(await screen.findByRole("heading", { level: 1, name: "대표 화면 시안" })).toBeInTheDocument();
    for (const s of MOCKUPS) {
      await user.click(screen.getByRole("button", { name: new RegExp(s.title.slice(0, 1)) }));
      expect(screen.getByRole("heading", { level: 2, name: s.title })).toBeInTheDocument();
      for (const o of s.options) {
        const card = screen.getByRole("article", { name: new RegExp(o.name.replace(/[|+()]/g, "\\$&")) });
        expect(within(card).getByText(new RegExp(`좋은 점: ${o.good}`))).toBeInTheDocument();
        const frames = within(card).getAllByTitle(new RegExp(o.name.replace(/[|+()]/g, "\\$&")));
        expect(frames.map((f) => f.getAttribute("src"))).toEqual([`/mockups/${s.id}/${o.id}`, `/mockups/${s.id}/${o.id}`]);
        expect(frames.map((f) => f.getAttribute("title"))).toEqual([`${o.name} · 휴대폰`, `${o.name} · PC`]);
      }
    }
  });

  it("주 메뉴 틀(AppShell) 밖이다", async () => {
    renderApp({ path: "/mockups" });
    await screen.findByRole("heading", { level: 1, name: "대표 화면 시안" });
    expect(screen.queryByTestId("main-nav")).not.toBeInTheDocument();
  });

  describe.each(MOCKUPS.flatMap((s) => s.options.map((o) => [`${s.id}/${o.id}`, s.id] as const)))("시안 %s", (path, screenId) => {
    it("제목이 있고 기울인 글씨 · 처방 이름 없이 그린다", async () => {
      const { container } = renderApp({ path: `/mockups/${path}` });
      expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
      expect(container.querySelector("i, em")).toBeNull();
      if (screenId !== "check") {
        expect(screen.getAllByText("김지수님을 위한 맞춤 한약").length).toBeGreaterThan(0);
        expect(screen.getAllByText(/8일째/).length).toBeGreaterThan(0);
        expect(screen.getAllByRole("button", { name: /^지금 컨디션 남기기/ })).toHaveLength(1);
        expect(screen.getByRole("region", { name: "이어서 받기 자리" })).toBeInTheDocument();
        // 오늘 복약은 시간표만 (원문과 같음)
        expect(screen.queryByRole("button", { name: /먹었어요|건너뛰기/ })).not.toBeInTheDocument();
        expect(screen.getAllByText(/오후 7:00/).length).toBeGreaterThan(0);
      }
    });
  });

  it("체크 안은 답하지 않은 질문이 있으면 다음으로 못 간다", async () => {
    const { user } = renderApp({ path: "/mockups/check/b" });
    expect(await screen.findByRole("button", { name: /^다음 \(남은 질문 \d+개\)$/ })).toBeDisabled();
    const card = screen.getByRole("region", { name: "잠들기 어려움" });
    await user.click(within(card).getByRole("button", { name: "1달 안" }));
    expect(within(card).getByRole("button", { name: "1달 안" })).toHaveAttribute("aria-pressed", "true");
  });

  it("체크 탭 안은 탭을 누르면 그 증상의 질문을 보인다", async () => {
    const { user } = renderApp({ path: "/mockups/check/c" });
    await user.click(await screen.findByRole("tab", { name: /잠들기 어려움/ }));
    expect(screen.getByRole("tabpanel", { name: "잠들기 어려움" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^다음 \(남은 질문/ })).toBeDisabled();
  });
});
