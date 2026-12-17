// 휴대폰 번호 칸 (#129) — 상태는 숫자만 들고, 칸에는 '-'를 넣어 보인다(src/rules/phone).
// TextField · 맨 <input> 어디에나 {...usePhoneInput(digits, setDigits, format)}로 붙인다. 보이는 꼴은 화면마다 원문대로 넘긴다
// (앱 연결 · 시연 formatPhoneApp, 보호자 formatPhoneGuardian). 이름표 · 자리표시 · inputMode는 쓰는 곳이 정한다.
import { useState, type ChangeEvent, type CompositionEvent } from "react";
import { phoneCaret, phoneDigits, phoneEdit, type PhoneFormat } from "../rules/phone";

/**
 * 칸의 value · onChange · 글자 조합(IME) 처리. 바뀔 때마다 숫자 아닌 글자를 버리고 11자리에서 멈추며, '-'를 다시 넣은 뒤 커서를 같은 숫자 자리로 돌린다.
 * 칸 글과 커서를 이벤트 안에서 바로 맞춰 두므로, 숫자가 그대로라 다시 그리지 않는 때(글자 · '-'만 침)도 커서가 끝으로 튀지 않는다.
 * 글자 조합 중에는 칸 글을 덮어쓰지 않고(조합 중 글을 잠시 들고 있다가) 조합이 끝나면 한 번에 고친다.
 */
export function usePhoneInput(digits: string, setDigits: (digits: string) => void, format: PhoneFormat) {
  const [composing, setComposing] = useState<string | null>(null);
  const prev = phoneDigits(digits);

  const apply = (el: HTMLInputElement, inputType: string | undefined) => {
    const at = el.selectionStart ?? el.value.length;
    const next = phoneEdit(prev, el.value, at, inputType, format);
    const shown = format(next.digits);
    el.value = shown;
    const pos = phoneCaret(shown, next.caret);
    if (el.ownerDocument.activeElement === el) el.setSelectionRange(pos, pos);
    setComposing(null);
    if (next.digits !== prev) setDigits(next.digits);
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const ev = e.nativeEvent as InputEvent;
    if (ev.isComposing) {
      setComposing(e.currentTarget.value);
      return;
    }
    apply(e.currentTarget, ev.inputType);
  };
  const onCompositionEnd = (e: CompositionEvent<HTMLInputElement>) => apply(e.currentTarget, "insertCompositionText");

  return { value: composing ?? format(prev), onChange, onCompositionEnd };
}
