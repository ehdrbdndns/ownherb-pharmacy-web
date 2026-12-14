import { screen, within } from "@testing-library/react";
import { renderApp } from "../test/renderApp";

describe("부품 모음 화면 /parts (시연 · 개발용, 전달 때 지움)", () => {
  afterEach(() => document.documentElement.removeAttribute("data-text-size"));

  it("모든 기본 부품을 한 화면에 보여 준다", async () => {
    renderApp({ path: "/parts" });
    expect(await screen.findByRole("heading", { level: 1, name: "부품 모음" })).toBeInTheDocument();
    for (const name of ["단추", "칩", "입력 칸", "체크 칸", "카드", "알림 카드", "뼈대 화면", "색 표", "글자 단계"]) {
      expect(screen.getByRole("region", { name }), name).toBeInTheDocument();
    }
    const buttons = screen.getByRole("region", { name: "단추" });
    expect(within(buttons).getByRole("button", { name: "다음" })).toBeInTheDocument();
    expect(within(buttons).getByRole("button", { name: "다음 (꺼짐)" })).toBeDisabled();
    expect(screen.getByRole("status", { name: "불러오는 중" })).toBeInTheDocument();
  });

  it("'글자 크게 보기'를 켜면 html에 data-text-size=large, 끄면 지운다", async () => {
    const { user } = renderApp({ path: "/parts" });
    const toggle = await screen.findByRole("checkbox", { name: "글자 크게 보기 (1.2배)" });
    await user.click(toggle);
    expect(document.documentElement).toHaveAttribute("data-text-size", "large");
    await user.click(toggle);
    expect(document.documentElement).not.toHaveAttribute("data-text-size");
  });

  it("'휴대폰 너비로 보기'를 켜면 390px 틀 안에 그린다", async () => {
    const { user } = renderApp({ path: "/parts" });
    await user.click(await screen.findByRole("checkbox", { name: "휴대폰 너비로 보기 (390px)" }));
    expect(screen.getByTestId("parts-frame")).toHaveAttribute("data-frame", "phone");
  });

  it("주 메뉴 틀(AppShell) 밖이다", async () => {
    renderApp({ path: "/parts" });
    await screen.findByRole("heading", { level: 1, name: "부품 모음" });
    expect(screen.queryByRole("navigation", { name: "주 메뉴" })).not.toBeInTheDocument();
  });
});
