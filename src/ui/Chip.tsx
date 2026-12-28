import type { ButtonHTMLAttributes } from "react";

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  selected: boolean;
  onChange: (next: boolean) => void;
}

/**
 * 칩 — 여러 개 가운데 골라 켜고 끄는 알약 단추 (예: 고민 분야). 화면 읽기에는 aria-pressed로,
 * 눈에는 청록 아래 선 + 오른쪽 위 ✓ 동그라미로 알린다(색만으로 전하지 않음). 높이 ≥ 44.
 */
export function Chip({ selected, onChange, className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={["ui-chip", className].filter(Boolean).join(" ")}
      onClick={() => onChange(!selected)}
      {...rest}
    >
      {selected && (
        <span className="ui-chip-mark" aria-hidden="true">
          {/* 원문 v13.69R b8p9::before 그림 그대로 */}
          <svg viewBox="0 0 16 16">
            <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      {children}
    </button>
  );
}
