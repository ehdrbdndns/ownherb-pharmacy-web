// 6단계 토큰 규칙 (티켓 #138): 6단계 틀(.s6) 안에서만 켜지고, 1 · 2단계 토큰(src/styles/tokens.css)은 건드리지 않는다.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { s6color, s6font, s6px, s6weight } from "./tokens";

const DIR = __dirname;
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : n.endsWith(".css") ? [p] : [];
  });
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const CSS = existsSync(join(DIR, "tokens.css")) ? strip(readFileSync(join(DIR, "tokens.css"), "utf8")) : "";
const decl = (name: string) => CSS.match(new RegExp(`${name}\\s*:\\s*([^;]+);`))?.[1].trim();
/** 규칙마다 [선택자, 본문] (@media 한 겹은 벗긴다) */
const rules = (css: string) => [...css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "").replace(/@media[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, "$1").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]] as const);

describe("6단계 토큰", () => {
  it("원문에서 잰 값 — 칸 #134744 · 금 단추 #C9A45C · 불편 강도 #EE7447 · 종이 #F5F1E8, 모서리 20 · 16 · 28", () => {
    expect(s6color).toMatchObject({ card: "#134744", gold: "#C9A45C", score: "#EE7447", paper: "#F5F1E8", chip: "#1A5550" });
    expect(decl("--s6-radius-card")).toBe("20px");
    expect(decl("--s6-radius-cell")).toBe("16px");
    expect(decl("--s6-radius-cta")).toBe("28px");
  });

  it("tokens.css = 표", () => {
    for (const [k, v] of Object.entries(s6color)) expect(decl(`--s6-${kebab(k)}`), k).toBe(v);
    for (const n of s6font) expect(decl(`--font-size-x${n}`), `x${n}`).toBe(`${n}px`);
    for (const n of s6px) expect(decl(`--s6-px-${n}`), `px ${n}`).toBe(`${n}px`);
    for (const [k, v] of Object.entries(s6weight)) expect(decl(`--s6-weight-${k}`), k).toBe(String(v));
  });

  it("6단계 폴더의 모든 *tokens.css는 .s6 안에서만 선언하고, 이름은 --s6-* · --font-size-x* 뿐 (지금 토큰을 덮지 않는다)", () => {
    const token = files(DIR).filter((f) => f.endsWith("tokens.css"));
    expect(token.length).toBeGreaterThan(0);
    for (const f of token)
      for (const [sel, body] of rules(strip(readFileSync(f, "utf8")))) {
        for (const s of sel.split(",")) expect(s.trim(), relative(DIR, f)).toMatch(/^(:root\[data-text-size="large"\] )?\.s6(\b|$)/);
        const names = [...body.matchAll(/([\w-]+)\s*:/g)].map((m) => m[1]).filter((n) => n.startsWith("--"));
        expect(names.filter((n) => !/^--(s6-|font-size-x\d)/.test(n)), relative(DIR, f)).toEqual([]);
      }
  });

  it("6단계 화면 · 부품 CSS의 선택자는 모두 .s6 로 시작하는 이름만 쓴다 (1 · 2단계 화면에 닿지 않는다)", () => {
    for (const f of files(DIR).filter((x) => !x.endsWith("tokens.css")))
      for (const [sel] of rules(strip(readFileSync(f, "utf8")))) for (const s of sel.split(/,(?![^(]*\))/)) expect(s, relative(DIR, f)).toMatch(/\.s6(\b|-)/);
  });
});
