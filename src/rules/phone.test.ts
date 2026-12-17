import { formatPhoneApp, formatPhoneGuardian, formatPhoneOther, maskPhone, phoneCaret, phoneDigits, phoneEdit } from "./phone";

describe("휴대폰 번호 숫자 · 표시", () => {
  it("숫자만 남기고 11자리에서 자른다", () => {
    expect(phoneDigits("010-1234-5678")).toBe("01012345678");
    expect(phoneDigits("01o 12 a34")).toBe("011234");
    expect(phoneDigits("010123456789")).toBe("01012345678");
    expect(phoneDigits(undefined)).toBe("");
  });

  it("나라 번호 82는 붙여 넣기 · 자동 채움 꼴일 때만 0으로 바꾼다", () => {
    expect(phoneDigits("+82 10-1234-5678")).toBe("01012345678");
    expect(phoneDigits("+82-010-1234-5678")).toBe("01012345678");
    expect(phoneDigits("82 10-1234-5678")).toBe("01012345678");
    expect(phoneDigits("821012345678")).toBe("01012345678");
    // 12자리 아래 82로 시작 · 0으로 시작하는 보통 번호는 그대로
    expect(phoneDigits("8210")).toBe("8210");
    expect(phoneDigits("010821234")).toBe("010821234");
  });

  it("앱 연결 · 시연(원문 fmtPh :18575): 8자리부터 '-'를 넣는다: 3-가운데-4", () => {
    expect(formatPhoneApp("")).toBe("");
    expect(formatPhoneApp("010")).toBe("010");
    expect(formatPhoneApp("0101234")).toBe("0101234");
    expect(formatPhoneApp("01012345")).toBe("010-1-2345");
    expect(formatPhoneApp("0101234567")).toBe("010-123-4567");
    expect(formatPhoneApp("01012345678")).toBe("010-1234-5678");
    expect(formatPhoneApp("010-1234-5678")).toBe("010-1234-5678");
    expect(formatPhoneApp("abc010x1234y5678z9")).toBe("010-1234-5678");
  });

  it("보호자(원문 phFmt :28188): 4자리부터 3-나머지, 8자리부터 3-4-나머지", () => {
    expect(formatPhoneGuardian("010")).toBe("010");
    expect(formatPhoneGuardian("0102")).toBe("010-2");
    expect(formatPhoneGuardian("0102222")).toBe("010-2222");
    expect(formatPhoneGuardian("01022223")).toBe("010-2222-3");
    expect(formatPhoneGuardian("0102222333")).toBe("010-2222-333");
    expect(formatPhoneGuardian("01022223333")).toBe("010-2222-3333");
    expect(formatPhoneGuardian("+82 10-2222-3333")).toBe("010-2222-3333");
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
    expect(phoneEdit("0101234567", "010-123-45678", 13, undefined, formatPhoneApp)).toEqual({ digits: "01012345678", caret: 11 });
  });

  it("글자는 들어가지 않고 커서는 그 자리", () => {
    // 010-1234-5678 의 4번째 자리 앞(위치 4)에 'a'
    expect(phoneEdit("01012345678", "010-a1234-5678", 5, undefined, formatPhoneApp)).toEqual({ digits: "01012345678", caret: 3 });
  });

  it("가운데에 치면 커서는 친 숫자 바로 뒤", () => {
    // 010-123-4567 의 위치 5(1 뒤)에 9
    expect(phoneEdit("0101234567", "010-1923-4567", 6, undefined, formatPhoneApp)).toEqual({ digits: "01019234567", caret: 5 });
  });

  it("11자리가 차면 더 치는 숫자는 받지 않는다 (가운데여도 끝 숫자를 밀어내지 않는다)", () => {
    expect(phoneEdit("01012345678", "010-1234-56789", 14, undefined, formatPhoneApp)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("01012345678", "010-19234-5678", 6, undefined, formatPhoneApp)).toEqual({ digits: "01012345678", caret: 4 });
  });

  it("붙여 넣기는 숫자만 11자리까지 (꽉 찬 칸에 붙여 넣어도)", () => {
    expect(phoneEdit("", "010.1234.5678.99", 16, undefined, formatPhoneApp)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("01012345678", "010-1234-567801099998888", 24, "insertFromPaste", formatPhoneApp)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("01012345678", "01099998888010-1234-5678", 11, "insertFromPaste", formatPhoneApp)).toEqual({ digits: "01099998888", caret: 11 });
  });

  it("'-'를 포함해 고른 뒤 숫자를 치면 지우기로 보지 않는다", () => {
    // 010-1234-5678 에서 '-5'(위치 8~10)를 골라 5를 침 → 010-12345678, 숫자는 그대로
    expect(phoneEdit("01012345678", "010-12345678", 9, "insertText", formatPhoneApp)).toEqual({ digits: "01012345678", caret: 8 });
  });

  it("'-' 바로 뒤에서 지우면 앞 숫자를 지운다", () => {
    // 010-1234-5678 에서 위치 9(두 번째 '-' 뒤) Backspace → '-'만 빠진 값, 커서 8
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteContentBackward", formatPhoneApp)).toEqual({ digits: "0101235678", caret: 6 });
  });

  it("'-' 바로 앞에서 Delete면 뒤 숫자를 지운다", () => {
    // 위치 8(두 번째 '-' 앞) Delete → '-'만 빠진 값, 커서 8
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteContentForward", formatPhoneApp)).toEqual({ digits: "0101234678", caret: 7 });
  });

  it("잘라 내기 · 끌어 옮기기로 '-'만 빠지면 숫자를 지우지 않는다", () => {
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteByCut", formatPhoneApp)).toEqual({ digits: "01012345678", caret: 7 });
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteByDrag", formatPhoneApp)).toEqual({ digits: "01012345678", caret: 7 });
  });

  it("보호자 꼴에서도 '-' 뒤 지우기 · 가운데 넣기 커서가 맞다", () => {
    // 010-2222 의 '-' 뒤(위치 4) Backspace → 앞 숫자 0
    expect(phoneEdit("0102222", "0102222", 3, "deleteContentBackward", formatPhoneGuardian)).toEqual({ digits: "012222", caret: 2 });
    // 010-2 에서 위치 4('-' 뒤)에 9 → 010-92, 커서는 9 뒤
    expect(phoneEdit("0102", "010-92", 5, "insertText", formatPhoneGuardian)).toEqual({ digits: "01092", caret: 4 });
    expect(phoneCaret(formatPhoneGuardian("01092"), 4)).toBe(5);
  });

  it("나라 번호를 붙여 넣으면 0으로 바꾸고 커서는 끝", () => {
    expect(phoneEdit("", "+82 10-1234-5678", 16, "insertFromPaste", formatPhoneApp)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneEdit("", "82 10-1234-5678", 15, undefined, formatPhoneApp)).toEqual({ digits: "01012345678", caret: 11 });
  });

  it("숫자를 지우면 숫자만 빠진다", () => {
    expect(phoneEdit("01012345678", "010-124-5678", 6, "deleteContentBackward", formatPhoneApp)).toEqual({ digits: "0101245678", caret: 5 });
  });
});

describe("다른 분 번호 칸 (원문 ph3 :23903 · :24050, 칸 :23962 · :24089) — 10 · 11자리가 되면 '-'", () => {
  it("9자리까지는 숫자 그대로, 10자리 3-3-4 · 11자리 3-4-4", () => {
    expect(formatPhoneOther("")).toBe("");
    expect(formatPhoneOther("010")).toBe("010");
    expect(formatPhoneOther("010123456")).toBe("010123456");
    expect(formatPhoneOther("0101234567")).toBe("010-123-4567");
    expect(formatPhoneOther("01012345678")).toBe("010-1234-5678");
    expect(formatPhoneOther("010-1234-5678")).toBe("010-1234-5678");
  });

  it("9 → 10 → 11자리로 치는 동안 커서는 끝, 11 → 10 → 9로 지우면 '-'가 다시 빠진다", () => {
    expect(phoneEdit("010123456", "0101234567", 10, "insertText", formatPhoneOther)).toEqual({ digits: "0101234567", caret: 10 });
    expect(phoneCaret(formatPhoneOther("0101234567"), 10)).toBe(12);
    expect(phoneEdit("0101234567", "010-123-45678", 13, "insertText", formatPhoneOther)).toEqual({ digits: "01012345678", caret: 11 });
    expect(phoneCaret(formatPhoneOther("01012345678"), 11)).toBe(13);
    expect(phoneEdit("01012345678", "010-1234-567", 12, "deleteContentBackward", formatPhoneOther)).toEqual({ digits: "0101234567", caret: 10 });
    expect(formatPhoneOther("0101234567")).toBe("010-123-4567");
    expect(phoneEdit("0101234567", "010-123-456", 11, "deleteContentBackward", formatPhoneOther)).toEqual({ digits: "010123456", caret: 9 });
    expect(formatPhoneOther("010123456")).toBe("010123456");
  });

  it("'-' 바로 뒤에서 지우면 앞 숫자를 지운다", () => {
    // 010-1234-5678 의 두 번째 '-' 뒤(위치 9) Backspace → '-'만 빠진 글 → 4를 지운다
    expect(phoneEdit("01012345678", "010-12345678", 8, "deleteContentBackward", formatPhoneOther)).toEqual({ digits: "0101235678", caret: 6 });
  });

  it("가린 번호 (원문 phM :23904): 10자리 이상이면 3-****-끝 4자리", () => {
    expect(maskPhone("01012345678")).toBe("010-****-5678");
    expect(maskPhone("0101234567")).toBe("010-****-4567");
    expect(maskPhone("010123")).toBe("010123");
  });
});
