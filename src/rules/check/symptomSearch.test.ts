// 증상 찾기 (티켓 #131) — 원문 listHTML :22163-22164 · 입력 :22226-22227. 실행 화면에서 읽은 결과(runtime-pin.json search)와 맞춘다.
import pin from "./original/runtime-pin.json";
import { AUTO, FEM_EXTRA, SEARCH_LABEL, searchLine, searchPlaceholder, searchSyms, topOf } from "./symptoms";

const ids = (ri: number, sex: "여" | "남" | null, q: string, picked: string[] = []) => searchSyms(ri, sex, q, picked)?.map((s) => s.id) ?? null;

describe("증상 찾기 규칙", () => {
  it("빈 칸 · 띄어쓰기만이면 찾지 않는다(목록을 그대로 보인다)", () => {
    expect(searchSyms(0, "여", "")).toBeNull();
    expect(searchSyms(0, "여", "   ")).toBeNull();
  });

  it("이 부위 안에서 이름에 글자가 들어 있으면 찾는다 — 순서 · 결과는 원문 실행 화면에 보인 것과 같다", () => {
    for (const s of pin.search) {
      const sex = s.sex as "여" | "남";
      // 판단: 생리 답으로 채우는 증상(AUTO)은 목록처럼 찾기에서도 숨김 · 생리 관련 두 증상은 남자에게 숨김(#38)
      const want = s.shown.filter((id) => !AUTO.includes(id) && !(sex === "남" && FEM_EXTRA.includes(id)));
      expect([s.q, ids(s.ri, sex, s.q)]).toEqual([s.q, want]);
    }
  });

  it("고르기 전 숨김(HIDE118)은 고른 뒤에는 찾아진다 · 처방 연결 없음은 골라도 안 찾아진다 (원문 CSS: aria-pressed면 보임 / RM164는 늘 숨김)", () => {
    // 3.0.12 = HIDE118 · 3.1.0 = 처방 연결 없음 (runtime-pin topPicked과 같은 증상)
    expect(ids(3, "여", "저려")).not.toContain("3.0.12");
    expect(ids(3, "여", "저려", ["3.0.12"])).toContain("3.0.12");
    expect(ids(3, "여", "손", ["3.1.0"])).not.toContain("3.1.0");
  });

  it("한글을 자모로 나눠 적어도(NFD) 찾는다 — 찾는 글 · 증상 이름 모두 NFC로 맞춘다", () => {
    expect(ids(0, "여", "두통".normalize("NFD"))).toEqual(ids(0, "여", "두통"));
    expect(searchLine("두통".normalize("NFD"), 4)).toBe("‘두통’ 4개");
  });

  it("결과 줄은 원문 문구 그대로, 개수는 보이는 증상만 센다(원문은 숨긴 증상까지 세어 '‘눈’ 15개'에 1개만 보였다)", () => {
    expect(searchLine("두통", 4)).toBe("‘두통’ 4개");
    expect(searchLine("눈", searchSyms(0, "여", "눈")!.length)).toBe("‘눈’ 1개");
    expect(searchLine("쥐", 0)).toBe("‘쥐’ 이 부위에서 찾지 못했어요 · 아래 ‘그 밖에’에 써 주세요");
    expect(searchLine(" 속 ", 2)).toBe("‘속’ 2개");
  });

  it("성별을 아직 모르면 여자 목록으로 찾고 고른다", () => {
    expect(ids(4, null, "생리")).toEqual(ids(4, "여", "생리"));
    expect(topOf(4, null).map((s) => s.id)).toEqual(topOf(4, "여").map((s) => s.id));
  });

  it("입력 칸 안내 글은 부위마다 원문 예시 (:22180)", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(searchPlaceholder)).toEqual([
      "증상 이름으로 찾기 (예: 두통)",
      "증상 이름으로 찾기 (예: 저림)",
      "증상 이름으로 찾기 (예: 속쓰림)",
      "증상 이름으로 찾기 (예: 저림)",
      "증상 이름으로 찾기 (예: 변비)",
      "증상 이름으로 찾기 (예: 쥐)",
      "증상 이름으로 찾기 (예: 땀)",
    ]);
    expect(SEARCH_LABEL).toBe("증상 찾기");
  });
});
