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
const { rows, pop, hidden, fold } = extractSymptoms(html);

// 부위 이름은 원문 최종 7개 (:28077 v12.79 NM — 자료의 '상체' · '하체' · '몸 전체'를 화면에서 바꿔 부름)
const NM = /const NM = (\[[^\n]*\]);/.exec(html);
if (!NM) throw new Error("원문 :28077 NM 없음");
const regions = new Function(`return ${NM[1]}`)() as string[];

const lines = rows.map((o) => {
  const r = { ...o, pop: pop[o.id], ...(hidden.has(o.id) ? { hidden: true } : {}), ...(fold.has(o.id) ? { fold: true } : {}) };
  return `  ${JSON.stringify(r)},`;
});

const out = `// 만든 파일 — 손으로 고치지 않는다. scripts/gen-symptoms.ts가 원문에서 뽑는다 (티켓 #131). 대조: symptomData.test.ts
// 원문 ${SOURCE} (sha256 ${sha256})
// 증상 601 · 바로 진료(w) 21 · 분야 체크 새 번호(added) 7 = 629칸, 원문 IDX 순서. 뽑는 곳의 원문 줄은 original/extract.ts 머리말.
// id = 부위.묶음.번호(원문 그대로) · ri 부위 · gi/gn 원문 묶음 · k 핵심 18문항 · sx 증상 성별 · gsx 묶음 성별 · n90 원문 표시
// pop = 원문 '많이 고른' 값(시연 시작값) · hidden = 고객 화면에서 숨김(HIDE118 · RM164 · RM172) · fold = '더 자세히' 안에 접힘

export interface SymRow {
  id: string;
  t: string;
  ri: number;
  gi: number | null;
  gn: string | null;
  k?: string;
  sx?: string;
  gsx?: string;
  n90?: number;
  w?: true;
  added?: true;
  pop: number;
  hidden?: true;
  fold?: true;
}

export const SYM_SOURCE = { file: ${JSON.stringify(SOURCE)}, sha256: ${JSON.stringify(sha256)}, regions: ${JSON.stringify(regions)} };

export const SYM_DATA: SymRow[] = [
${lines.join("\n")}
];
`;
writeFileSync(join(ROOT, "src/rules/check/symptomData.ts"), out);
console.log(`symptomData.ts: ${rows.length}칸 (숨김 ${hidden.size} · 접힘 ${fold.size})`);
