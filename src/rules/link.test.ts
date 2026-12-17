import { connectReady, linkPath, maskName, phoneOk } from "./link";

describe("앱 연결 규칙", () => {
  it("maskName은 원문(:4513)처럼 첫 글자만 두고 ○", () => {
    expect(maskName("김지수")).toBe("김○○");
    expect(maskName("이민")).toBe("이○");
    expect(maskName("김")).toBe("김○");
    expect(maskName("김○○")).toBe("김○○");
    expect(maskName("")).toBe("고○");
  });
  it("번호 모양 · [확인하고 시작] 잣대 (원문 :18594)", () => {
    expect(phoneOk("010-1234-5678")).toBe(true);
    expect(phoneOk("011 234 5678")).toBe(true);
    expect(phoneOk("012-1234-5678")).toBe(false);
    expect(connectReady("김", "010-1234-5678")).toBe(false);
    expect(connectReady("김지수", "010-1234-5678")).toBe(true);
  });
  it("링크 주소는 /r/예약코드", () => {
    expect(linkPath("abcd2345")).toBe("/r/abcd2345");
  });
});
