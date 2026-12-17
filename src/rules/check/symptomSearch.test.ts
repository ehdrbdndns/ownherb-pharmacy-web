// 증상 찾기 (티켓 #131) — 원문 listHTML :22163-22164 · 입력 :22226-22227. 실행 화면에서 읽은 결과(runtime-pin.json search)와 맞춘다.
import pin from "./original/runtime-pin.json";
import { SEARCH_LABEL, searchLine, searchPlaceholder, searchSyms, topOf } from "./symptoms";

const ids = (ri: number, sex: "여" | "남" | null, q: string) => searchSyms(ri, sex, q)?.map((s) => s.id) ?? null;

describe("증상 찾기 규칙", () => {
  it("빈 칸 · 띄어쓰기만이면 찾지 않는다(목록을 그대로 보인다)", () => {
    expect(searchSyms(0, "여", "")).toBeNull();
    expect(searchSyms(0, "여", "   ")).toBeNull();
  });

  it("이 부위 안에서 이름에 글자가 들어 있으면 찾는다 — 순서 · 결과는 원문 실행 화면에 보인 것과 같다", () => {
    for (const s of pin.search) {
      const sex = s.sex as "여" | "남";
      // 판단: 생리 답으로 저절로 고르는 칩(4.4.3)은 목록처럼 찾기에서도 숨김 · 생리 관련 두 증상은 남자에게 숨김(#38)
      const want = s.shown.filter((id) => id !== "4.4.3" && !(sex === "남" && ["0.0.14", "4.1.9"].includes(id)));
      expect([s.q, ids(s.ri, sex, s.q)]).toEqual([s.q, want]);
    }
  });

  it("결과 줄은 원문 문구 그대로, 개수는 보이는 증상만 센다(원문은 숨긴 증상까지 세어 '‘눈’ 15개'에 1개만 보였다)", () => {
    expect(searchLine("두통", 4)).toBe("‘두통’ 4개");
    expect(searchLine("눈", searchSyms(0, "여", "눈")!.length)).toBe("‘눈’ 1개");
    expect(searchLine("쥐", 0)).toBe("‘쥐’ 이 부위에서 찾지 못했어요 · 아래 ‘그 밖에’에 써 주세요");
    expect(searchLine(" 속 ", 2)).toBe("‘속’ 2개");
  });

  it("성별을 아직 모르면 여자 목록으로 찾고 고른다 (목록 symsOf와 같은 기준)", () => {
    expect(ids(4, null, "생리")).toEqual(ids(4, "여", "생리"));
    expect(topOf(4, null).map((s) => s.id)).toEqual(topOf(4, "여").map((s) => s.id));
  });

  it("입력 칸 안내 글은 부위마다 원문 예시 (:22180)", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(searchPlaceholder)).toEqual([
      "증상 찾기 (예: 두통)",
      "증상 찾기 (예: 저림)",
      "증상 찾기 (예: 속쓰림)",
      "증상 찾기 (예: 저림)",
      "증상 찾기 (예: 변비)",
      "증상 찾기 (예: 쥐)",
      "증상 찾기 (예: 땀)",
    ]);
    expect(SEARCH_LABEL).toBe("증상 찾기");
  });
});
