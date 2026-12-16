// /book 아래 띠 · 대상 칩 CSS (QA 11 · 12) — 브라우저 없이 CSS 글을 읽어 확인한다 (실제 배치는 e2e).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CSS = readFileSync(join(__dirname, "booking.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** 맨 처음 나오는 selector { … } 본문 (미디어 쿼리 밖) */
const rule = (selector: string) => CSS.match(new RegExp(`(^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[2] ?? "";

describe("/book 아래 띠 (book-bar)", () => {
  it("휴대폰: 아래 탭 높이 + 탭 위 선만큼만 띄운다 — 탭과 띠 사이에 틈이 없다", () => {
    expect(rule(".book-bar")).toMatch(/bottom:\s*calc\(var\(--shell-tab-height\) \+ var\(--border-width\) \+ env\(safe-area-inset-bottom\)\);/);
  });

  it("불투명한 바탕 · 둥근 모서리 없음 (모서리로 뒤 칸이 비치지 않게)", () => {
    expect(rule(".book-bar")).toMatch(/background:\s*var\(--color-bg\);/);
    expect(rule(".book-bar")).not.toMatch(/border-radius/);
  });

  it("한 줄로: 줄바꿈하지 않고 단추 줄은 줄지 않는다 (글자 크게 보기에서도 두 줄 띠가 되지 않게)", () => {
    expect(rule(".book-bar")).not.toMatch(/flex-wrap:\s*wrap/);
    expect(rule(".book-bar .ui-row")).toMatch(/flex-wrap:\s*nowrap;/);
    expect(rule(".book-picked")).toMatch(/min-width:\s*0;/);
  });

  it("탭 없는 틀에서는 화면 맨 아래에 붙는다", () => {
    expect(rule(".onb .book-bar")).toMatch(/bottom:\s*0;/);
  });
});

describe("대상 칩 (본인 · 아이 · 다른 분)", () => {
  it("고르지 않은 칩도 ✓ 자리를 비워 둔다 — 고를 때 너비가 튀지 않게", () => {
    const r = rule('.book-who-chips .ui-chip:not([aria-pressed="true"])::before');
    expect(r).toMatch(/content:\s*"✓";/);
    expect(r).toMatch(/visibility:\s*hidden;/);
  });
});
