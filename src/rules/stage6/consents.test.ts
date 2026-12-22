// 동의 내역 규칙 (티켓 #142): 저장 전 바꾼 것 세기. 기대 값은 원문을 눌러 본 결과(stage6-notes/me.md '동의 내역 — 규칙')
import { changeConsent, type Consents } from "./consents";

const saved: Consents = { pi: true, health: true, kakao: false, noti: true, track: false, wear: false, mkt: false, hq: false };

it("바꾼 것만 모으고, 원래 값으로 되돌리면 빠진다", () => {
  const one = changeConsent(saved, {}, "hq", true);
  expect(one).toEqual({ hq: true });
  const two = changeConsent(saved, one, "noti", false);
  expect(two).toEqual({ hq: true, noti: false });
  expect(changeConsent(saved, two, "hq", false)).toEqual({ noti: false });
});

it("필수 둘은 바뀌지 않는다", () => {
  expect(changeConsent(saved, {}, "pi", false)).toEqual({});
  expect(changeConsent(saved, { hq: true }, "health", false)).toEqual({ hq: true });
});
