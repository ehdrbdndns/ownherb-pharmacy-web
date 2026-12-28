import { useId, type InputHTMLAttributes } from "react";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> {
  label: string;
  description?: string;
}

/**
 * 체크 칸 — 줄 전체(높이 ≥ 44)가 누르는 곳. 진짜 input은 줄을 덮는 투명 칸이라 화면 읽기 · 키보드가 그대로 쓴다.
 * 눈에 보이는 네모(24px)는 켜지면 청록색 채움 + ✓(ui.css ::after).
 */
export function Checkbox({ label, description, className, ...rest }: CheckboxProps) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={["ui-check", className].filter(Boolean).join(" ")}>
      <input id={id} type="checkbox" className="ui-check-input" aria-describedby={description ? descId : undefined} {...rest} />
      <span className="ui-check-box" aria-hidden="true" />
      <span className="ui-check-text">
        <label htmlFor={id} className="ui-check-label">
          {label}
        </label>
        {description && (
          <span id={descId} className="ui-check-desc">
            {description}
          </span>
        )}
      </span>
    </div>
  );
}
