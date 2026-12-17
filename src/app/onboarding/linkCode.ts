// 알림톡 링크(/r/예약코드)의 예약코드(linkCode — 방문 예약번호 Booking.code와 다르다)를 이 탭에서 기억해 둔다 (#127) — 링크를 열고 시작 화면 → 이름 · 번호로 가는 동안.
// 탭을 닫으면 잊는다(sessionStorage). 연결하면 지운다. 화면 코드만 쓴다(서버 몫 아님).
const KEY = "pharmacy-web:link-code";

const store = (): Storage | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
};

export const rememberLinkCode = (code: string) => store()?.setItem(KEY, code);
export const linkCode = (): string | null => store()?.getItem(KEY) ?? null;
export const forgetLinkCode = () => store()?.removeItem(KEY);
