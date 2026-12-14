// 디자인 토큰 — 값의 기준 (설계서 #102 '디자인 기준' · 티켓 #104).
// 화면 CSS는 src/styles/tokens.css의 CSS 변수만 쓴다. 두 파일 값이 같은지는 styles.test.ts가 지킨다.
// 바탕: 원문 B-8 '밤의 청록'(raw/assignment/v3/ownherb-pharmacy-v13.15R.html N:58034 · N:1770) 색 · 글꼴 분위기.
// 크기 단계는 원문 실제 사용 값(11 · 10.5px)이 아니라 원문 변수(본문 · 보조)와 #102 기준(16 · 14)을 따른다.

/** 색 표. 키 = CSS 변수 --color-<kebab-case> */
export const color = {
  // 바탕
  bg: "#072B29",
  surface: "#0C3A37",
  surfaceSunken: "#09322F",
  // 글자
  text: "#F3EBDA",
  textMuted: "#C6D4D0",
  textSubtle: "#88A39C",
  // 강조(금색) — 다음 단추 채움 · 보조 단추 선 · 선택됨
  accent: "#D8B878",
  accentHover: "#E6CB93",
  onAccent: "#0A2E2B",
  // 선
  border: "#7F9C95",
  focus: "#F3EBDA",
  // 상태 — 색만으로 전하지 않는다(늘 아이콘 · 글자와 함께)
  info: "#66A7B3",
  ok: "#41B181",
  warn: "#E2C489",
  danger: "#D58985",
  // 장식 — 뼈대 화면 덩어리(글자 · 테두리 · 아이콘이 아니어서 대비 검사 밖)
  skeleton: "#1A524C",
} as const;

export type ColorToken = keyof typeof color;

/** 대비 검사 규칙: 어떤 색이 어떤 바탕 위에 올 수 있는가. tokens.test.ts가 모든 조합을 잰다. */
export const contrastRules = {
  /** 글자 · 선이 올라가는 바탕 */
  surfaces: ["bg", "surface", "surfaceSunken"],
  /** 위 모든 바탕에서 글자 · 아이콘으로 쓰는 색 (≥ 4.5) */
  textOn: ["text", "textMuted", "textSubtle", "accent", "info", "ok", "warn", "danger"],
  /** 위 모든 바탕에서 테두리 · 포커스 선으로 쓰는 색 (≥ 3) */
  linesOn: ["border", "focus"],
  /** 채운 바탕 위 글자 [글자, 바탕] (≥ 4.5) */
  fills: [
    ["onAccent", "accent"],
    ["onAccent", "accentHover"],
  ],
} as const satisfies {
  surfaces: readonly ColorToken[];
  textOn: readonly ColorToken[];
  linesOn: readonly ColorToken[];
  fills: readonly (readonly [ColorToken, ColorToken])[];
};

/**
 * 원문 브랜드 색 → 토큰. kept = 원본 그대로, 아니면 AA에 모자라 밝기만 올림(색상 · 채도 유지).
 * 표는 README '디자인 토큰' 절과 같다.
 */
export const brandColors: readonly { name: string; original: string; token: ColorToken; kept: boolean; note?: string }[] = [
  { name: "바탕", original: "#072B29", token: "bg", kept: true },
  { name: "카드", original: "#0C3A37", token: "surface", kept: true },
  { name: "카드2", original: "#09322F", token: "surfaceSunken", kept: true },
  { name: "아이보리(기본 글자 · 포커스)", original: "#F3EBDA", token: "text", kept: true },
  { name: "보조 글자", original: "#C6D4D0", token: "textMuted", kept: true },
  { name: "금색", original: "#D8B878", token: "accent", kept: true },
  { name: "금색 위 글자", original: "#0A2E2B", token: "onAccent", kept: true },
  { name: "주의 글자", original: "#E2C489", token: "warn", kept: true },
  { name: "약한 글자 → 테두리", original: "#7F9C95", token: "border", kept: true, note: "글자로는 4.23이라 테두리(≥3)로만 쓴다" },
  { name: "약한 글자", original: "#7F9C95", token: "textSubtle", kept: false },
  { name: "꺼짐 글자", original: "#56766F", token: "textSubtle", kept: false, note: "약한 글자와 합침. 꺼짐은 점선 테두리 · 글자로도 알린다" },
  { name: "입력 힌트", original: "#6F8B84", token: "textSubtle", kept: false, note: "약한 글자와 합침" },
  { name: "위험(옛 red)", original: "#BF4D46", token: "danger", kept: false },
  { name: "정상(옛 ok)", original: "#2E7D5B", token: "ok", kept: false },
  { name: "안내(옛 sky)", original: "#61A4B0", token: "info", kept: false },
];

/** 글자 단계 (px, 배율 1일 때). CSS에서는 calc(N * var(--font-scale)) — 글자 크게 보기 1.2배가 모두에 걸린다. */
export const fontSize = {
  small: 14,
  body: 16,
  input: 16,
  lead: 18,
  h3: 18,
  h2: 20,
  h1: 24,
  display: 32,
} as const;

/** 글자 크게 보기 배율 */
export const LARGE_TEXT_SCALE = 1.2;

/** 간격 (px, 4의 배수). 키 n = CSS 변수 --space-n */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;

/** 크기 (px) */
export const size = {
  tapMin: 44,
  controlHeight: 56,
  controlHeightPc: 48,
} as const;

/** 모서리 (px) */
export const radius = { sm: 8, md: 16, lg: 20, pill: 999 } as const;
