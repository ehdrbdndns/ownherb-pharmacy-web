import { useId, type HTMLAttributes, type ReactNode } from "react";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** 있으면 제목(h2)을 달고 그 이름의 구역(section)이 된다 */
  title?: ReactNode;
  /** 제목 단계 (기본 h2) */
  headingLevel?: 2 | 3;
}

/** 카드 — 카드 바탕(--color-surface) · 모서리 16 · 안쪽 여백 16~24. 누르는 카드가 아니다(누르려면 안에 Button). */
export function Card({ title, headingLevel = 2, className, children, ...rest }: CardProps) {
  const id = useId();
  const H = headingLevel === 3 ? "h3" : "h2";
  return (
    <section className={["ui-card", className].filter(Boolean).join(" ")} aria-labelledby={title ? id : undefined} {...rest}>
      {title && (
        <H id={id} className="ui-card-title">
          {title}
        </H>
      )}
      {children}
    </section>
  );
}
