// CSS 규칙 시험 — 브라우저 없이 CSS 글을 읽어 확인한다 (실제 배치 측정은 e2e/parts.ego.js).
// ① tokens.css 값 = src/design/tokens.ts 값  ② 다른 CSS는 토큰 변수만 쓴다  ③ 동작 줄이기 · 깜빡임.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { LARGE_TEXT_SCALE, color, exact, fontSize, glow, glowColor, radius, size, space } from "../design/tokens";

const SRC = join(__dirname, "..");
const TOKENS_CSS = readFileSync(join(__dirname, "tokens.css"), "utf8");
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? cssFiles(p) : name.endsWith(".css") ? [p] : [];
  });
}
/** tokens.css 밖의 CSS (화면 · 부품 · 시연) */
const OTHER_CSS = cssFiles(SRC)
  .filter((f) => !f.endsWith("tokens.css"))
  .map((f) => ({ file: relative(SRC, f), css: stripComments(readFileSync(f, "utf8")) }));

/** 블록 하나의 본문: selector { … } (중첩 한 단계까지) */
function block(css: string, selector: string): string {
  const i = css.indexOf(selector);
  if (i < 0) return "";
  let depth = 0;
  const start = css.indexOf("{", i);
  for (let j = start; j < css.length; j++) {
    if (css[j] === "{") depth++;
    if (css[j] === "}" && --depth === 0) return css.slice(start + 1, j);
  }
  return "";
}
const decl = (css: string, name: string) => css.match(new RegExp(`${name}\\s*:\\s*([^;]+);`))?.[1].trim();

describe("tokens.css = 토큰 표", () => {
  const root = block(stripComments(TOKENS_CSS), ":root {");

  it("색 변수가 표와 같고 표 밖의 색 변수가 없다", () => {
    for (const [k, v] of Object.entries(color)) expect(decl(root, `--color-${kebab(k)}`)?.toUpperCase(), k).toBe(v);
    const declared = [...root.matchAll(/--color-([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect(declared.sort()).toEqual(Object.keys(color).map(kebab).sort());
  });

  it("글자 단계는 모두 배율 하나(--font-scale)를 곱한다", () => {
    expect(decl(root, "--font-scale")).toBe("1");
    for (const [k, v] of Object.entries(fontSize)) {
      expect(decl(root, `--font-size-${k}`), k).toBe(`calc(${v}px * var(--font-scale))`);
    }
  });

  it("글자 크게 보기를 켜면 배율이 1.2", () => {
    expect(decl(block(stripComments(TOKENS_CSS), ':root[data-text-size="large"]'), "--font-scale")).toBe(String(LARGE_TEXT_SCALE));
  });

  it("간격 · 누르는 영역 · 단추 높이(휴대폰 56 · PC 48)", () => {
    for (const [k, v] of Object.entries(space)) expect(decl(root, `--space-${k}`), `space ${k}`).toBe(`${v}px`);
    expect(decl(root, "--tap-min")).toBe(`${size.tapMin}px`);
    expect(decl(root, "--control-height")).toBe(`${size.controlHeight}px`);
    const pc = block(stripComments(TOKENS_CSS), "@media (min-width: 1024px)");
    expect(decl(pc, "--control-height")).toBe(`${size.controlHeightPc}px`);
  });

  it("몸 그림 확인 '이렇게 보낼게요' 크기 (#134): 4의 배수는 이름 붙은 크기, 4의 배수가 아닌 줄 사이 2는 exact", () => {
    expect(size).toMatchObject({ mapFigH: 300, mapMoreH: 52 });
    expect(decl(root, "--map-fig-h")).toBe(`${size.mapFigH}px`);
    expect(decl(root, "--map-more-h")).toBe(`${size.mapMoreH}px`);
    expect(exact).toMatchObject({ mapRowGap: 2 });
    expect(exact).not.toHaveProperty("mapFigH");
    expect(exact).not.toHaveProperty("mapMoreH");
    const css = OTHER_CSS.find((x) => x.file.endsWith("check.css"))!.css;
    const d = (sel: string, prop: string) => decl(block(css, sel), prop);
    expect(d(".check-fig--map .fig", "height")).toBe("var(--map-fig-h)");
    expect(d(".check-map-more.ui-btn", "min-height")).toBe("var(--map-more-h)");
    expect(d(".check-map-row", "gap")).toBe("var(--exact-map-row-gap) var(--space-1)");
    expect(block(css, '.check-map-sum[data-n="many"] .check-map-row')).not.toMatch(/min-height/);
  });

  it("원문 그대로 둔 크기(4의 배수 예외, #133 기본정보 · BMI 막대) = tokens.ts exact", () => {
    for (const [k, v] of Object.entries(exact)) expect(decl(root, `--exact-${kebab(k)}`), k).toBe(`${v}px`);
    const declared = [...root.matchAll(/--exact-([a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    expect(declared.sort()).toEqual(Object.keys(exact).map(kebab).sort());
  });

  it("은은한 빛은 tokens.ts glow 값(가운데 · 가운데 근처 지점 · 70% 0)대로 — 대비 시험이 같은 값으로 잰다", () => {
    expect(decl(root, "--glow-color")?.toUpperCase()).toBe(glowColor);
    const t = decl(root, "--glow-title") ?? "";
    expect(t).toContain(`var(--glow-color) ${glow.title.peak}%, transparent) 0%`);
    expect(t).toContain(`var(--glow-color) ${glow.title.mid}%, transparent) 42%`);
    expect(t).toContain("transparent 70%");
    const b = decl(root, "--glow-button") ?? "";
    expect(b).toContain(`var(--glow-color) ${glow.button.peak}%, transparent) 0%`);
    expect(b).toContain(`var(--glow-color) ${glow.button.mid}%, transparent) 38%`);
    expect(b).toContain("transparent 70%");
    expect(Number(decl(root, "--glow-button-opacity"))).toBeCloseTo(glow.button.still / 100, 5); // 동작 줄이기 때 멈춘 밝기
  });

  it("모서리 = 표 (원문 A: 0 위주)", () => {
    for (const [k, v] of Object.entries(radius)) expect(decl(root, `--radius-${k}`), k).toBe(v === 0 ? "0" : `${v}px`);
  });

  it("동작 줄이기를 켜면 움직임 시간이 0", () => {
    const reduce = block(stripComments(TOKENS_CSS), "@media (prefers-reduced-motion: reduce)");
    expect(decl(reduce, "--motion-duration")).toBe("0ms");
  });
});

describe("다른 CSS는 토큰만 쓴다", () => {
  it.each(OTHER_CSS)("$file: 색 값을 직접 쓰지 않는다", ({ css }) => {
    expect(css.match(/#[0-9a-fA-F]{3,8}\b|\b(rgb|rgba|hsl|hsla)\(/g) ?? []).toEqual([]);
  });

  it.each(OTHER_CSS)("$file: 글자 크기는 --font-size-* 변수만", ({ css }) => {
    const bad = [...css.matchAll(/font-size\s*:\s*([^;]+);/g)].map((m) => m[1].trim()).filter((v) => !/^(var\(--font-size-[a-z0-9]+\)|inherit)$/.test(v));
    expect(bad).toEqual([]);
  });

  it.each(OTHER_CSS)("$file: px 값은 4의 배수 (선 굵기 1~3px만 예외)", ({ css }) => {
    const bad = [...css.matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/g)].flatMap(([, prop, val]) =>
      [...val.matchAll(/(-?\d*\.?\d+)px/g)]
        .map((m) => Number(m[1]))
        .filter((n) => n % 4 !== 0 && !(/border|outline|box-shadow/.test(prop) && Math.abs(n) <= 3))
        .map((n) => `${prop}: ${n}px`),
    );
    expect(bad).toEqual([]);
  });
});

describe("기본정보 · BMI 막대는 원문 크기 (#133 리뷰 — 키운 것은 접근성 때문만)", () => {
  const CHECK = stripComments(readFileSync(join(SRC, "app/check/check.css"), "utf8"));
  const d = (sel: string, prop: string) => decl(block(CHECK, `${sel} {`), prop);
  it("막대 14 · 손잡이 26(가운데 -13 · 위 -6) · 칸 사이 10 · 막대 위 14 · 경계 글자 위 6 (원문 :35247-35257)", () => {
    expect(exact).toMatchObject({ bmiTrack: 14, bmiKnob: 26, bmiGap: 10, bmiTop: 14, bmiTickTop: 6 });
    expect(d(".check-bmi-track", "height")).toBe("var(--exact-bmi-track)");
    expect(d(".check-bmi-knob", "width")).toBe("var(--exact-bmi-knob)");
    expect(d(".check-bmi-knob", "margin-left")).toBe("calc(var(--exact-bmi-knob) / -2)");
    expect(d(".check-bmi-knob", "top")).toBe("calc((var(--exact-bmi-track) - var(--exact-bmi-knob)) / 2)");
    expect(d(".check-bmi", "gap")).toBe("var(--exact-bmi-gap)");
    expect(d(".check-bmi-z", "margin-top")).toBe("var(--exact-bmi-top)");
    expect(d(".check-bmi-ticks", "margin-top")).toBe("var(--exact-bmi-tick-top)");
  });
  it("이름표 · 지수 제목 · 아이 안내 15 · 큰 숫자 44 (원문 :35237 · :35249-35250 · :54269)", () => {
    expect(fontSize).toMatchObject({ label: 15, bmi: 44 });
    for (const sel of [".check-basic-label", ".check-bmi-h span", ".check-kidbmi"]) expect(d(sel, "font-size"), sel).toBe("var(--font-size-label)");
    expect(d(".check-bmi-h b", "font-size")).toBe("var(--font-size-bmi)");
  });
});

describe("움직임 · 깜빡임", () => {
  // 움직임은 두 파일에만: 1 · 2단계 = 여기 motion.css, 6단계 = src/app/stage6/motion.css (규칙은 그 옆 motion.test.ts)
  const STILL_CSS = OTHER_CSS.filter((f) => f.file !== join("app", "stage6", "motion.css") && f.file !== join("styles", "motion.css"));

  it("원문의 빛 (사용자 결정(2026-12-28)): 숨쉬기 4.2초 .55 ↔ 1, 켜질 때 1.3초 피어남 — 꺼진 단추에는 없다", () => {
    const M = OTHER_CSS.find((f) => f.file === join("styles", "motion.css"))!.css;
    expect(decl(block(stripComments(TOKENS_CSS), ":root {"), "--motion-breath")).toBe("4.2s cubic-bezier(0.45, 0, 0.55, 1)");
    expect(M).toMatch(/@keyframes glow-breath \{\s*0%,\s*100% \{\s*opacity: 0\.55;\s*\}\s*50% \{\s*opacity: 1;/);
    const endless = [...M.matchAll(/([^{}]+)\{([^{}]*infinite[^{}]*)\}/g)].map((m) => m[1].trim());
    expect(endless).toEqual([
      ".check .ui-btn--primary.ui-btn--block:not(:disabled)::before,\n.ui-sheet-foot > .ui-btn--primary:not(:disabled)::before",
      "[data-next]::before", // 지금 채울 곳 (b8glow)
      '.fig-part[role="button"]:not(.is-on, .is-hot) path',
      '.fig-part[role="button"].is-on path',
    ]);
  });

  it("원문의 누름 · 고름 · 체크 · 누른 자리 빛 · 진행 막대 · 몸 그림: 시간과 곡선이 원문 값", () => {
    const root = block(stripComments(TOKENS_CSS), ":root {");
    const want = {
      "--motion-press": "0.1s var(--motion-ease)",
      "--motion-ease": "cubic-bezier(0.22, 0.61, 0.36, 1)",
      "--motion-pick": "0.28s cubic-bezier(0.3, 1.5, 0.5, 1)",
      "--motion-check": "0.32s ease-out",
      "--motion-tap": "0.7s ease-out",
      "--motion-bar": "0.3s var(--motion-ease)",
      "--motion-part": "4.2s ease-in-out",
      "--motion-part-on": "2.4s ease-in-out",
    };
    for (const [k, v] of Object.entries(want)) expect(decl(root, k), k).toBe(v);
  });

  it.each(STILL_CSS)("$file: 끝없이 도는 애니메이션이 없다", ({ css }) => {
    expect(css).not.toMatch(/infinite/);
  });

  it.each(STILL_CSS)("$file: transition · animation 시간은 --motion-* 토큰만", ({ css }) => {
    const bad = [...css.matchAll(/(transition|animation)(-duration)?\s*:\s*([^;]+);/g)]
      .map((m) => m[3].trim())
      .filter((v) => !/^none\b/.test(v) && !/var\(--motion-[a-z-]+\)/.test(v));
    expect(bad).toEqual([]);
  });

  it("뼈대 화면 덩어리는 움직이지 않는다 (반짝임 · 숨쉬기 없음)", () => {
    const UI = stripComments(readFileSync(join(__dirname, "ui.css"), "utf8"));
    expect(UI).not.toMatch(/\.ui-skeleton[^{]*\{[^}]*(animation|transition)/);
  });

  it("동작 줄이기를 켜면 모든 요소의 transition · animation을 끈다", () => {
    const all = OTHER_CSS.map((f) => f.css).join("\n");
    const reduce = block(all, "@media (prefers-reduced-motion: reduce)");
    expect(reduce).toMatch(/\*,\s*\*::before,\s*\*::after\s*\{[^}]*animation:\s*none\s*!important;[^}]*transition:\s*none\s*!important;/);
  });
});

describe("스크롤바 숨기기 (전역, 스크롤은 그대로)", () => {
  const APP = stripComments(readFileSync(join(__dirname, "app.css"), "utf8"));

  it("문서 전체 · 안쪽 스크롤 영역 모두 scrollbar-width: none + ::-webkit-scrollbar { display: none }", () => {
    expect(decl(block(APP, "* {"), "scrollbar-width")).toBe("none");
    expect(decl(block(APP, "*::-webkit-scrollbar {"), "display")).toBe("none");
  });

  it("overflow: hidden으로 스크롤 자체를 막는 규칙을 html · body · 전체에 걸지 않는다", () => {
    for (const sel of ["html,\nbody {", "html {", "body {", "* {"]) expect(decl(block(APP, sel), "overflow") ?? "").not.toMatch(/hidden/);
  });
});

describe("부품 누르는 영역 · 입력 글자 (ui.css)", () => {
  const UI = stripComments(readFileSync(join(__dirname, "ui.css"), "utf8"));
  const TAP = /^var\(--(tap-min|control-height)\)$/;

  it("칩 최소 높이 52 (원문 v13.69R 고르는 칸)", () => {
    expect(decl(block(UI, ".ui-chip {"), "min-height")).toBe("calc(var(--space-12) + var(--space-1))");
  });

  it.each([".ui-btn {", ".ui-field-input {", ".ui-check {"])("%s 최소 높이 ≥ 44 (--tap-min · --control-height)", (sel) => {
    expect(decl(block(UI, sel), "min-height"), sel).toMatch(TAP);
  });

  it("스위치: 누르는 곳 ≥ 44 × 44", () => {
    const b = block(UI, ".ui-switch {");
    expect(decl(b, "min-height")).toMatch(TAP);
    expect(decl(b, "min-width")).toBeTruthy();
  });

  it.each([".ui-btn {", ".ui-chip {"])("%s 최소 너비 ≥ 44", (sel) => {
    expect(decl(block(UI, sel), "min-width"), sel).toMatch(TAP);
  });

  it("체크 칸의 진짜 input은 줄 전체를 덮는다 (누르는 곳 = 줄)", () => {
    const b = block(UI, ".ui-check-input {");
    expect(decl(b, "position")).toBe("absolute");
    expect(decl(b, "inset")).toBe("0");
  });

  it("입력 칸 글자 = --font-size-input (16)", () => {
    expect(decl(block(UI, ".ui-field-input {"), "font-size")).toBe("var(--font-size-input)");
  });

  it("'무엇부터 이야기할까요?' 고른 뒤 작은 탭: 탭 둘은 반씩 · 탭 안 제목 아래 설명 (사용자 결정 2026-12-18 — 한 줄로 나란히 두지 않는다)", () => {
    const check = OTHER_CSS.find((f) => f.file.endsWith("check.css"))!.css;
    expect(decl(block(check, ".check-door-tabs {"), "grid-template-columns")).toBe("repeat(2, minmax(0, 1fr))");
    expect(decl(block(check, ".check-door-tab {"), "grid-template-columns")).toBe("minmax(0, 1fr)");
  });

  it("입력 칸에 들어가면 네모 테두리 없이 밑줄만 두껍고 밝게 (사용자 결정 2026-12-18 — 초점은 밑줄로 보인다)", () => {
    const b = block(UI, ".ui-field-input:focus-visible,");
    expect(decl(b, "outline")).toBe("none");
    expect(decl(b, "border-bottom-color")).toBe("var(--color-focus)");
    expect(decl(b, "border-bottom-width")).toBe("var(--border-width-strong)");
    const check = OTHER_CSS.find((f) => f.file.endsWith("check.css"))!.css;
    expect(decl(block(check, ".check-hw-input:focus-visible {"), "outline")).toBe("none");
    expect(decl(block(check, ".check-hw:focus-within {"), "border-bottom-color")).toBe("var(--color-focus)");
  });
});

describe("누른 뒤 테두리가 남지 않는다 (#135 — 터치 화면은 :hover가 눌린 채 남는다)", () => {
  /** @media (hover: hover) 블록 밖에 있는 :hover 선택자. 주석 · 문자열 안 괄호는 빼고 센다 · `not (hover: hover)`는 hover 블록이 아니다 */
  function looseHovers(raw: string): string[] {
    const css = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
    const out: string[] = [];
    let depth = 0;
    const media: boolean[] = [];
    let sel = "";
    for (let i = 0; i < css.length; i++) {
      const c = css[i];
      if (c === "{") {
        const head = sel.trim();
        media.push(/^@media\b(?![^{]*\bnot\b)[^{]*\(\s*hover\s*:\s*hover\s*\)/.test(head));
        if (!head.startsWith("@") && head.includes(":hover") && !media.slice(0, depth).some(Boolean)) out.push(head);
        depth++;
        sel = "";
      } else if (c === "}") {
        depth--;
        media.pop();
        sel = "";
      } else if (c === ";") sel = "";
      else sel += c;
    }
    return out;
  }

  it("검사기: 문자열 · 주석 안 괄호에 속지 않고, not (hover: hover)는 밖으로 친다", () => {
    expect(looseHovers('@media (hover: hover) { .a::after { content: "}"; } .a:hover { color: red; } }')).toEqual([]);
    expect(looseHovers("/* { */ @media (hover: hover) { .a:hover { color: red; } }")).toEqual([]);
    expect(looseHovers("@media not (hover: hover) { .a:hover { color: red; } }")).toEqual([".a:hover"]);
    expect(looseHovers("@media (hover: none) { .a:hover { color: red; } }")).toEqual([".a:hover"]);
    expect(looseHovers(".b { content: '{'; } .a:hover { color: red; }")).toEqual([".a:hover"]);
  });

  it.each(OTHER_CSS.map((x) => [x.file, x.css] as const))("%s: :hover는 @media (hover: hover) 안에만", (_f, css) => {
    expect(looseHovers(css)).toEqual([]);
  });
});

describe("잠깐 알림은 떠 있는 칸 — 나타나고 사라질 때 화면이 밀리지 않는다 (원문 .toast :103 position absolute · bottom 110)", () => {
  const CHECK = stripComments(readFileSync(join(SRC, "app/check/check.css"), "utf8"));
  it("원문 v13.69R에 뜬 모습 그대로: 판 없이 뒤가 흐려지고 아래 청록 선 (밝은 판에 흰 글씨가 되어 안 읽히던 버그)", () => {
    const b = block(CHECK, ".check-status {");
    expect(b).not.toMatch(/background:/);
    expect(b).toContain("backdrop-filter: blur(8px)");
    expect(b).toContain("inset 0 -2px 0 var(--color-accent)");
  });
  it(".check-status는 고정 위치 · 누를 수 없음", () => {
    const b = block(CHECK, ".check-status {");
    expect(b).toMatch(/position:\s*fixed/);
    expect(b).toMatch(/pointer-events:\s*none/);
  });
});

describe("홈 '여기까지 보내기' 알림은 카드를 가리지 않는다 (버그 고침 — 원문에도 있음)", () => {
  const CHECK = stripComments(readFileSync(join(SRC, "app/check/check.css"), "utf8"));
  it(".home-check-flash는 글줄 흐름 안 (떠 있지 않음)", () => {
    const b = block(CHECK, ".home-check-flash {");
    expect(b).toMatch(/margin/);
    expect(b).not.toMatch(/position:\s*(fixed|absolute|sticky)/);
  });
});
