// 원문 v13.15R에서 몸 그림(목각인형 SVG) 자료를 뽑는다 (티켓 #132). scripts/gen-body-figure.ts · figureData.test.ts가 같이 쓴다.
// 뽑는 곳 (원문 줄):
//   :22128 const BODY = { S 몸 윤곽 · PC 조각별 자르기 다각형 · D 안쪽 선 · G 윤기 · SE 마디 선 · JC 관절 · MER 경락 · PT 경혈 · ST 받침대 · vb } (그리는 데 쓰는 것만)
//   :22107-22112 const PIECES = [{ k, n, ri, hz, g }] — 조각 12 + 몸 전체 (조각 = 부위 안 증상 묶음)
//   :22131 const HEAT = 강도 1~10 색 (1 파랑 → 10 빨강)
// 그리는 방법(원문 body() :22134-22146)은 BodyFigure.tsx가 그대로 따른다.

/** 몸 그림이 그리는 데 쓰는 것만 (원문 최종 화면에서 숨긴 경락 이름 ML · 부위 글자 LB · 경혈 이름, 안 쓰는 R · dots · ST.base는 뺌) */
export interface FigureBody {
  S: string;
  D: string[];
  G: string[];
  ST: { rod: string };
  vb: [number, number, number, number];
  MER: [string, string][];
  /** 경혈 점 x · y */
  PT: [number, number][];
  SE: string[];
  JC: [number, number, number][];
  PC: Record<string, string[]>;
}

export interface FigurePiece {
  /** 조각 이름 (원문 PIECES k) — 몸 그림 조각 id */
  k: string;
  /** 조각 이름 (화면 · 읽기) */
  n: string;
  /** 부위 번호 0~6 */
  ri: number;
  /** 한자 이름 */
  hz: string;
  /** 이 조각에 드는 증상 묶음 이름. 몸 전체(마음)는 null — 몸 그림에 조각이 없다 */
  g: string[] | null;
}

const after = (html: string, marker: string) => {
  const i = html.indexOf(marker);
  if (i < 0) throw new Error(`원문에 ${marker} 없음`);
  return html.slice(i + marker.length);
};

export function extractFigure(html: string): { body: FigureBody; pieces: FigurePiece[]; heat: string[] } {
  // BODY는 JSON 한 덩어리 (:22128)
  const bodyText = after(html, " const BODY=");
  const raw = JSON.parse(bodyText.slice(0, bracketEnd(bodyText)));
  const body: FigureBody = {
    S: raw.S,
    D: raw.D,
    G: raw.G,
    ST: { rod: raw.ST.rod },
    vb: raw.vb,
    MER: raw.MER,
    PT: raw.PT.map(([x, y]: [number, number]) => [x, y]),
    SE: raw.SE,
    JC: raw.JC,
    PC: raw.PC,
  };
  // PIECES · HEAT는 자바스크립트 배열 글 — 이름 · 숫자 · 글자만 들어 있다
  const pcText = after(html, " const PIECES=");
  const pieces = new Function(`return ${pcText.slice(0, bracketEnd(pcText))}`)() as FigurePiece[];
  const heatText = after(html, " const HEAT=");
  const heat = new Function(`return ${heatText.slice(0, bracketEnd(heatText))}`)() as string[];
  return { body, pieces, heat };
}

/** 여는 괄호에서 짝이 맞는 닫는 괄호 다음 자리 (따옴표 안은 건너뜀) */
function bracketEnd(s: string): number {
  let depth = 0;
  let q: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") q = c;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  throw new Error("괄호 짝이 맞지 않음");
}
