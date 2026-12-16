// 안전 신호 · 경보 판정 규칙 (티켓 #114). 기대값은 원문에서 옮겨 적은 값이다 — 규칙 식을 다시 계산하지 않는다.
// 원문: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//  안전 3단계 :12209-12212 (SAFE_T) + :14562-14564 (o 이름 · y 증상 목록 바뀜)
//  경보 :6058-6061 (불편 신고 · 2단계 이상 악화 · 전반 나빠짐 · 별 2개 이하) + :14833-14834 ('심함' 이상 새로 생김 · 묽은 변) + :14591 (임신 가능성)
//      + :56192-56206 (경보 = 불편 신고 · 2단계 이상 악화 · 전반 나빠짐 · 별 2개 이하 · 묽은 변) · 지금 컨디션 :6478-6482 (2단계 악화)
import type { CheckInAnswers } from "../../api/checkin";
import { alertReasons, safetyOf, severity, stopLevel } from "./safety";

describe("안전 신호 3단계", () => {
  it("새로 생긴 증상이 없으면 안전 신호가 없다", () => {
    expect(safetyOf({ side: [] })).toBeNull();
  });

  it("가슴 통증 · 숨참 · 입술 · 혀 · 목 붓기 · 검은 변은 119", () => {
    expect(safetyOf({ side: ["가슴 통증·숨참"] })).toBe("119");
    expect(safetyOf({ side: ["입술·혀·목 붓기"] })).toBe("119");
    expect(safetyOf({ side: ["검은 변"] })).toBe("119");
  });

  it("눈 · 피부 노래짐 · 콜라색 소변 · 계속되는 두근거림 · 심한 설사 · 번지는 발진은 오늘 연락", () => {
    for (const s of ["눈·피부 노래짐", "콜라색 소변", "두근거림이 계속됨", "심한 설사", "번지는 발진"]) expect(safetyOf({ side: [s] })).toBe("today");
  });

  it("그 밖의 새 증상은 알려 주세요", () => {
    for (const s of ["잠깐 두근거림", "잠들기 어려움", "가벼운 속 불편", "설사 · 복통", "발진 · 가려움", "붓기 증가", "생리 변화", "심한 피로", "입맛 변화", "기타"])
      expect(safetyOf({ side: [s] })).toBe("tell");
  });

  it("여러 개를 고르면 가장 급한 단계", () => {
    expect(safetyOf({ side: ["입맛 변화", "콜라색 소변"] })).toBe("today");
    expect(safetyOf({ side: ["입맛 변화", "콜라색 소변", "검은 변"] })).toBe("119");
  });

  it("하루 3번 이상 묽은 변 · 임신 가능성은 오늘 연락 (복용을 멈추고 연락)", () => {
    expect(safetyOf({ side: [], loose: true })).toBe("today");
    expect(safetyOf({ side: [], pregnant: true })).toBe("today");
    expect(safetyOf({ side: [], loose: false, pregnant: false })).toBeNull();
    expect(safetyOf({ side: ["검은 변"], loose: true })).toBe("119");
  });
});

const ans = (over: Partial<CheckInAnswers> = {}): CheckInAnswers => ({ side: [], core: {}, ...over });
const kinds = (r: { kind: string }[]) => r.map((x) => x.kind);
/** 점검 하나 판정. ref = 2단계 악화 비교 기준, base = 복용 전 기준 ('심함' 새로 생김 비교) */
const check = (a: CheckInAnswers, core: Record<string, number> = {}, ref: Record<string, number> | null = null, base = ref) =>
  alertReasons({ kind: "check-in", answers: a, core, ref, base });

describe("문항 불편 정도 (악화 비교에 쓰는 0~4)", () => {
  it("K · W01은 점수 그대로", () => {
    expect(severity("K05", 3)).toBe(3);
    expect(severity("W01", 1)).toBe(1);
  });
  it("추위 · 더위는 '비슷'에서 멀수록, '위는 덥고 아래는 참'은 2", () => {
    expect([0, 1, 2, 3, 4, 5].map((v) => severity("A01", v))).toEqual([4, 2, 0, 2, 4, 2]);
  });
  it("대변 모양은 '보통'만 0, 무른 · 단단은 2", () => {
    expect([0, 1, 2].map((v) => severity("A02", v))).toEqual([2, 0, 2]);
  });
});

describe("경보 조건 — 점검", () => {
  it("아무 조건도 없으면 경보가 없다", () => {
    expect(check(ans({ overall: 2, loose: false, star: 3 }), { K05: 2 }, { K05: 1 })).toEqual([]);
  });

  it("불편 신고: 새 증상을 하나라도 고르면 (알려 주세요 단계여도) 경보", () => {
    const r = check(ans({ sideAny: true, side: ["입맛 변화"] }));
    expect(kinds(r)).toEqual(["side"]);
    expect(r[0].text).toContain("입맛 변화");
  });

  it("2단계 이상 악화: 기준보다 2 이상 오르면 경보, 1이면 아님", () => {
    expect(kinds(check(ans(), { K05: 3 }, { K05: 1 }, { K05: 3 }))).toEqual(["worse"]);
    expect(check(ans(), { K05: 2 }, { K05: 1 })).toEqual([]);
    expect(check(ans(), { K05: 0 }, { K05: 4 })).toEqual([]); // 좋아진 것은 아님
  });

  it("2단계 악화 글에 문항 이름과 기준 → 지금 값", () => {
    expect(check(ans(), { K05: 3 }, { K05: 1 }, { K05: 3 })[0].text).toBe("2단계 이상 악화: 잠들기 1 → 3");
  });

  it("2단계 악화는 대변 모양 · 추위 더위도 불편 정도로 비교한다", () => {
    expect(kinds(check(ans(), { A02: 0 }, { A02: 1 }))).toEqual(["worse"]); // 보통 → 무른 편 (0 → 2)
    expect(check(ans(), { A02: 2 }, { A02: 0 })).toEqual([]); // 무른 → 단단 (2 → 2)
  });

  it("이번에 묻지 않은 문항은 비교하지 않는다", () => {
    expect(check(ans(), {}, { K05: 0, A01: 2 })).toEqual([]);
  });

  it("'심함' 이상 새로 생김: K 문항이 복용 전 3 미만에서 3 이상이 되면 경보", () => {
    expect(kinds(check(ans(), { K05: 3 }, { K05: 2 }, { K05: 2 }))).toEqual(["severe"]);
    expect(check(ans(), { K05: 3 }, { K05: 3 }, { K05: 3 })).toEqual([]);
    expect(check(ans(), { K05: 2 }, { K05: 1 }, { K05: 1 })).toEqual([]);
  });

  it("전반 나빠짐: 조금 나빠짐 · 많이 나빠짐이면 경보, 비슷함은 아님", () => {
    expect(kinds(check(ans({ overall: 3 })))).toEqual(["overall"]);
    expect(kinds(check(ans({ overall: 4 })))).toEqual(["overall"]);
    expect(check(ans({ overall: 2 }))).toEqual([]);
  });

  it("만족 별 2개 이하면 경보, 3개는 아님", () => {
    expect(kinds(check(ans({ star: 1 })))).toEqual(["star"]);
    expect(kinds(check(ans({ star: 2 })))).toEqual(["star"]);
    expect(check(ans({ star: 3 }))).toEqual([]);
  });

  it("하루 3번 이상 묽은 변이면 경보", () => {
    expect(kinds(check(ans({ loose: true })))).toEqual(["loose"]);
    expect(check(ans({ loose: false }))).toEqual([]);
  });

  it("임신 가능성이면 경보", () => {
    expect(kinds(check(ans({ pregnant: true })))).toEqual(["pregnancy"]);
  });

  it("여러 조건이 겹치면 모두 남긴다", () => {
    expect(kinds(check(ans({ side: ["검은 변"], sideAny: true, overall: 4, loose: true }), { K05: 4 }, { K05: 1 }, { K05: 1 }))).toEqual([
      "side",
      "worse",
      "severe",
      "overall",
      "loose",
    ]);
  });
});

describe("경보 조건 — 비교 기준이 없을 때 (상담 전 체크 답도 이전 기록도 없음)", () => {
  it("2단계 악화는 판정하지 않지만, K 문항이 '심함'(3) 이상이면 기준 없이 경보로 본다", () => {
    const r = check(ans(), { K05: 3, K01: 2 }, null, null);
    expect(kinds(r)).toEqual(["severe"]);
    expect(r[0].text).toContain("잠들기");
    expect(check(ans(), { K05: 2 }, null, null)).toEqual([]);
  });
});

describe("경보 조건 — 지금 컨디션", () => {
  it("복용 전 기준보다 2단계 이상 악화면 경보", () => {
    expect(kinds(alertReasons({ kind: "condition", answers: ans(), core: { K02: 4 }, ref: { K02: 2 }, base: { K02: 2 } }))).toEqual(["worse"]);
  });
  it("'심함' 새로 생김은 따로 보지 않는다 (원문 :6478-6482)", () => {
    expect(alertReasons({ kind: "condition", answers: ans(), core: { K02: 3 }, ref: { K02: 2 }, base: { K02: 2 } })).toEqual([]);
  });
});

describe("복용 멈춤 안전 신호 (홈 안내)", () => {
  it("119 · 오늘 연락만 멈춤이고, 가장 급한 것을 고른다 · '알려 주세요'나 안전 신호 없는 경보는 null", () => {
    expect(stopLevel([])).toBeNull();
    expect(stopLevel([{ safety: null }, { safety: "tell" }])).toBeNull();
    expect(stopLevel([{ safety: "today" }])).toBe("today");
    expect(stopLevel([{ safety: "today" }, { safety: "119" }, { safety: null }])).toBe("119");
  });
});
