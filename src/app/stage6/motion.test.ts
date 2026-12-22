// 6단계 움직임 (티켓 #138, decisions 12): 원문을 띄워 프레임마다 잰 값. 움직이는 것은 아래 단추의 금빛 번짐뿐이다.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "motion.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = readFileSync(join(__dirname, "tokens.css"), "utf8");

it("숨쉬기 4.2초 · .55 → 1 → .55, 켜질 때 1.3초 피어남", () => {
  expect(tokens).toMatch(/--s6-motion-breath: 4\.2s cubic-bezier\(0\.45, 0, 0\.55, 1\);/);
  expect(tokens).toMatch(/--s6-motion-bloom: 1\.3s /);
  expect(css).toMatch(/@keyframes s6-breath \{\s*0%,\s*100% \{\s*opacity: 0\.55;\s*\}\s*50% \{\s*opacity: 1;/);
});

it("끝없이 도는 것은 금빛 번짐(질문 첫 칸 · 아래 단추)의 숨쉬기뿐", () => {
  const animated = [...css.matchAll(/([^{}]+)\{\s*animation:([^;]+);/g)].map((m) => m[1].trim());
  expect(animated).toEqual(['.s6-ask-cats:not(:has([aria-pressed="true"])) button:first-child::before', ".s6-foot-row[data-glow]::before", ".s6-foot-btn[data-ready]::before"]);
  expect(css.match(/infinite/g)).toHaveLength(3);
  expect(css.match(/s6-breath var\(--s6-motion-breath\)[^,;]* infinite/g)).toHaveLength(3);
});

it("동작 줄이기: 번짐은 .85로 멈추고 테두리 빛은 없다", () => {
  const reduce = tokens.slice(tokens.indexOf("@media (prefers-reduced-motion: reduce)"));
  expect(reduce).toMatch(/--s6-glow-still: 0\.85;\s*--s6-gleam: none;/);
  const frame = readFileSync(join(__dirname, "frame.css"), "utf8");
  expect(frame.match(/opacity: var\(--s6-glow-still\)/g)).toHaveLength(2);
});
