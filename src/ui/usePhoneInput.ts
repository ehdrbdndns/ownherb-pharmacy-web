// 휴대폰 번호 칸 (#129) — 상태는 숫자만 들고, 칸에는 '-'를 넣어 보인다(src/rules/phone, 원문 fmtPh :18575).
// TextField · 맨 <input> 어디에나 {...usePhoneInput(digits, setDigits)}로 붙인다. 이름표 · 자리표시 · inputMode는 쓰는 곳이 정한다.
import type { ChangeEvent } from "react";
import { formatPhone, phoneCaret, phoneDigits, phoneEdit } from "../rules/phone";

/**
 * 칸의 value · onChange. 바뀔 때마다 숫자 아닌 글자를 버리고 11자리에서 멈추며, '-'를 다시 넣은 뒤 커서를 같은 숫자 자리로 돌린다.
 * 칸 글과 커서를 이벤트 안에서 바로 맞춰 두므로, 숫자가 그대로라 다시 그리지 않는 때(글자 · '-'만 침)도 커서가 끝으로 튀지 않는다.
 */
export function usePhoneInput(digits: string, setDigits: (digits: string) => void) {
  const prev = phoneDigits(digits);
  const value = formatPhone(prev);
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const at = el.selectionStart ?? el.value.length;
    const next = phoneEdit(prev, el.value, at, (e.nativeEvent as InputEvent).inputType);
    const shown = formatPhone(next.digits);
    el.value = shown;
    const pos = phoneCaret(shown, next.caret);
    if (el.ownerDocument.activeElement === el) el.setSelectionRange(pos, pos);
    if (next.digits !== prev) setDigits(next.digits);
  };
  return { value, onChange };
}
