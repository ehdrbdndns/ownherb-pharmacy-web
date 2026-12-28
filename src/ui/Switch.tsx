import type { ButtonHTMLAttributes } from "react";

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "role" | "aria-checked"> {
  checked: boolean;
  onChange: (next: boolean) => void;
}

/**
 * 스위치 — 켜고 끄는 단추 (예: 선택 동의). role="switch" + aria-checked로 화면 읽기에 켬 · 끔을 알린다.
 * 눈에는 동그라미 위치(오른쪽 = 켬) + 켜졌을 때 ✓ + 청록색 채움으로 알린다(색만으로 전하지 않음). 누르는 곳 ≥ 44 × 44.
 * 이름은 aria-label 또는 aria-labelledby로 붙인다.
 */
export function Switch({ checked, onChange, className, ...rest }: SwitchProps) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={["ui-switch", className].filter(Boolean).join(" ")} onClick={() => onChange(!checked)} {...rest}>
      <span className="ui-switch-track" aria-hidden="true">
        <span className="ui-switch-thumb">{checked ? "✓" : ""}</span>
      </span>
    </button>
  );
}
