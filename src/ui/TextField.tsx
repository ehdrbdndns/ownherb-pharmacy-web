import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: ReactNode;
  /** 늘 보이는 도움말 */
  hint?: string;
  /** 틀렸을 때 글. 있으면 aria-invalid + 느낌표 표시 + 글로 알린다 */
  error?: string;
}

/** 입력 칸 — 이름표 위, 칸, 도움말 · 틀림 글 아래. 글자 16px(휴대폰 자동 확대 막음), 높이 --control-height. */
export function TextField({ label, hint, error, className, ...rest }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={["ui-field", error && "ui-field--error", className].filter(Boolean).join(" ")}>
      <label className="ui-field-label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="ui-field-input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
      {hint && (
        <p id={hintId} className="ui-field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="ui-field-error">
          <span className="ui-field-error-mark" aria-hidden="true">
            !
          </span>
          {error}
        </p>
      )}
    </div>
  );
}
