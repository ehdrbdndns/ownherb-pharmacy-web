// 디자인 토큰 — 값의 기준 (설계서 #102 '디자인 기준' · 티켓 #104).
// 화면 CSS는 src/styles/tokens.css의 CSS 변수만 쓴다. 두 파일 값이 같은지는 styles.test.ts가 지킨다.
// 바탕: 원문 A 얼굴 B-8 '밤의 청록'(raw/assignment/v3/ownherb-pharmacy-v13.15R.html N:58028~58460 x99-fix10-b8) 색 · 글꼴 · 자간 · 모서리 (이슈 #121).
// 크기 단계는 원문 실제 사용 값(11 · 10.5px)이 아니라 원문 변수(본문 · 보조)와 #102 기준(16 · 14)을 따른다.

import { screen } from "./contrast";

/** 색 표. 키 = CSS 변수 --color-<kebab-case>. 원문 A 얼굴(B-8 '밤의 청록', N:58034 상수) 값 — 대비가 모자란 것만 같은 색상에서 명도를 옮겼다(brandColors). */
export const color = {
  // 바탕 — 원문 휴대폰 화면 바탕은 CARD #0C3A37, 쪽 전체 · 한 단계 깊은 면은 NIGHT #072B29
  bg: "#0C3A37",
  surface: "#072B29",
  surfaceSunken: "#09322F",
  // 띠 바탕 — 금 옅은 판(원문 rgba(216,184,120,.14)을 바탕 위에 겹친 값) · 경고 · 주의 · 완료 띠 (N:58119~58121)
  accentSoft: "#294C40",
  dangerSoft: "#3A2422",
  warnSoft: "#3A3320",
  okSoft: "#173A2E",
  // 글자 — 제목 아이보리 · 본문 16~18 · 단추 · 보조 14~15 · 약한 글자 (N:58282~58285)
  text: "#F3EBDA",
  textBody: "#E6EDEA",
  textControl: "#C6D4D0",
  textMuted: "#A9BDB7",
  textSubtle: "#85A19A",
  // 강조(금색) — 주 단추 윤곽 · 큰 숫자 · 선택됨
  accent: "#D8B878",
  accentHover: "#E9CF98",
  accentMuted: "#B7A879",
  onAccent: "#0A2E2B",
  // 선 — border는 입력칸 · 체크칸 경계(≥ 3:1), line · lineStrong은 장식 헤어라인(원문 rgba(233,223,201,.12) · .28)
  border: "#7F9C95",
  line: "#E9DFC91F",
  lineStrong: "#E9DFC947",
  focus: "#F3EBDA",
  // 상태 — 색만으로 전하지 않는다(늘 아이콘 · 글자와 함께)
  info: "#66A7B3",
  ok: "#9CD6B9", // 원문 #8FD1B0 — 번짐 가장 밝은 곳 위 4.26이라 명도만 올림 (brandColors)
  warn: "#E3C68C", // 원문 #E2C489 — 번짐 위 4.47이라 명도만 올림
  danger: "#E8A98E",
  // 장식 — 뼈대 화면 덩어리(글자 · 테두리 · 아이콘이 아니어서 대비 검사 밖)
  skeleton: "#1A524C",
} as const;

export type ColorToken = keyof typeof color;

/**
 * 금빛 번짐 — 원문 A(B-8) 값 그대로 (#121). 원문은 금색을 `mix-blend-mode: screen`으로 섞는다. 바탕이 한 색이라 우리는
 * 같은 결과가 나오는 색 `glowColor`(금색을 바탕에 screen으로 섞은 값)를 보통 투명도로 얹는다(tokens.css --glow-color, styles.test.ts가 지킨다).
 * - title: 제목 뒤 지름 350(PC 600) 원, 가운데 22% · 42% 지점 8% · 70% 지점 0 (원문 N:58053 + 크기 N:58403). 움직임 없음.
 * - button: 주 단추 · 체크 칸 안 원, 가운데 30% · 38% 지점 12% · 70% 지점 0 (원문 N:58046). 원문은 투명도 .55 ↔ 1로 숨쉬지만(b8breath)
 *   우리는 멈춘 그림이라 그 평균 77.5%로 고정한다. 쓸어가는 금선(b8sweep)도 없다.
 */
export const glow = {
  title: { peak: 22, mid: 8 },
  button: { peak: 30, mid: 12, opacity: 77.5 },
} as const;

/** 번짐 색: 금색을 화면 바탕에 screen으로 섞은 값 */
export const glowColor = screen(color.accent, color.bg);

/** 번짐이 바탕을 가장 밝게 하는 정도(0~1) — 대비 시험은 둘 중 밝은 쪽으로 잰다 */
export const glowPeakAlpha = { title: glow.title.peak / 100, button: (glow.button.peak / 100) * (glow.button.opacity / 100) } as const;

/** 대비 검사 규칙: 어떤 색이 어떤 바탕 위에 올 수 있는가. tokens.test.ts가 모든 조합을 잰다. */
export const contrastRules = {
  /** 글자 · 선이 올라가는 바탕 */
  surfaces: ["bg", "surface", "surfaceSunken"],
  /** 위 모든 바탕에서 글자 · 아이콘으로 쓰는 색 (≥ 4.5) */
  textOn: ["text", "textBody", "textControl", "textMuted", "textSubtle", "accent", "accentHover", "accentMuted", "info", "ok", "warn", "danger"],
  /** 띠 바탕(금 옅은 판 · 경고 · 주의 · 완료) — 약한 글자 · 안내색은 올리지 않는다 */
  bands: ["accentSoft", "dangerSoft", "warnSoft", "okSoft"],
  /** 띠 바탕 위 글자 (≥ 4.5) */
  textOnBand: ["text", "textBody", "textControl", "textMuted", "accent", "accentHover", "ok", "warn", "danger"],
  /** 금빛 번짐 가장 밝은 곳(바탕 위 glowColor, glowPeakAlpha 중 큰 쪽) 위 글자 (≥ 4.5) — 번짐 위 글은 이 색만 쓴다 (금색 글자는 선택됨 금색 accentHover. 원문 금색 accent는 번짐 위 3.95라 번짐 위 글자로 쓰지 않는다) */
  textOnGlow: ["text", "textBody", "textControl", "accentHover", "ok", "warn"],
  /** 위 모든 바탕에서 테두리 · 포커스 선으로 쓰는 색 (≥ 3) */
  linesOn: ["border", "focus", "accent"],
  /** 채운 바탕 위 글자 [글자, 바탕] (≥ 4.5) */
  fills: [
    ["onAccent", "accent"],
    ["onAccent", "accentHover"],
  ],
  /** 대비 검사 밖: 장식만 (뼈대 덩어리 · 나눔 헤어라인). 입력칸 · 체크칸 경계는 border를 쓴다 */
  decor: ["skeleton", "line", "lineStrong"],
} as const satisfies {
  surfaces: readonly ColorToken[];
  textOn: readonly ColorToken[];
  bands: readonly ColorToken[];
  textOnBand: readonly ColorToken[];
  textOnGlow: readonly ColorToken[];
  linesOn: readonly ColorToken[];
  fills: readonly (readonly [ColorToken, ColorToken])[];
  decor: readonly ColorToken[];
};

/**
 * 원문 A 얼굴 색 → 토큰. kept = 원본 그대로, 아니면 AA에 모자라 명도만 옮김(색상 · 채도 유지).
 * 표는 docs/style-colors.md와 같다.
 */
export const brandColors: readonly { name: string; original: string; token: ColorToken; kept: boolean; glow?: boolean; note?: string }[] = [
  { name: "화면 바탕 (CARD)", original: "#0C3A37", token: "bg", kept: true },
  { name: "깊은 면 (NIGHT)", original: "#072B29", token: "surface", kept: true },
  { name: "막대 바탕 (CARD2)", original: "#09322F", token: "surfaceSunken", kept: true },
  { name: "아이보리 (제목 · 포커스)", original: "#F3EBDA", token: "text", kept: true },
  { name: "본문 16~18", original: "#E6EDEA", token: "textBody", kept: true },
  { name: "단추 · 보조", original: "#C6D4D0", token: "textControl", kept: true },
  { name: "보조 14~15", original: "#A9BDB7", token: "textMuted", kept: true },
  { name: "금색", original: "#D8B878", token: "accent", kept: true },
  { name: "선택됨", original: "#E9CF98", token: "accentHover", kept: true },
  { name: "금색 위 글자", original: "#0A2E2B", token: "onAccent", kept: true },
  { name: "주의 · 알약 글자", original: "#E2C489", token: "warn", kept: false, glow: true, note: "평평한 바탕은 통과, 금빛 번짐 가장 밝은 곳 위 4.47 → 명도만 올림 (#121 번짐 원문 값)" },
  { name: "빨강계", original: "#E8A98E", token: "danger", kept: true },
  { name: "초록계", original: "#8FD1B0", token: "ok", kept: false, glow: true, note: "평평한 바탕은 통과, 번짐 가장 밝은 곳 위 4.26 → 명도만 올림" },
  { name: "경고 띠", original: "#3A2422", token: "dangerSoft", kept: true },
  { name: "주의 띠", original: "#3A3320", token: "warnSoft", kept: true },
  { name: "완료 띠", original: "#173A2E", token: "okSoft", kept: true },
  { name: "약한 글자 → 테두리", original: "#7F9C95", token: "border", kept: true, note: "글자로는 4.23이라 입력칸 · 체크칸 경계(≥3)로 쓴다" },
  { name: "약한 글자 12~13", original: "#7F9C95", token: "textSubtle", kept: false },
  { name: "꺼짐 글자", original: "#56766F", token: "textSubtle", kept: false, note: "약한 글자와 합침. 꺼짐은 점선 테두리 · 글자로도 알린다" },
  { name: "입력 힌트", original: "#6F8B84", token: "textSubtle", kept: false, note: "약한 글자와 합침" },
  { name: "로고 PHARMACY (#E2C489 투명도 62%)", original: "#91906A", token: "accentMuted", kept: false, note: "투명도 62% → 80% (바탕에 겹친 불투명 값)" },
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
  hero: 36,
  numeral: 48,
  /** 2단계 홈 큰 제목 '상담까지 n일' (원문 A N:58077 38px) */
  headline: 38,
  /** 2단계 홈 큰 시각 '17:30' (원문 A N:58080 56px) */
  clock: 56,
  /** 기본정보 이름표 · 키·몸무게 지수 제목 · 아이 안내 (원문 :35237 · :35250 · :54269 15px) */
  label: 15,
  /** 키·몸무게 지수 큰 숫자 (원문 :35251 44px) */
  bmi: 44,
} as const;

/** 글자 크게 보기 배율 */
export const LARGE_TEXT_SCALE = 1.2;

/** 간격 (px, 4의 배수). 키 n = CSS 변수 --space-n */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;

/**
 * 원문 그대로 둔 크기 (px) — 4의 배수 규칙의 예외. 기본정보 · BMI 막대 (#133 리뷰: 원문 값을 되돌리고, 키우는 것은 접근성 때문만).
 * 키 = CSS 변수 --exact-키 (tokens.css). 원문 G-ik3 :35244-35257 · 고-3 :54269
 */
export const exact = {
  /** 막대 두께 (.g3-bz-t height) */
  bmiTrack: 14,
  /** 손잡이 지름 (.g3-bz-k 26 · 가운데 -13 · 위 -6은 계산) */
  bmiKnob: 26,
  /** 지수 칸 안 사이 (.g3-bmi gap) */
  bmiGap: 10,
  /** 막대 위 (.g3-bz margin-top) */
  bmiTop: 14,
  /** 경계 글자 위 (.g3-bz-n margin-top) */
  bmiTickTop: 6,
  /** 키 · 몸무게 칸 안 숫자와 단위 사이 (.hw54 gap) */
  hwGap: 6,
  /** 작성 · 생년월일 · 나이 줄 좌우 (.g3-who padding 12 14) */
  whoPadX: 14,
  /** 아이 안내 위아래 · 사이 (.f3-kidbmi padding 14 16 · gap 10) */
  kidPadY: 14,
  kidGap: 10,
  /** 몸 그림 높이 — 부위 고르기 · 다른 부위 (#132, 원문 휴대폰 화면에서 잰 값: svg 163×400 · 150×367, G-ik4 :35600-35602) */
  figH: 400,
  figHMore: 367,
  /** 몸 그림과 부위 줄 사이 · 부위 줄 위아래 안쪽 (잰 값 10, .b100-rb padding 6px 8px :35593). 줄 사이 5 · 4는 누르는 곳 사이 8로 올림 */
  figGap: 10,
  figRowPadY: 6,
  /** 부위 줄 높이 — 부위 고르기 53 · 다른 부위 50 (잰 값), 고른 뒤 작은 '불편한 곳이 없어요' 45 */
  figRowH: 53,
  figRowHMore: 50,
  figNoneH: 45,
  /** 답한 조각 번짐 drop-shadow 3px · 7px (원문 .hot :58495 · .pre15z :59268) */
  figGlow: 3,
  figGlowWide: 7,
  /** '자주 놓치는 것' 칸 좌우 안쪽 (.b81-miss padding 8px 10px :35604). 칩 사이 5는 누르는 곳 사이 8로 올림 */
  missPadX: 10,
  /** '자주 놓치는 것' 이름표 폭 · 칩 높이 · 칩 위아래 · 좌우 안쪽 (.b81-miss > b flex 52px · .b81-c min-height 52 · padding 6px 2px :35605-35608) */
  missLabelW: 52,
  missChipH: 52,
  missChipPadY: 6,
  missChipPadX: 2,
  /** '앞에서 답한 불편' 줄 사이 6 · 칸 사이 10 · 색 점 10 · 점과 글 사이 6 (원문 .pre15 :59269-59272) */
  preGapY: 6,
  preGapX: 10,
  preDot: 10,
  preItemGap: 6,
  /** 몸 그림 확인 '이렇게 보낼게요' (#134, 원문 :35670-35697): 부위 줄 좌우 안쪽 10 (.b81-sr padding 6px 10px — 위아래 6은 figRowPadY) · 줄 안 이름과 막대 사이 2 (.b81-sr gap 2px) · 범례 칸 높이 10 · 칸 사이 2 */
  mapRowPadX: 10,
  mapRowGap: 2,
  legendH: 10,
  legendGap: 2,
  /** 가장 센 값 칸 폭 22 (.g4-v min-width) · 많을 때(5줄 이상) 줄 위아래 3 (data-n many :35677) */
  mapValueW: 22,
  mapRowPadYMany: 3,
} as const;

/**
 * 몸 그림(목각인형 SVG) 장식 색 (#132) — 원문 휴대폰 화면(A 얼굴 B-8이 칠한 뒤)에서 잰 값 그대로. 그림 안 장식이라 글자 대비와 상관없다.
 * SVG 속성으로 넣는다 (CSS는 토큰만). 조각의 바탕 · 켜짐 · 포커스는 CSS 토큰(--color-bg · --color-accent · --color-focus).
 */
export const figureInk = {
  /** 받침대 판 · 테두리 · 마디 선 · 경락 선 · 관절 (#D8B878 = accent) */
  gold: "#D8B878",
  /** 받침대 막대 */
  rod: "#9AA9B5",
  /** 받침대 막대 끝 */
  cap: "#1E4A47",
  /** 몸 바탕 · 조각 바탕 (= bg) */
  body: "#0C3A37",
  /** 몸 윤곽 */
  outline: "#7F93A3",
  /** 안쪽 선 */
  inner: "#B7C4CE",
  /** 윤기 · 마디 밑줄 (rgba(233,223,201,.18)) */
  sheen: "#E9DFC92E",
  /** 경혈 점 */
  point: "#B4372A",
  /** 고른 조각 — 원문 #CFE3E8을 B-8 테마가 바꾼 값(#1E4A47 · 금 선 2.4, :58176-58177)은 몸 색 #0C3A37과 거의 같아 고른 것이 안 보여
   *  옅은 금으로 칠한다 (사용자 결정 2026-12-21). 분야 체크 답 색(preNone 주황 · 빨강)과 다르게 채도를 낮춘 금 */
  pickedFill: "#C9B98F",
  /** 분야 체크 답 색 (원문 preMap C :59187 — 강도 없음 · 7 이상 · 4 이상 · 그 밑) */
  preNone: "#E0A458",
  preHigh: "#E5533D",
  preMid: "#F08C3A",
  preLow: "#E8C35A",
} as const;

/** 크기 (px) */
export const size = {
  tapMin: 44,
  controlHeight: 56,
  controlHeightPc: 48,
  /** 몸 그림 확인 '이렇게 보낼게요' (#134, 원문 :35670-35697) — 그림 높이 300 · '다른 부위 더 고르기' 높이 52 (4의 배수라 exact가 아님) */
  mapFigH: 300,
  mapMoreH: 52,
} as const;

/** 모서리 (px) — 원문 A는 카드 · 단추 · 칩 모두 0, 원(체크 점 · 고리)만 둥글다. 예외는 앱 시작의 큰 단추 하나(원문 14 → 4의 배수 16) */
export const radius = { sm: 0, md: 0, lg: 0, cta: 16, pill: 999 } as const;
