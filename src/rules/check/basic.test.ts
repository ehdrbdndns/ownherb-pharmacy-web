// 기본정보 · BMI 막대 규칙 (티켓 #133). 원문 v13.15R G-ik3 :35387-35400 · 한-17 :54580-54603 · 입력 :19990-20000 · :59040-59044 · 범위 :59067-59078.
import { ADULT_KID_ERROR, BMI_TICKS, SIZE_CLAMP, basicError, birthMonthText, bmiOf, bmiPos, bmiZone, hwExample, parseSize, settleSize, showBmiBar, sizeError, sizeBad } from "./basic";

describe("BMI 값 — 몸무게 ÷ 키(m)², 소수 한 자리 (원문 :35387-35390)", () => {
  it("키 · 몸무게가 둘 다 있어야 값이 있다", () => {
    expect(bmiOf(162, 55.5)).toBe(21.1);
    expect(bmiOf(170, 65)).toBe(22.5);
    expect(bmiOf(null, 55)).toBeNull();
    expect(bmiOf(162, null)).toBeNull();
  });
});

describe("BMI 막대 — 15~35 눈금, 경계 18.5 · 23 · 25 (원문 :35391-35400)", () => {
  it("경계 글자는 18.5 · 23 · 25 세 개", () => {
    expect(BMI_TICKS).toEqual([18.5, 23, 25]);
  });
  it("구간: 18.5 미만 0 · 23 미만 1 · 25 미만 2 · 그 위 3 · 값 없으면 -1", () => {
    expect(bmiZone(null)).toBe(-1);
    expect(bmiZone(18.4)).toBe(0);
    expect(bmiZone(18.5)).toBe(1);
    expect(bmiZone(22.9)).toBe(1);
    expect(bmiZone(23)).toBe(2);
    expect(bmiZone(25)).toBe(3);
    expect(bmiZone(40)).toBe(3);
  });
  it("위치(%)는 15 → 0 · 35 → 100, 밖은 끝에 붙는다", () => {
    expect(bmiPos(15)).toBe(0);
    expect(bmiPos(18.5)).toBe(17.5);
    expect(bmiPos(23)).toBe(40);
    expect(bmiPos(25)).toBe(50);
    expect(bmiPos(35)).toBe(100);
    expect(bmiPos(10)).toBe(0);
    expect(bmiPos(50)).toBe(100);
  });
  it("만 18세 이하는 막대 대신 안내 한 줄 (원문 :54423-54432) · 나이를 모르면 막대", () => {
    expect(showBmiBar(18)).toBe(false);
    expect(showBmiBar(7)).toBe(false);
    expect(showBmiBar(19)).toBe(true);
    expect(showBmiBar(null)).toBe(true);
  });
});

describe("키 · 몸무게 칸 — 소수 한 자리까지 (원문 step 0.1 · :19990)", () => {
  it("글을 수로: 55.5는 55.5 · 소수 둘째 자리는 반올림 · 비었거나 점만이면 없음", () => {
    expect(parseSize("55.5")).toBe(55.5);
    expect(parseSize("55.")).toBe(55);
    expect(parseSize("162.5")).toBe(162.5);
    expect(parseSize("55.55")).toBe(55.6);
    expect(parseSize("55,5")).toBe(55.5);
    expect(parseSize("")).toBeNull();
    expect(parseSize(".")).toBeNull();
  });
  it("칸을 떠날 때 원문처럼 키 50~230 · 몸무게 10~250 안으로 (원문 :59042-59044)", () => {
    expect(settleSize("height", 300)).toBe(230);
    expect(settleSize("height", 20)).toBe(50);
    expect(settleSize("weight", 300)).toBe(250);
    expect(settleSize("weight", 5)).toBe(10);
    expect(settleSize("weight", 55.5)).toBe(55.5);
    expect(settleSize("weight", null)).toBeNull();
  });
  it("빈 칸의 옅은 예시 글 — 나이 · 성별 기본값 (원문 hwDefault :2925 · '예: ' :54590)", () => {
    expect(hwExample(36, "여")).toEqual([162, 56]);
    expect(hwExample(36, "남")).toEqual([174, 72]);
    expect(hwExample(36, null)).toEqual([162, 56]);
    expect(hwExample(65, "남")).toEqual([168, 66]);
    expect(hwExample(16, "남")).toEqual([168, 58]);
    expect(hwExample(10, "여")).toEqual([138, 33]);
    expect(hwExample(5, "남")).toEqual([118, 22]);
  });
});

describe("기본정보 [다음] — 원문 순서와 문구 (:54597-54602 → 성별 → :59074-59076)", () => {
  it("키 · 몸무게를 적기 전에는 '키와 몸무게를 적어 주세요'", () => {
    expect(basicError({ sex: null, height: null, weight: null }, 36)).toBe("키와 몸무게를 적어 주세요");
    expect(basicError({ sex: "여", height: 162, weight: null }, 36)).toBe("키와 몸무게를 적어 주세요");
  });
  it("아이 대상인데 만 19세 이상이면 원문 문구로 막는다 (:3056 — minor = 만 19세 미만 :2799)", () => {
    expect(ADULT_KID_ERROR).toBe("성인 자녀는 본인 동의가 필요해요 · 동의 단계에서 체크해 주세요");
    expect(basicError({ target: "kid", sex: "여", height: 162, weight: 55.5 }, 19)).toBe(ADULT_KID_ERROR);
    expect(basicError({ target: "kid", sex: null, height: 162, weight: 55.5 }, 25)).toBe("성별을 골라 주세요"); // 성별이 먼저
    expect(basicError({ target: "kid", sex: "여", height: 162, weight: 55.5 }, 18)).toBeNull(); // 만 19세 미만은 그대로
    expect(basicError({ target: "self", sex: "여", height: 162, weight: 55.5 }, 30)).toBeNull();
    expect(basicError({ target: "other", sex: "여", height: 162, weight: 55.5 }, 30)).toBeNull();
  });
  it("그다음 성별", () => {
    expect(basicError({ sex: null, height: 162, weight: 55.5 }, 36)).toBe("성별을 골라 주세요");
  });
  it("범위 밖이면 '…을 다시 확인해 주세요 · 범위'", () => {
    expect(basicError({ sex: "여", height: 119, weight: 55 }, 36)).toBe("키를 다시 확인해 주세요 · 120~220cm");
    expect(basicError({ sex: "여", height: 162, weight: 201 }, 36)).toBe("몸무게를 다시 확인해 주세요 · 30~200kg");
    expect(basicError({ sex: "여", height: 49, weight: 20 }, 10)).toBe("키를 다시 확인해 주세요 · 50~200cm");
    expect(basicError({ sex: "여", height: 100, weight: 151 }, 10)).toBe("몸무게를 다시 확인해 주세요 · 3~150kg");
    expect(sizeError(119, 55, 36)).toBe("키를 다시 확인해 주세요 · 120~220cm");
  });
  it("다 맞으면 통과", () => {
    expect(basicError({ sex: "여", height: 162, weight: 55.5 }, 36)).toBeNull();
  });
});

describe("정리 (#133 리뷰)", () => {
  it("칸을 떠날 때 끝값은 이름 붙은 상수 (원문 :59042)", () => {
    expect(SIZE_CLAMP).toEqual({ height: [50, 230], weight: [10, 250] });
  });
  it("생년월일 → 'YYYY년 M월생' (원문 b91 :29036 · 8자리가 아니면 '-')", () => {
    expect(birthMonthText("19900501")).toBe("1990년 5월생");
    expect(birthMonthText("1990")).toBe("-");
  });
  it("칸마다 범위 밖인지 한 번에", () => {
    expect(sizeBad(119, 55, 36)).toEqual({ height: true, weight: false });
    expect(sizeBad(null, 201, 36)).toEqual({ height: false, weight: true });
    expect(sizeBad(162, 55.5, 36)).toEqual({ height: false, weight: false });
  });
});
