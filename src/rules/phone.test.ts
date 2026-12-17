import { formatPhone, phoneCaret, phoneDigits, phoneEdit } from "./phone";

describe("휴대폰 번호 숫자 · 표시 (원문 fmtPh :18575)", () => {
  it("숫자만 남기고 11자리에서 자른다", () => {
    expect(phoneDigits("010-1234-5678")).toBe("01012345678");
    expect(phoneDigits("01o 12 a34")).toBe("011234");
    expect(phoneDigits("010123456789")).toBe("01012345678");
    expect(phoneDigits(undefined)).toBe("");
  });

  it("8자리부터 '-'를 넣는다: 3-가운데-4", () => {
    expect(formatPhone("")).toBe("");
    expect(formatPhone("010")).toBe("010");
    expect(formatPhone("0101234")).toBe("0101234");
    expect(formatPhone("01012345")).toBe("010-1-2345");
    expect(formatPhone("0101234567")).toBe("010-123-4567");
    expect(formatPhone("01012345678")).toBe("010-1234-5678");
    expect(formatPhone("010-1234-5678")).toBe("010-1234-5678");
    expect(formatPhone("abc010x1234y5678z9")).toBe("010-1234-5678");
  });

  it("커서 위치: 표시 글에서 숫자 n개 바로 뒤", () => {
    expect(phoneCaret("010-1234-5678", 0)).toBe(0);
    expect(phoneCaret("010-1234-5678", 3)).toBe(3);
    expect(phoneCaret("010-1234-5678", 4)).toBe(5);
    expect(phoneCaret("010-1234-5678", 7)).toBe(8);
    expect(phoneCaret("010-1234-5678", 11)).toBe(13);
  });
});

describe("입력 칸 고치기 (phoneEdit)", () => {
  it("끝에 치면 숫자가 늘고 커서는 끝", () => {
    expect(phoneEdit("0101234567", "010-123-45678", 13)).toEqual({ digits: "01012345678", caret: 11 });
  });

  it("글자는 들어가지 않고 커서는 그 자리", () => {
    // 010-1234-5678 의 4번째 자리 앞(위치 4)에 'a'
    expect(phoneEdit("01012345678", "010-a1234-5678", 5)).toEqual({ digits: "01012345678", caret: 3 });
  });

  it("가운데에 치면 커서는 친 숫자 바로 뒤", () => {
    // 010-123-4567 의 위치 5(1 뒤)에 9
    expect(phoneEdit("0101234567", "010-1923-4567", 6)).toEqual({ digits: "01019234567", caret: 5 });
  });

  it("11자리가 차면 더 치는 숫자는 받지 않는다 (가운데여도 끝 숫자를 밀어내지 않는다)", () => {
    expect(phoneEdit("01012345678", "010-1234-56789", 14)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("01012345678", "010-19234-5678", 6)).toEqual({ digits: "01012345678", caret: 4 });
  });

  it("붙여 넣기는 숫자만 11자리까지 (꽉 찬 칸에 붙여 넣어도)", () => {
    expect(phoneEdit("", "010.1234.5678.99", 16)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("01012345678", "010-1234-567801099998888", 24, "insertFromPaste")).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("01012345678", "01099998888010-1234-5678", 11, "insertFromPaste")).toEqual({ digits: "01099998888", caret: 11 });
  });

  it("'-'를 포함해 고른 뒤 숫자를 치면 지우기로 보지 않는다", () => {
    // 010-1234-5678 에서 '-5'(위치 8~10)를 골라 5를 침 → 010-12345678, 숫자는 그대로
    expect(phoneEdit("01012345678", "010-12345678", 9, "insertText")).toEqual({ digits: "01012345678", caret: 8 });
  });

  it("'-' 바로 뒤에서 지우면 앞 숫자를 지운다", () => {
    // 010-1234-5678 에서 위치 9(두 번째 '-' 뒤) Backspace → '-'만 빠진 값, 커서 8
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteContentBackward")).toEqual({ digits: "0101235678", caret: 6 });
  });

  it("'-' 바로 앞에서 Delete면 뒤 숫자를 지운다", () => {
    // 위치 8(두 번째 '-' 앞) Delete → '-'만 빠진 값, 커서 8
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteContentForward")).toEqual({ digits: "0101234678", caret: 7 });
  });

  it("숫자를 지우면 숫자만 빠진다", () => {
    expect(phoneEdit("01012345678", "010-124-5678", 6, "deleteContentBackward")).toEqual({ digits: "0101245678", caret: 5 });
  });
});
