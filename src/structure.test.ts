// 구조 규칙: 가짜 구현(src/mock) · 시연 페이지(src/demo)은 한 곳(src/boot.tsx)에서만 끼운다.
// 화면 코드가 이 둘을 직접 가져오면 전달 때 지우는 순간 빌드가 깨진다.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const SRC = join(__dirname);
const REMOVABLE = ["mock", "demo"];
/** 지우는 폴더를 가져와도 되는 곳: 끼우는 한 곳 + 시험 도구 + 지우는 폴더끼리 */
const ALLOWED = (rel: string) =>
  rel === "boot.tsx" || rel.startsWith(`test${sep}`) || REMOVABLE.some((d) => rel.startsWith(d + sep)) || /\.test\.tsx?$/.test(rel);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

/** 지우는 폴더(mock · demo)를 가져오나 — 정적 import · export from · 동적 import("…") 모두 */
const importsRemovable = (code: string) => /(?:from\s+|import\s*\(\s*)["'][./]*\/?(mock|demo)(\/[^"']*)?["']/.test(code);

describe("구조", () => {
  it("가져오기 검사는 정적 · 동적 import를 모두 잡는다", () => {
    expect(importsRemovable(`import { createMock } from "./mock";`)).toBe(true);
    expect(importsRemovable(`export { DemoPanel } from "../demo/DemoPanel";`)).toBe(true);
    expect(importsRemovable(`const m = await import("./mock");`)).toBe(true);
    expect(importsRemovable(`const m = await import( '../../demo/DemoPanel' );`)).toBe(true);
    expect(importsRemovable(`import { x } from "./mockups-like";`)).toBe(false);
    expect(importsRemovable(`import { Button } from "../ui";`)).toBe(false);
  });

  it("화면 코드는 가짜 구현 · 시연 페이지를 가져오지 않는다 (src/boot.tsx 한 곳에서만 끼운다)", () => {
    const offenders = walk(SRC)
      .map((f) => relative(SRC, f))
      .filter((rel) => !ALLOWED(rel))
      .filter((rel) => {
        const code = readFileSync(join(SRC, rel), "utf8");
        return importsRemovable(code);
      });
    expect(offenders).toEqual([]);
  });

  it("main.tsx는 boot.tsx만 거쳐 구현을 받는다", () => {
    const main = readFileSync(join(SRC, "main.tsx"), "utf8");
    expect(main).toMatch(/from\s+["']\.\/boot["']/);
    expect(importsRemovable(main)).toBe(false);
  });
});
