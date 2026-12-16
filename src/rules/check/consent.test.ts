// 앱 동의 — '필수 항목만 모두 동의' 규칙 (QA 9)
import { APP_OPT, APP_REQ, emptyConsent, isReqOnly, toggleReqOnly } from "./consent";

const allOn = () => {
  const v = emptyConsent();
  for (const k of APP_REQ) v.req[k] = true;
  for (const k of APP_OPT) v.opt[k] = true;
  return v;
};

describe("필수 항목만 모두 동의 (toggleReqOnly)", () => {
  it("전체 동의 뒤에 누르면 필수는 모두 켜지고 선택은 모두 꺼진다", () => {
    const next = toggleReqOnly(allOn(), APP_REQ);
    expect(APP_REQ.every((k) => next.req[k])).toBe(true);
    expect(APP_OPT.every((k) => !next.opt[k])).toBe(true);
    expect(isReqOnly(next, APP_REQ)).toBe(true);
  });

  it("아무것도 안 켰으면 필수만 켠다", () => {
    expect(isReqOnly(toggleReqOnly(emptyConsent(), APP_REQ), APP_REQ)).toBe(true);
  });

  it("이미 필수만 켜져 있으면 필수를 끈다", () => {
    const next = toggleReqOnly(toggleReqOnly(emptyConsent(), APP_REQ), APP_REQ);
    expect(APP_REQ.every((k) => !next.req[k])).toBe(true);
    expect(APP_OPT.every((k) => !next.opt[k])).toBe(true);
  });

  it("만 14세 미만(age 빼고 받는 화면)이면 age는 건드리지 않는다", () => {
    const keys = APP_REQ.filter((k) => k !== "age");
    const next = toggleReqOnly(emptyConsent(), keys);
    expect(next.req).toEqual({ age: false, basic: true, sens: true });
    expect(isReqOnly(next, keys)).toBe(true);
  });
});
