import type { ButtonHTMLAttributes } from "react";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = 청록색 채움(다음 · 보내기, 화면에 하나) · secondary = 청록색 선 · quiet = 글자만(건너뛰기 · 이전) */
  variant?: "primary" | "secondary" | "quiet";
  /** 줄 너비 가득 */
  block?: boolean;
}

/** 단추. 높이 --control-height(휴대폰 56 · PC 48), 알약 모양. 기본 type=button. */
export function Button({ variant = "primary", block = false, type = "button", className, ...rest }: ButtonProps) {
  const cls = ["ui-btn", `ui-btn--${variant}`, block && "ui-btn--block", className].filter(Boolean).join(" ");
  return <button type={type} className={cls} {...rest} />;
}
