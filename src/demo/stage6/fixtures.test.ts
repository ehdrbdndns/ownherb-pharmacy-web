import { demoCustomer, variants } from "./fixtures";

describe("6단계 고정 자료", () => {
  it("원문 시연 손님과 같은 값", () => {
    expect(demoCustomer.discomforts.map((d) => [d.name, d.pre, d.consult])).toEqual([["아침 얼굴 붓기", 9, 9], ["식후 더부룩", null, 3]]);
    expect(demoCustomer.answers.map((a) => a.scores)).toEqual([[8, 2], [7, 1], [6, 0]]);
    expect(variants.four.discomforts).toHaveLength(4);
  });
  it("처방 이름이 없다 — 어느 상태에도", () => {
    const all = JSON.stringify([demoCustomer, variants]);
    expect(all).not.toMatch(/R13|rx|처방명/i);
    expect(Object.keys(demoCustomer.prescription).sort()).toEqual(["date", "form", "herbs"]);
  });
});
