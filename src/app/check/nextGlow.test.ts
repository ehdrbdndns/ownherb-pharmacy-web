import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { nextTarget } from "./nextGlow";

const page = (html: string) => {
  const root = document.createElement("section");
  root.innerHTML = html;
  return root;
};
beforeEach(() => {
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => vi.restoreAllMocks());

const card = (id: string, on = false) => `<div class="who-slot"><button id="${id}" aria-pressed="${on}"></button></div>`;

it("빈 입력 칸이 있으면 그 칸, 다 채우면 없다", () => {
  const root = page(`<div class="who-cards">${card("a")}${card("b", true)}<div class="ui-field" id="f"><input></div></div>`);
  expect(nextTarget(root)?.id).toBe("f");
  root.querySelector("input")!.value = "김하준";
  expect(nextTarget(root)).toBeNull(); // 카드는 하나가 골라져 있다
});

it("아직 안 고른 첫 묶음. 260보다 높으면 그 묶음의 첫 칸만", () => {
  const root = page(`<div id="done"><button aria-pressed="true"></button></div><div id="g"><button id="first" aria-pressed="false"></button><button aria-pressed="false"></button></div>`);
  expect(nextTarget(root)?.id).toBe("g");
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
  expect(nextTarget(root)?.id).toBe("first");
});

it("머리 · 아래 띠의 단추와 빛이 없는 문 두 개('무엇부터 이야기할까요?')는 고르지 않는다", () => {
  expect(nextTarget(page(`<div class="check-foot"><button aria-pressed="false"></button></div><button class="check-door-btn" aria-pressed="false"></button>`))).toBeNull();
});
