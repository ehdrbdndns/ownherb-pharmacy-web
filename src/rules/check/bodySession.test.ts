// 몸 그림 화면 사이에 이어지는 값 (#131) — 찾는 글 · '많이 고른' 더하기. 원문 ACT :22205-22226.
import { moveBodySession, newBodySession } from "./bodySession";
import type { Screen } from "./order";

const region = (ri: number): Screen => ({ id: `region:${ri}`, step: "region", arg: String(ri), title: "", region: ri });
const detail = (id: string): Screen => ({ id: `since:${id}`, step: "since", arg: id, title: "", region: Number(id.split(".")[0]) });
const other = (step: string): Screen => ({ id: step, step, title: "" });

describe("찾는 글 (원문 b.q)", () => {
  const s = { ...newBodySession(), q: "두통" };
  it("이전으로 가도 남는다 (b81Back · b81AnsPrev)", () => {
    expect(moveBodySession(s, region(2), detail("0.0.0"), "prev", []).q).toBe("두통");
    expect(moveBodySession(s, detail("0.0.0"), region(0), "prev", []).q).toBe("두통");
  });
  it("같은 부위의 자세히 화면으로 가면 남는다 (b81SymNext · b81AnsNext)", () => {
    expect(moveBodySession(s, region(0), detail("0.0.0"), "next", []).q).toBe("두통");
  });
  it("부위를 끝내고 다음 부위나 다음 단계로 가면 비운다 (nextReg)", () => {
    expect(moveBodySession(s, detail("0.0.0"), region(2), "next", []).q).toBe("");
    expect(moveBodySession(s, region(0), other("pri"), "next", []).q).toBe("");
    expect(moveBodySession(s, other("body"), region(0), "next", []).q).toBe("");
  });
  it("확인 화면에서 고치러 들어가면 비운다 (b81Edit)", () => {
    expect(moveBodySession(s, other("review"), region(0), "edit", []).q).toBe("");
  });
});

describe("'많이 고른' 더하기 (원문 b81Done → popAdd 한 번 :22224)", () => {
  it("몸 그림을 끝내고 앞으로 나갈 때 고른 증상마다 1, 한 번만", () => {
    const a = moveBodySession(newBodySession(), detail("0.0.0"), other("pri"), "next", ["0.0.0", "2.3.1"]);
    expect(a.popAdds).toEqual({ "0.0.0": 1, "2.3.1": 1 });
    expect(a.counted).toBe(true);
    const b = moveBodySession(a, detail("0.0.0"), other("pri"), "next", ["0.0.0", "2.3.1"]);
    expect(b.popAdds).toEqual({ "0.0.0": 1, "2.3.1": 1 });
  });
  it("#132: 부위를 마치고 '다른 부위는 어떠세요?'로 갈 때는 아직 — 그 화면을 지나 앞으로 나갈 때 더한다", () => {
    const a = moveBodySession(newBodySession(), detail("0.0.0"), other("more"), "next", ["0.0.0"]);
    expect(a.popAdds).toEqual({});
    expect(moveBodySession(a, other("more"), region(2), "next", ["0.0.0"]).popAdds).toEqual({});
    expect(moveBodySession(a, other("more"), other("pri"), "next", ["0.0.0"]).popAdds).toEqual({ "0.0.0": 1 });
  });
  it("몸 그림 안에서 옮기거나 뒤로 갈 때는 더하지 않는다", () => {
    expect(moveBodySession(newBodySession(), region(0), detail("0.0.0"), "next", ["0.0.0"]).popAdds).toEqual({});
    expect(moveBodySession(newBodySession(), region(0), other("body"), "prev", ["0.0.0"]).popAdds).toEqual({});
    expect(moveBodySession(newBodySession(), other("body"), region(0), "next", ["0.0.0"]).popAdds).toEqual({});
  });
});
