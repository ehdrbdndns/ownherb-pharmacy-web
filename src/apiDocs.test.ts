// API 문서 시험: 문서(docs/api-types.md · docs/api-bundle.md)가 src/api 타입과 같은지 확인한다.
// 해석기는 scripts/api-docs.mjs — 타입에서 문서를 뽑는다(`npm run docs:api`). 타입을 고치고 문서를 안 고치면 여기서 실패한다.
// 이 시험은 가짜 구현을 쓰지 않는다(걷어 낸 뒤에도 남는다). 해석기가 타입의 함수를 빠뜨리지 않았는지 가짜 구현과 견주는 시험은 src/mock/apiShape.test.ts.
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const ROOT = join(__dirname, "..");

describe("API 문서", () => {
  it("docs/api-types.md는 타입에서 뽑은 것과 같고, docs/api-bundle.md는 모든 함수 · 입력 · 출력 · 오류를 타입대로 적었다", () => {
    const r = spawnSync(process.execPath, [join(ROOT, "scripts/api-docs.mjs"), "--check"], { cwd: ROOT, encoding: "utf8" });
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });
});
