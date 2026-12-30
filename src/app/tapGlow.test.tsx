import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { tapGlow } from "./tapGlow";

const show = (disabled = false) =>
  render(
    <div onPointerDown={tapGlow("button")}>
      <button disabled={disabled}>다음</button>
      <p>글</p>
    </div>,
  );
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("누른 단추에 빛 표시가 붙고 0.7초 뒤 떨어진다. 다시 누르면 처음부터", () => {
  vi.useFakeTimers();
  show();
  const b = screen.getByRole("button");
  fireEvent.pointerDown(b);
  expect(b).toHaveAttribute("data-tap");
  vi.advanceTimersByTime(600);
  fireEvent.pointerDown(b);
  vi.advanceTimersByTime(600);
  expect(b).toHaveAttribute("data-tap");
  vi.advanceTimersByTime(100);
  expect(b).not.toHaveAttribute("data-tap");
});

it("동작 줄이기에서는 붙지 않는다 (큰 빛 상자가 남아 화면이 밀리고 단추가 안 눌리던 버그)", () => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") }));
  show();
  fireEvent.pointerDown(screen.getByRole("button"));
  expect(screen.getByRole("button")).not.toHaveAttribute("data-tap");
});

it("꺼진 단추 · 단추가 아닌 글에는 붙지 않는다", () => {
  show(true);
  fireEvent.pointerDown(screen.getByRole("button"));
  fireEvent.pointerDown(screen.getByText("글"));
  expect(document.querySelector("[data-tap]")).toBeNull();
});

it("넘치지 않는 스크롤 칸은 빛이 퍼지는 동안만 막대를 숨긴다 (큰 빛 때문에 스크롤 막대가 번쩍이지 않게)", () => {
  vi.useFakeTimers();
  render(
    <div data-testid="box" style={{ overflowY: "auto" }} onPointerDown={tapGlow("button")}>
      <button>켜기</button>
    </div>,
  );
  fireEvent.pointerDown(screen.getByRole("button"));
  expect(screen.getByTestId("box")).toHaveAttribute("data-tap-still");
  vi.advanceTimersByTime(700);
  expect(screen.getByTestId("box")).not.toHaveAttribute("data-tap-still");
});
