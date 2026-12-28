// 몸 그림 — 목각인형 모양 SVG (티켓 #132). 원문 body() :22134-22146을 그대로 옮긴다: 받침대 → 몸 바탕 → 조각 12 → 윤기 → 윤곽 · 안쪽 선 → 마디 선 · 관절 → 경락 → 경혈 점.
// 원문 최종 화면에서 숨긴 것(경혈 · 경락 이름 글자 .b95-p text, 부위 글자 .b100-lb)은 그리지 않는다.
// 조각 색은 부르는 쪽이 정한다(parts) — 부위 고르기 · 다른 부위 · 몸 그림 확인 '이렇게 보낼게요'(#134)가 같이 쓴다. onPick이 있으면 조각이 단추(원문 role=button · tabindex · aria-pressed).
// 끝없는 반짝임(원문 b81glow · b81on)은 멈춘 모양으로 둔다 (#121 '끝없는 애니메이션 없음').
import { useId, type CSSProperties, type KeyboardEvent, type SVGProps } from "react";
import { figureInk as ink } from "../../design/tokens";
import { FIG_BODY as B } from "../../rules/check/figureData";
import { FIG_PARTS, partLabel, type PartState } from "../../rules/check/figure";

export interface BodyFigureProps {
  /** 조각 키(head · face …)마다 상태 */
  parts: Record<string, PartState>;
  /** 조각을 누르면 그 부위 번호로 부른다. 없으면 그림만 */
  onPick?: (ri: number) => void;
  className?: string;
}

const ROD_X = B.ST.rod.split(" ")[0].slice(1);

export function BodyFigure({ parts, onPick, className }: BodyFigureProps) {
  const u = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const url = (k: string) => `url(#${u}${k})`;
  // 보통 단추처럼: Enter는 누를 때 · Space는 뗄 때, 누르고 있어 되풀이되는 키는 무시
  const keys = (ri: number): SVGProps<SVGGElement> => ({
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (e.key === "Enter" && !e.repeat) onPick?.(ri);
    },
    onKeyUp: (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      e.preventDefault();
      onPick?.(ri);
    },
  });
  return (
    <svg
      className={["fig", className].filter(Boolean).join(" ")}
      viewBox="0 0 200 490"
      role="group"
      aria-label="몸 그림"
      style={{ "--fig-picked": ink.pickedFill } as CSSProperties}
    >
      <defs>
        {Object.entries(B.PC).map(([k, L]) => (
          <clipPath key={k} id={`${u}p${k}`}>
            {L.map((p, i) => (
              <polygon key={i} points={p} />
            ))}
          </clipPath>
        ))}
        <clipPath id={`${u}sil`}>
          <path d={B.S} />
        </clipPath>
        <filter id={`${u}bl`} x="-20%" y="-5%" width="140%" height="110%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <mask id={`${u}mr`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="490">
          <rect width="200" height="490" fill="#fff" />
          <path d={B.S} transform="translate(-5.5 0)" fill="#000" />
        </mask>
        <mask id={`${u}ml`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="490">
          <rect width="200" height="490" fill="#fff" />
          <path d={B.S} transform="translate(2.6 0)" fill="#000" />
        </mask>
      </defs>
      {/* 받침대 */}
      <g className="fig-deco" aria-hidden="true">
        <ellipse cx="100" cy="481" rx="44" ry="6.2" fill={ink.gold} />
        <ellipse cx="100" cy="478.6" rx="44" ry="5.6" fill={ink.gold} />
        <path d="M58 478.4 Q100 473.6 142 478.4" fill="none" stroke={ink.gold} strokeWidth="0.7" />
        <path d={B.ST.rod} fill="none" stroke={ink.rod} strokeWidth="2.6" />
        <ellipse cx={ROD_X} cy="476.5" rx="3.4" ry="1.2" fill={ink.cap} />
      </g>
      <path className="fig-deco" d={B.S} fill={ink.body} aria-hidden="true" />
      {FIG_PARTS.map((p) => {
        const s = parts[p.k] ?? {};
        const cls = ["fig-part", s.on && "is-on", s.done && "is-done", s.color && "is-hot", s.tint && "is-pre"].filter(Boolean).join(" ");
        const label = `${partLabel(p)}${s.value ? ` · 가장 센 ${s.value}` : ""}`;
        // 강도 색 --z (원문 .hot :58495) · 분야 체크 답 색 --pz (원문 .pre15z :59268) — 칠하는 법은 check.css
        const vars = { "--i": p.ri, ...(s.color ? { "--z": s.color } : {}), ...(s.tint ? { "--pz": s.tint } : {}) } as CSSProperties;
        return (
          <g
            key={p.k}
            className={cls}
            style={vars}
            data-part={p.k}
            {...(onPick
              ? { role: "button", tabIndex: 0, "aria-pressed": !!(s.pressed ?? s.on), "aria-label": label, onClick: () => onPick(p.ri), ...keys(p.ri) }
              : { role: "img", "aria-label": label })}
          >
            <path d={B.S} clipPath={url(`p${p.k}`)} />
          </g>
        );
      })}
      {/* 윤기 */}
      <g className="fig-deco" aria-hidden="true" clipPath={url("sil")}>
        <path d={B.S} fill="none" stroke={ink.gold} strokeWidth="9" opacity="0.075" />
        <path d={B.S} fill={ink.gold} opacity="0.1" mask={url("mr")} />
        <path d={B.S} fill={ink.body} opacity="0.9" mask={url("ml")} />
        <g filter={url("bl")}>
          {B.G.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={ink.sheen} strokeWidth="7" opacity="0.75" />
          ))}
        </g>
      </g>
      <path className="fig-deco" d={B.S} fill="none" stroke={ink.outline} strokeWidth="0.9" aria-hidden="true" />
      <g className="fig-deco" aria-hidden="true" fill="none" stroke={ink.inner} strokeWidth="0.6">
        {B.D.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {/* 마디 선 · 관절 */}
      <g className="fig-deco" aria-hidden="true" clipPath={url("sil")} fill="none">
        {B.SE.map((d, i) => (
          <g key={i}>
            <path d={d} transform="translate(0 .9)" stroke={ink.sheen} strokeWidth="1" opacity="0.95" />
            <path d={d} stroke={ink.gold} strokeWidth="1.25" />
          </g>
        ))}
        {B.JC.map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.85} stroke={ink.gold} strokeWidth="0.9" opacity="0.8" />
        ))}
      </g>
      {/* 경락 (任脈은 점선 없이) */}
      <g className="fig-deco" aria-hidden="true" fill="none" stroke={ink.gold} opacity="0.75">
        {B.MER.map(([d, n], i) => (n === "任脈" ? <path key={i} d={d} strokeWidth="0.8" /> : <path key={i} d={d} strokeWidth="0.75" strokeDasharray="2.2 1.6" />))}
      </g>
      {/* 경혈 점 */}
      <g className="fig-deco" aria-hidden="true" fill={ink.point} stroke={ink.sheen} strokeWidth="0.7">
        {B.PT.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.55" />
        ))}
      </g>
    </svg>
  );
}
