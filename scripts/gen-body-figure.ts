// 원문 v13.15R에서 몸 그림 자료를 뽑아 src/rules/check/figureData.ts를 만든다 (티켓 #132). 손으로 고치지 않는다.
// 실행: npm run gen:figure (node가 타입을 걷어 내고 바로 돌린다). 대조: src/rules/check/figureData.test.ts
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractFigure } from "../src/rules/check/original/extractFigure.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "raw/assignment/v3/ownherb-pharmacy-v13.15R.html";
const PATH = join(ROOT, "..", SOURCE);
if (!existsSync(PATH)) {
  console.error(`원문 파일이 없어요: ${PATH}\n저장소 맨 위 raw/에 원문이 있어야 다시 뽑을 수 있어요 (pharmacy-web만 받았으면 figureData.ts를 그대로 쓰세요).`);
  process.exit(1);
}
const buf = readFileSync(PATH);
const sha256 = createHash("sha256").update(buf).digest("hex");
const { body, pieces, heat } = extractFigure(buf.toString("utf8"));
// 자료 해시 — 원문 파일이 없어도 figureData.ts를 손으로 고쳤는지 시험이 잡는다
const dataSha = createHash("sha256").update(JSON.stringify({ pieces, heat, body })).digest("hex");

const out = `// 만든 파일 — 손으로 고치지 않는다. scripts/gen-body-figure.ts가 원문에서 뽑는다 (티켓 #132). 대조: figureData.test.ts
// 원문 ${SOURCE} (sha256 ${sha256})
// FIG_BODY = 원문 :22128 BODY (몸 그림 SVG 자료, viewBox 0 0 200 490) · FIG_PIECES = :22107-22112 PIECES · FIG_HEAT = :22131 HEAT
import type { FigureBody, FigurePiece } from "./original/extractFigure";

export const FIG_SOURCE = { file: ${JSON.stringify(SOURCE)}, sha256: ${JSON.stringify(sha256)} };

/** 아래 자료의 sha256 (JSON.stringify({ pieces, heat, body })) */
export const FIG_DATA_SHA256 = ${JSON.stringify(dataSha)};

export const FIG_PIECES: FigurePiece[] = ${JSON.stringify(pieces)};

export const FIG_HEAT: string[] = ${JSON.stringify(heat)};

export const FIG_BODY: FigureBody = ${JSON.stringify(body)};
`;
writeFileSync(join(ROOT, "src/rules/check/figureData.ts"), out);
console.log(`figureData.ts: 조각 ${pieces.length} · 자르기 ${Object.keys(body.PC).length} · sha256 ${sha256.slice(0, 12)}`);
