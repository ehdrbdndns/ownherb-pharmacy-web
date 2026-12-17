// 몸 그림 자료 원문 대조 (티켓 #132). 원문 파일이 있을 때만 다시 뽑아 앱 자료(figureData.ts)와 한 칸씩 맞춘다.
// (원문은 저장소 맨 위 raw/에 있다 — pharmacy-web만 따로 받으면 없음. 그때는 sha256 고정값만 본다)
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FIG_BODY, FIG_DATA_SHA256, FIG_HEAT, FIG_PIECES, FIG_SOURCE } from "./figureData";
import { extractFigure } from "./original/extractFigure";
import { SYM_SOURCE } from "./symptomData";

const ORIGINAL = join(__dirname, "../../../..", FIG_SOURCE.file);
const HAS_ORIGINAL = existsSync(ORIGINAL);

it("증상 자료와 같은 원문 파일에서 뽑았다", () => {
  expect(FIG_SOURCE).toEqual({ file: SYM_SOURCE.file, sha256: SYM_SOURCE.sha256 });
});

it("figureData.ts는 만든 그대로다 — 자료 해시 고정값 (원문 파일이 없어도 손으로 고친 것을 잡는다)", () => {
  const sha = createHash("sha256").update(JSON.stringify({ pieces: FIG_PIECES, heat: FIG_HEAT, body: FIG_BODY })).digest("hex");
  expect(sha).toBe(FIG_DATA_SHA256);
});

describe.skipIf(!HAS_ORIGINAL)(`원문 파일 다시 뽑기 (${FIG_SOURCE.file} 있을 때만)`, () => {
  it("sha256이 같고, 다시 뽑은 BODY · PIECES · HEAT = 앱 자료 (만든 뒤 손대지 않음)", () => {
    const buf = readFileSync(ORIGINAL);
    expect(createHash("sha256").update(buf).digest("hex")).toBe(FIG_SOURCE.sha256);
    const o = extractFigure(buf.toString("utf8"));
    expect(FIG_BODY).toEqual(o.body);
    expect(FIG_PIECES).toEqual(o.pieces);
    expect(FIG_HEAT).toEqual(o.heat);
  });
});
