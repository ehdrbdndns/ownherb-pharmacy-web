// 휴대폰 번호 숫자 · 표시 (#129) — 모든 번호 칸 · 표시 · 가짜 구현이 같이 쓰는 하나의 규칙.
// 저장 · 비교 · API는 숫자만, '-'는 보일 때만 넣는다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18575 (fmtPh — 숫자 11자리까지, 8자리부터 3-가운데-4)

/** 번호 최대 자리 수 */
export const PHONE_MAX = 11;

/** 숫자만 남기고 11자리에서 자른다 */
export const phoneDigits = (v: string | null | undefined) =>
  String(v ?? "")
    .replace(/\D/g, "")
    .slice(0, PHONE_MAX);

/** 보이는 번호: 7자리까지는 숫자 그대로, 8자리부터 3-가운데-4 (010-1234-5678 · 010-123-4567) — 원문 :18575 */
export const formatPhone = (v: string | null | undefined) => {
  const d = phoneDigits(v);
  return d.length < 8 ? d : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
};

/** 보이는 번호에서 숫자 n개 바로 뒤의 위치 (커서 자리) */
export function phoneCaret(shown: string, n: number): number {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < shown.length; i++) {
    if (/\d/.test(shown[i]) && ++seen === n) return i + 1;
  }
  return shown.length;
}

const countDigits = (s: string) => s.replace(/\D/g, "").length;

/**
 * 입력 칸이 바뀌었을 때 새 숫자와 커서(숫자 몇 개 뒤)를 정한다.
 * prev = 바뀌기 전 숫자, raw = 칸의 새 글, at = 칸의 새 커서 위치, inputType = 입력 이벤트 종류.
 * - 숫자가 아닌 글자는 버리고 커서는 그 자리에 둔다.
 * - 11자리가 차 있으면 더 치는 숫자는 받지 않는다(끝 숫자를 밀어내지 않는다). 붙여 넣기는 11자리까지.
 * - '-'만 지워졌으면 지우는 쪽의 숫자를 지운다(Backspace = 앞 숫자, Delete = 뒤 숫자) — 커서가 '-'에 걸리지 않게.
 */
export function phoneEdit(prev: string, raw: string, at: number, inputType?: string): { digits: string; caret: number } {
  const before = countDigits(raw.slice(0, at));
  const all = raw.replace(/\D/g, "");
  if (all === prev && raw.length < formatPhone(prev).length && (!inputType || inputType.startsWith("delete"))) {
    if (inputType === "deleteContentForward") return { digits: prev.slice(0, before) + prev.slice(before + 1), caret: before };
    if (before === 0) return { digits: prev, caret: 0 };
    return { digits: prev.slice(0, before - 1) + prev.slice(before), caret: before - 1 };
  }
  if (all.length > PHONE_MAX && prev.length >= PHONE_MAX && inputType !== "insertFromPaste") return { digits: prev, caret: Math.max(0, before - (all.length - prev.length)) };
  const digits = all.slice(0, PHONE_MAX);
  return { digits, caret: Math.min(before, digits.length) };
}
