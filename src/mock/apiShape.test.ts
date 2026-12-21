// 타입에서 읽은 서버 영역 · 함수(scripts/api-docs.mjs)가 가짜 서버가 실제로 가진 함수와 같은지 — 문서 해석기가 함수를 빠뜨리지 않았고,
// 가짜 구현이 타입에 없는 함수를 몰래 갖고 있지 않다는 것. (가짜 구현과 함께 걷어 내는 시험)
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createMemoryMock } from ".";

const ROOT = join(__dirname, "../..");

describe("API 묶음 모양", () => {
  it("타입의 영역 · 함수 = 가짜 서버의 영역 · 함수 (2단계까지 server 셋 + 6단계 course)", () => {
    const r = spawnSync(process.execPath, [join(ROOT, "scripts/api-docs.mjs"), "--json"], { cwd: ROOT, encoding: "utf8" });
    const parsed = JSON.parse(r.stdout) as Record<string, string[]>;
    const mock = createMemoryMock();
    const api = { server: mock.server, course: mock.api.course } as unknown as Record<string, Record<string, unknown>>;
    expect(Object.keys(parsed).sort()).toEqual(Object.keys(api).sort());
    for (const [area, fns] of Object.entries(parsed)) expect(fns.slice().sort(), area).toEqual(Object.keys(api[area]).sort());
  });
});
