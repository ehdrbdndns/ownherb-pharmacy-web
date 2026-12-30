// 디자인 토큰 — 값의 기준. 화면 CSS는 src/styles/tokens.css의 CSS 변수만 쓴다. 두 파일 값이 같은지는 styles.test.ts가 지킨다.
// 바탕: 원문 v13.69R의 남색 얼굴(x99-fix10-b8) — 2단계 화면 20개를 열어 '그려진 값'을 잰 것이다. 잰 표는 docs/style-colors.md.
// 사용자 결정(2026-12-28): 색 · 효과는 원문과 100% 같게. 읽기 어려운 색도 고치지 않고 목록으로 보고한다(contrastReport).

import { screen } from "./contrast";

/** 색 표. 키 = CSS 변수 --color-<kebab-case>. 원문 v13.69R 값 그대로 */
export const color = {
  // 바탕 — 원문 휴대폰 화면 바탕은 CARD, 쪽 전체 · 한 단계 깊은 면은 NIGHT
  bg: "#12335C",
  surface: "#0A2642",
  surfaceSunken: "#0E2C52",
  // 띠 바탕 — 강조 옅은 판(원문 rgba(97,164,176,.10)을 바탕 위에 겹친 값) · 경고 · 주의 · 완료 띠
  accentSoft: "#1A3E64",
  dangerSoft: "#3A2422",
  warnSoft: "#1B3D63",
  okSoft: "#14365F",
  // 글자 — 단추 · 큰 글자 · 제목과 본문 · 보조 · 설명 · 꺼짐 · 입력 힌트
  text: "#F2F6F8",
  textBody: "#F0F5F7",
  textSoft: "#DFE6EC",
  textControl: "#B8C7D3",
  textMuted: "#B8C7D3",
  textSubtle: "#8798AB",
  placeholder: "#8293A6",
  // 강조(청록) — 윤곽 · 아이콘 · 선택됨 글자
  accent: "#61A4B0",
  /** 채운 단추 · 켜진 막대 · 고른 체크 칸 (선 · 아이콘은 accent, 글자는 accentHover) */
  accentFill: "#2F7D8B",
  accentHover: "#9FCFD8",
  /** 고른 탭의 아이콘 뒤 밝은 판 */
  tabPill: "#EAF3F5",
  onAccent: "#FFFFFF",
  // 선 — border는 입력칸 · 체크칸 경계(≥ 3:1), line · lineStrong은 장식 헤어라인, 원문 rgba(220,232,238,.12) · .28
  border: "#8798AB",
  line: "#DCE8EE1F",
  lineStrong: "#DCE8EE47",
  focus: "#F2F6F8",
  // 상태 — 색만으로 전하지 않는다(늘 아이콘 · 글자와 함께)
  info: "#61A4B0",
  ok: "#8FD1B0",
  warn: "#8CC3CD",
  danger: "#E8A98E",
  // 장식 — 뼈대 화면 덩어리(글자 · 테두리 · 아이콘이 아니어서 대비 검사 밖)
  skeleton: "#25456E",
  /** 마지막 확인: 꼭 채워야 하는 칸의 '!' 바탕 · 고리 조각, 빈 조각과 그 안쪽 (원문 v13.69R) */
  alertFill: "#C2412D",
  ringEmpty: "#5B6B7A",
  ringIn: "#DCE8EE2E",
  /** 수면 시간 막대 테두리 · 손잡이 둘레 */
  sliderLine: "#DCE8EE33",
  /** 하루 시계 칸: 잠 · 식사 · 커피와 차 · 불편한 때 · 빈 칸 (원문 v13.69R이 그린 값) */
  clockSleep: "#6F96FF",
  clockMeal: "#FFC93C",
  clockCoffee: "#B5652E",
  clockBad: "#8695A3",
  clockEmpty: "#FFFFFF12",
} as const;

export type ColorToken = keyof typeof color;

/**
 * 은은한 빛 — 원문 값 그대로. 원문은 강조색을 `mix-blend-mode: screen`으로 섞는다. 바탕이 한 색이라 우리는
 * 같은 결과가 나오는 색 `glowColor`(강조색을 바탕에 screen으로 섞은 값)를 보통 투명도로 얹는다.
 * - title: 제목 뒤 지름 350(PC 600) 원, 가운데 22% · 42% 지점 8% · 70% 지점 0. 원문도 움직이지 않는다.
 * - button: 주 단추 안 원, 가운데 30% · 38% 지점 12% · 70% 지점 0. 투명도 .55 ↔ 1로 4.2초마다 숨쉰다 (styles/motion.css).
 */
export const glow = {
  title: { peak: 22, mid: 8 },
  button: { peak: 30, mid: 12, low: 55, high: 100, still: 85 },
} as const;

/** 번짐 색: 강조색을 화면 바탕에 screen으로 섞은 값 */
export const glowColor = screen(color.accent, color.bg);

/** 번짐이 바탕을 가장 밝게 하는 정도(0~1) — 대비는 가장 밝은 순간으로 잰다 */
export const glowPeakAlpha = { title: glow.title.peak / 100, button: (glow.button.peak / 100) * (glow.button.high / 100) } as const;

/** 대비를 재는 조합 [글자 · 선, 바탕, 기준]. 원문 색이라 모자라도 고치지 않는다 — tokens.test.ts가 모자란 것의 목록(contrastKnown)이 그대로인지만 지킨다 */
export const contrastRules = {
  surfaces: ["bg", "surface", "surfaceSunken"],
  textOn: ["text", "textBody", "textSoft", "textControl", "textMuted", "textSubtle", "placeholder", "accent", "accentHover", "info", "ok", "warn", "danger"],
  /** 띠 바탕(강조 옅은 판 · 경고 · 주의 · 완료) */
  bands: ["accentSoft", "dangerSoft", "warnSoft", "okSoft"],
  textOnBand: ["text", "textBody", "textControl", "textMuted", "accentHover", "ok", "warn", "danger"],
  /** 번짐 가장 밝은 곳 위 글자 */
  textOnGlow: ["text", "textBody", "textControl", "accentHover", "ok", "warn"],
  /** 테두리 · 포커스 선 (≥ 3) */
  linesOn: ["border", "focus", "accent"],
  /** 채운 바탕 위 글자 [글자, 바탕] */
  fills: [["onAccent", "accentFill"], ["onAccent", "alertFill"]],
  /** 대비 검사 밖: 장식만 (뼈대 덩어리 · 나눔 헤어라인) */
  decor: ["skeleton", "line", "lineStrong", "tabPill", "ringEmpty", "ringIn", "sliderLine", "clockSleep", "clockMeal", "clockCoffee", "clockBad", "clockEmpty"],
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

/** 원문 값이라 그대로 두는, 기준(글자 4.5 · 선 3)에 못 미치는 조합 — 보고 목록. 'glow' = 번짐 가장 밝은 곳 */
export const contrastKnown: readonly string[] = [
  "accentHover/glow 4.31",
  "ok/glow 4.14",
  "placeholder/bg 4.04",
  "placeholder/surfaceSunken 4.45",
  "textControl/glow 4.22",
  "textSubtle/bg 4.30",
  "warn/glow 3.76",
];

/** 글자 단계 (px, 배율 1일 때). CSS에서는 calc(N * var(--font-scale)) — 글자 크게 보기 1.2배가 모두에 걸린다. */
export const fontSize = {
  small: 14,
  body: 16,
  input: 16,
  lead: 18,
  h3: 18,
  h2: 20,
  h1: 22,
  /** 2단계 글자 — 원문 v13.69R 그려진 값 (사용자 결정(2026-12-28): 최소 14 기준 대신 원문 크기) */
  tiny: 11,
  micro: 12,
  note: 13,
  q: 17,
  card: 19,
  goal: 21,
  form: 24,
  date: 30,
  display: 32,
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
  /** 2단계 v13.69R: 질문 머리 위 · 고른 칸 동그라미 자리와 ✓ · 대상 카드 동그라미 · 안전 확인 단추 폭 */
  headTop: 2,
  homeWhen: 58,
  homePlace: 14,
  homeChange: 17,
  formTitle: 83,
  consTitle: 11,
  consRow: 77,
  consKnob: 18,
  dotAt: 5,
  /** 수면 시간 막대 */
  slRailTop: 15,
  slRail: 10,
  slKnobTop: 6,
  slTick: 2,
  slRing: 3,
  goalRing: 5,
  dotCheck: 11,
  whoRing: 22,
  whoRingOn: 7,
  whoAt: 14,
  whoLine: 3,
  safeBtn: 54,
  /** 안내 줄 · 마지막 확인 · 보냈어요 (원문 v13.69R 그려진 값) */
  footHint: 6,
  rvGap: 14,
  rvCountTop: 30,
  rvMark: 22,
  rvIcon: 30,
  rvPad: 10,
  symGap: 22,
  rvLine: 6,
  sentPadTop: 18,
  sentLineTop: 26,
  sentLineAt: 30,
  figRowGap: 5,
  /** 앱 시작 · 연결 · 동의의 큰 단추 높이 (원문 v13.69R 그려진 값) */
  ctaH: 54,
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
  /** 몸 그림 높이 — 부위 고르기 · 다른 부위 (#132, 원문 v13.69R 휴대폰 틀 412에서 잰 값: 428 · 392) */
  figH: 428,
  figHMore: 392,
  /** 몸 그림과 부위 줄 사이 · 부위 줄 위아래 안쪽 (잰 값 10, .b100-rb padding 6px 8px :35593). 줄 사이는 figRowGap */
  figGap: 10,
  figRowPadY: 6,
  /** 부위 줄 높이 — 부위 고르기 57(원문 v13.69R) · 다른 부위 54 (잰 값), 고른 뒤 작은 '불편한 곳이 없어요' 45 */
  figRowH: 57,
  figRowHMore: 54,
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
  /** 받침대 판 · 테두리 · 마디 선 · 경락 선 · 관절 (= accent) */
  gold: "#61A4B0",
  /** 받침대 막대 */
  rod: "#9AA9B5",
  /** 받침대 막대 끝 */
  cap: "#25456E",
  /** 몸 바탕 · 조각 바탕 (= bg) */
  body: "#12335C",
  /** 몸 윤곽 */
  outline: "#7F93A3",
  /** 안쪽 선 */
  inner: "#B7C4CE",
  /** 윤기 · 마디 밑줄 (rgba(220,232,238,.18)) */
  sheen: "#DCE8EE2E",
  /** 경혈 점 */
  point: "#B4372A",
  /** 고른 조각 — 원문 그려진 값(#25456E · 청록 선 2.4)은 몸 색 #12335C와 거의 같아 고른 것이 안 보인다.
   *  밝게 칠한다는 사용자 결정(2026-12-21)을 이어, 색은 원문의 '선택됨' 색을 쓴다 (사용자 결정 2026-12-28: 색은 원문) */
  pickedFill: "#9FCFD8",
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

/** 모서리 (px) — 원문 A는 카드 · 단추 · 칩 모두 0, 원(체크 점 · 고리)만 둥글다. 예외는 잠깐 알림 하나(16) */
export const radius = { sm: 0, md: 0, lg: 0, pill: 999 } as const;
