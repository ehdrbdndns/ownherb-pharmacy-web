// 시연 판 · 부품 모음 · 시안 화면을 뺀 고객 화면에 시연 흔적(문구 · 단추)이 남지 않는지 (전달 조건, docs/remove-mock.md).
// 전달 상태 = boot.tsx가 overlay · routes를 비우는 것과 같다 → App을 그것 없이 그려서 본다.
// (빌드 결과에 남은 흔적은 npm run check:removable이 따로 잡는다.)
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { App } from "./app/App";
import { AppProviders } from "./app/AppProviders";
import { createMemoryMock } from "./mock";

/** 시연 판 · 부품 모음 · 시안 화면에만 있는 글 (고객 화면에는 나오지 않는다) */
const DEMO_ONLY = ["시연", "부품 모음", "날짜 넘기기", "넘길 날수", "보호자 동의함", "답 넣기", "방문 3시간 전으로", "보류 풀기"];
const ROUTES = ["/", "/consult", "/consult/ask", "/progress", "/me", "/book", "/book/link", "/book/confirm", "/check", "/check-in", "/condition", "/parts", "/mockups"];

describe("전달 상태(시연 판 없음)의 고객 화면", () => {
  it.each(ROUTES)("%s — 시연 판 · 단추 · 문구가 없다", async (path) => {
    const mock = createMemoryMock({ now: new Date("2026-12-14T00:00:00Z") });
    const { container } = render(
      <MemoryRouter initialEntries={[path]}>
        <AppProviders api={mock.api} clock={mock.clock}>
          <App />
        </AppProviders>
      </MemoryRouter>,
    );
    // 불러오는 동안의 뼈대 화면이 끝날 때까지 기다린 뒤 본다 (뼈대가 없는 화면은 바로 통과)
    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull(), { timeout: 2000 });
    expect(container.querySelector('[data-testid^="demo"], [aria-label="시연 판"], .demo-panel')).toBeNull();
    expect(document.documentElement.hasAttribute("data-demo")).toBe(false);
    for (const word of DEMO_ONLY) expect(document.body.textContent ?? "", word).not.toContain(word);
  });
});
