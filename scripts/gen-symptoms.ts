// 원문 v13.15R에서 증상 자료를 뽑아 src/rules/check/symptomData.ts를 만든다 (티켓 #131). 손으로 고치지 않는다.
// 실행: npm run gen:symptoms (node가 타입을 걷어 내고 바로 돌린다). 대조: src/rules/check/symptomData.test.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractSymptoms } from "../src/rules/check/original/extract.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "raw/assignment/v3/ownherb-pharmacy-v13.15R.html";
const buf = readFileSync(join(ROOT, "..", SOURCE));
const html = buf.toString("utf8");
const sha256 = createHash("sha256").update(buf).digest("hex");
const { rows, pop, removed, hiddenUnlessPicked, periodChips } = extractSymptoms(html);

// 부위 이름은 원문 최종 7개 (:28077 v12.79 NM — 자료의 '상체' · '하체' · '몸 전체'를 화면에서 바꿔 부름)
const NM = /const NM = (\[[^\n]*\]);/.exec(html);
if (!NM) throw new Error("원문 :28077 NM 없음");
const regions = new Function(`return ${NM[1]}`)() as string[];

const lines = rows.map((o) => {
  const r = { ...o, pop: pop[o.id], ...(removed.has(o.id) ? { removed: true } : {}), ...(hiddenUnlessPicked.has(o.id) ? { hiddenUnlessPicked: true } : {}), ...(periodChips.has(o.id) ? { periodChip: true } : {}) };
  return `  ${JSON.stringify(r)},`;
});

const out = `// 만든 파일 — 손으로 고치지 않는다. scripts/gen-symptoms.ts가 원문에서 뽑는다 (티켓 #131). 대조: symptomData.test.ts
// 원문 ${SOURCE} (sha256 ${sha256})
// 증상 601 · 바로 진료(w) 21 · 분야 체크 새 번호(added) 7 = 629칸, 원문 IDX 순서. 뽑는 곳의 원문 줄은 original/extract.ts 머리말.
// 칸 뜻은 original/extract.ts OrigRow. 더한 것: pop = 원문 '많이 고른' 값(시연 시작값)
// removed = 처방 연결 없음(RM164 · RM172) · hiddenUnlessPicked = HIDE118 — 둘 다 묶음 밖(자주 고르는 증상 · 찾기)에서 숨김, 펼친 묶음 안에서는 원문처럼 보임(:35637)
// periodChip = 생리 답으로 채우는 증상(:25417 CHIP) — 고객 몸 그림에서 뺌
import type { OrigRow } from "./original/extract";

export type SymRow = OrigRow & { pop: number; removed?: true; hiddenUnlessPicked?: true; periodChip?: true };

export const SYM_SOURCE = { file: ${JSON.stringify(SOURCE)}, sha256: ${JSON.stringify(sha256)}, regions: ${JSON.stringify(regions)} };

export const SYM_DATA: SymRow[] = [
${lines.join("\n")}
];
`;
writeFileSync(join(ROOT, "src/rules/check/symptomData.ts"), out);
console.log(`symptomData.ts: ${rows.length}칸 (처방 연결 없음 ${removed.size} · 고르기 전 숨김 ${hiddenUnlessPicked.size})`);
