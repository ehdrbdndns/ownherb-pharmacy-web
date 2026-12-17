// 휴대폰 번호 숫자 · 표시 (#129) — 번호 칸 · 표시 · 가짜 구현이 같이 쓰는 규칙.
// 저장 · 비교 · API는 숫자만, '-'는 보일 때만 넣는다. 보이는 꼴은 원문이 화면마다 둘이라 둘 다 둔다:
//   앱 연결 · 시연: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18575 (fmtPh — 8자리부터 3-가운데-4)
//   보호자 동의:    raw/assignment/v3/ownherb-pharmacy-v13.15R.html:28188 · :28231 (phFmt — 4자리부터 3-나머지, 8자리부터 3-4-나머지)
//   다른 분이 방문:  raw/assignment/v3/ownherb-pharmacy-v13.15R.html:23903 · :24050 (ph3 — 10자리 3-3-4, 11자리 3-4-4, 그 밖은 숫자 그대로) (#130)

/** 번호 최대 자리 수 */
export const PHONE_MAX = 11;

/** 보이는 꼴 하나 (숫자 → '-' 넣은 글) */
export type PhoneFormat = (v: string | null | undefined) => string;

/**
 * 숫자만 (자르지 않음). 나라 번호 82는 붙여 넣기 · 자동 채움 꼴일 때만 0으로 바꾼다:
 * '+82'로 시작했거나, 숫자가 12자리 이상이고 82로 시작할 때 ('+82 10-1234-5678' · '82 010-…' → 010…).
 * 0으로 시작하는 보통 번호를 치는 것은 건드리지 않는다.
 */
export function allDigits(v: string | null | undefined): string {
  const s = String(v ?? "");
  const d = s.replace(/\D/g, "");
  if (!d.startsWith("82") || !(s.trimStart().startsWith("+82") || d.length >= 12)) return d;
  const rest = d.slice(2);
  return rest.startsWith("0") ? rest : `0${rest}`;
}

/** 숫자만 남기고 11자리에서 자른다 (나라 번호 82 → 0) */
export const phoneDigits = (v: string | null | undefined) => allDigits(v).slice(0, PHONE_MAX);

/** 앱 연결 · 시연 꼴: 7자리까지는 숫자 그대로, 8자리부터 3-가운데-4 (010-1234-5678 · 010-123-4567) — 원문 fmtPh :18575 */
export const formatPhoneApp: PhoneFormat = (v) => {
  const d = phoneDigits(v);
  return d.length < 8 ? d : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
};

/** 보호자 꼴: 4자리부터 3-나머지, 8자리부터 3-4-나머지 (010-2 · 010-2222 · 010-2222-333) — 원문 phFmt :28188 · :28231 */
export const formatPhoneGuardian: PhoneFormat = (v) => {
  const d = phoneDigits(v);
  return d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
};

/** 다른 분 꼴: 10자리 3-3-4 · 11자리 3-4-4, 그 밖은 숫자 그대로 (010-123-4567 · 010-1234-5678) — 원문 ph3 :23903 · :24050 (#130) */
export const formatPhoneOther: PhoneFormat = (v) => {
  const d = phoneDigits(v);
  return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d;
};

/** 가린 번호: 10자리 이상이면 3-****-끝 4자리, 아니면 숫자 그대로 (010-****-5678) — 원문 phM :23904 · :24051 */
export const maskPhone: PhoneFormat = (v) => {
  const d = phoneDigits(v);
  return d.length >= 10 ? `${d.slice(0, 3)}-****-${d.slice(-4)}` : d;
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
 * prev = 바뀌기 전 숫자, raw = 칸의 새 글, at = 칸의 새 커서 위치, inputType = 입력 이벤트 종류, format = 칸의 보이는 꼴.
 * - 숫자가 아닌 글자는 버리고 커서는 그 자리에 둔다.
 * - 11자리가 차 있으면 더 치는 숫자는 받지 않는다(끝 숫자를 밀어내지 않는다). 붙여 넣기는 11자리까지.
 * - 나라 번호(+82)로 들어오면 0으로 바꾸고 커서는 끝.
 * - Backspace · Delete로 '-'만 지워졌으면 그쪽 숫자를 지운다(Backspace = 앞 숫자, Delete = 뒤 숫자) — 커서가 '-'에 걸리지 않게.
 *   잘라 내기 · 끌어 옮기기(deleteByCut · deleteByDrag)는 숫자를 지우지 않는다.
 */
export function phoneEdit(prev: string, raw: string, at: number, inputType: string | undefined, format: PhoneFormat): { digits: string; caret: number } {
  const before = countDigits(raw.slice(0, at));
  const plain = raw.replace(/\D/g, "");
  const all = allDigits(raw);
  if (all !== plain) {
    const digits = all.slice(0, PHONE_MAX);
    return { digits, caret: digits.length };
  }
  const keyDelete = !inputType || inputType === "deleteContentBackward" || inputType === "deleteContentForward";
  if (all === prev && raw.length < format(prev).length && keyDelete) {
    if (inputType === "deleteContentForward") return { digits: prev.slice(0, before) + prev.slice(before + 1), caret: before };
    if (before === 0) return { digits: prev, caret: 0 };
    return { digits: prev.slice(0, before - 1) + prev.slice(before), caret: before - 1 };
  }
  if (all.length > PHONE_MAX && prev.length >= PHONE_MAX && inputType !== "insertFromPaste") return { digits: prev, caret: Math.max(0, before - (all.length - prev.length)) };
  const digits = all.slice(0, PHONE_MAX);
  return { digits, caret: Math.min(before, digits.length) };
}
