import { getTextSize, setTextSize } from "./textSize";

describe("글자 크게 보기", () => {
  afterEach(() => setTextSize("normal"));

  it("처음은 보통", () => {
    expect(getTextSize()).toBe("normal");
    expect(document.documentElement).not.toHaveAttribute("data-text-size");
  });

  it("켜면 html에 data-text-size=large (tokens.css가 --font-scale을 1.2로 바꾼다), 끄면 지운다", () => {
    setTextSize("large");
    expect(getTextSize()).toBe("large");
    expect(document.documentElement).toHaveAttribute("data-text-size", "large");
    setTextSize("normal");
    expect(document.documentElement).not.toHaveAttribute("data-text-size");
  });
});
