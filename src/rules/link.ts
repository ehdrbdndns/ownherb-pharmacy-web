// 앱 연결 규칙 (#127) — 화면과 가짜 구현(그리고 실제 서버를 만들 때 맞출 기준)이 같이 쓰는 값 · 함수.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18594 (ap73Login 잣대) · :18600 (안내 카드) · :4513 (maskName)

/** 예약 확정 알림톡 링크 주소의 앞부분 — 링크는 `우리 주소/r/예약코드` 하나 (#125) */
export const LINK_PREFIX = "/r/";
/** 그 예약의 알림톡 링크 주소 */
export const linkPath = (linkCode: string) => `${LINK_PREFIX}${linkCode}`;

/** 휴대폰 번호 모양: 숫자만 보고 01[016789] + 7~8자리 (원문 :18594) */
export const PHONE_RE = /^01[016789]\d{7,8}$/;
export const phoneOk = (phone: string) => PHONE_RE.test(phone.replace(/\D/g, ""));

/** [확인하고 시작]이 눌리는가: 이름 2자 이상 · 번호 모양 (원문 :18594) */
export const connectReady = (name: string, phone: string) => name.trim().length >= 2 && phoneOk(phone);

/** 이름 · 번호 화면 안내 카드 (원문 :18600). 맞지 않을 때도 이 카드를 알린다 — 가짜 구현의 no-match 글도 같다 */
export const CONNECT_HELP_TITLE = "연결이 안 되면";
export const CONNECT_HELP = "이름 · 번호가 네이버 예약과 같은지 확인해 주세요. 그래도 안 되면 약국에 말씀해 주세요.";

/** 가린 이름: 첫 글자만 두고 나머지는 ○ (이미 가렸으면 그대로, 없으면 '고객') — 원문 maskName :4513 */
export const maskName = (name: string) => {
  const n = String(name || "고객");
  return n.includes("○") ? n : n[0] + "○".repeat(Math.max(1, n.length - 1));
};
