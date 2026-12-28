// 6단계 전용 디자인 토큰 표 (티켓 #138 · 설계서 #137). 6단계 틀(.s6) 안에서만 켠다 — 1 · 2단계 토큰(src/design/tokens.ts)은 바꾸지 않는다.
// 값 = 원문 v13.69R 화면에 실제로 그려진 값 (코드 값과 다르면 그려진 값).
// 원문 줄: 네 탭 :61845-61985 · 점검 :60740-60763 · 지금 컨디션 :61111-61215 · 종이 :61889-61912 · 위 줄 :59386-59404 · B-8 색 :58198-58640
// CSS는 tokens.css — 두 파일이 같은지 tokens.test.ts가 지킨다. 화면마다 더 필요한 값은 <화면>/<화면>.tokens.css에 .s6 안으로 더한다.

export const s6color = {
  // 바탕 · 칸
  /** 둥근 칸 (원문 :61851 .h37-c) */
  card: "#173B67",
  /** 동의 확인 칸 (.once) */
  cardOnce: "#1C426F",
  /** 작은 단추 · 약재 칸 (.h37-sm) */
  chip: "#1E4574",
  /** 전화 단추 바탕 rgba(234,242,246,.12) */
  callBg: "#EAF2F61F",
  /** 0~10 칸 바탕 .06 */
  cellBg: "#EAF2F60F",
  /** 고른 탭 아이콘 뒤 (그려진 값) */
  tabPill: "#EAF3F5",
  /** 아래에서 올라오는 판 · 창 */
  drawer: "#25456E",
  /** 판 그림자 .6 */
  shade: "#00000099",
  // 강조(청록) — 이름의 gold는 옛 얼굴 때 이름 그대로
  /** 큰 단추 (.h36-go) */
  gold: "#2F7D8B",
  /** 지금 컨디션 단추 글자 (.h31-btn) */
  goldInk: "#FFFFFF",
  /** 큰 단추 번짐 .35 */
  goldGlow: "#61A4B059",
  /** 늘린 약재 바탕 .22 */
  goldSoft: "#61A4B038",
  /** 늘린 약재 글자 */
  herbUp: "#E9D3A3",
  /** 밝은 강조 */
  raised: "#9FCFD8",
  /** 작은 표 바탕 .14 */
  goldTint: "#61A4B01A",
  // 글자
  /** 고른 칸 글자 */
  white: "#FFFFFF",
  /** 옅은 큰 글 · 이름 · 답 */
  dim: "#D9E2DE",
  /** ‹ */
  back: "#F2F6F8",
  /** 작은 설명 (.rp29-sr small) */
  note: "#97A7B9",
  link: "#81B6C0",
  noteOnce: "#ACB9C7",
  /** 안전 확인 제목 · 설명 · 질문 밑 작은 글, 점검 끝 작은 글 (그려진 값) */
  safetyTitle: "#9DA8B3",
  safetySub: "#9DA6AF",
  safetyNote: "#8C9DB1",
  doneNote: "#A1A8B0",
  /** 복용 주의 (.h37-warn) */
  caution: "#F0C9A0",
  /** 답변 완료 글자 */
  okInk: "#556B6F",
  /** 답변 완료 바탕 */
  okBg: "#E4F6EE",
  // 선
  /** 위 줄 아래 선 .1 */
  barLine: "#DCE8EE1A",
  /** .15 선 */
  boxLine: "#DCE8EE26",
  /** 줄 사이 .12 */
  line12: "#EAF2F61F",
  /** 줄 사이 · 둘째 단추 테두리 .16 */
  line16: "#EAF2F629",
  /** 질문에 싣는 불편 테두리 .2 */
  line20: "#EAF2F633",
  /** 지금 컨디션 칸 테두리 .22 */
  line22: "#EAF2F638",
  /** 0~10 칸 테두리 .35 */
  gold35: "#61A4B059",
  /** 판 · 창 청록 테두리 .42 */
  gold42: "#61A4B06B",
  /** 아니요 · 예 테두리 .45 */
  gold45: "#61A4B073",
  /** 체크 칸 테두리 .85 */
  gold85: "#61A4B0D9",
  boxRing: "#9FCFD899",
  /** 접는 칸 테두리 .35 (.h37-fold) */
  foldLine: "#9FCFD859",
  /** 둘 중 고르기 테두리 .22 (.f36-ch) */
  pairLine: "#DCE8EE38",
  /** 시각 − / + 테두리 .25 · 바탕 .06 (.f36-pm) */
  stepLine: "#DCE8EE40",
  stepBg: "#FFFFFF0F",
  /** 입력칸 예시 글 */
  placeholder: "#8293A6",
  /** 주의 상자 테두리 .75 */
  alertLine: "#E8A98EBF",
  // 불편 강도 (주황)
  /** 막대 켜짐 · 지금 컨디션 고름 */
  score: "#EE7447",
  /** 홈 큰 점수 (그려진 값) */
  scoreInk: "#F1906C",
  /** 점검 0~10 고름 · 점검 끝 막대 · 지도 선 */
  scoreStrong: "#DE4F2C",
  /** 점검 끝 점수 */
  scoreDone: "#CB9D8E",
  /** 질문에 싣는 불편 점수 */
  scoreChip: "#F08259",
  /** 막대 꺼짐 .14 */
  barOff: "#EAF2F624",
  /** 점검 끝 막대 꺼짐 .15 */
  barOffDone: "#EAF2F626",
  // 전반 답
  /** 편해졌어요 꼬리표 */
  betterInk: "#8FDCA6",
  /** .18 */
  betterBg: "#5DBB7A2E",
  /** 비슷해요 꼬리표 */
  sameInk: "#EBCB72",
  /** .18 */
  sameBg: "#E2B84A2E",
  /** 불편해졌어요 꼬리표 */
  worseInk: "#F0A08C",
  /** .2 */
  worseBg: "#D9694F33",
  /** 고르기 테두리 · 글자 */
  betterLine: "#8CA694",
  /** 고름 바탕 · 지도 점 */
  better: "#3F9A5B",
  sameLine: "#ACA285",
  same: "#C19A2B",
  worseLine: "#B89D97",
  /** 고름 바탕 · 지도 점 · '예' 고름 */
  worse: "#9E2A14",
  // 스위치 · 끝 표시
  /** 스위치 꺼짐 바탕 */
  switchOff: "#2B4A72",
  /** 점검 끝 동그라미 · '전과 같음' */
  doneCheckin: "#246979",
  /** 지금 컨디션 끝 동그라미 */
  doneCondition: "#61A4B0",
  // 종이 (내 경과)
  /** 종이 (.h37-paper) */
  paper: "#F5F1E8",
  /** 지도 위 선 */
  paperLine: "#E4DCCB",
  /** 더한 불편 위 선 */
  paperHair: "#DCE3E8",
  /** 답한 점검 칸 아래 선 */
  nodeLine: "#E3EBF1",
  /** 막대 꺼짐 */
  paperOff: "#E2DACB",
  /** 막대 켜짐 (원문 .lt) */
  paperOn: "#F08A4B",
  /** 남색 글자 · 상담 날 점 */
  ink: "#0A2642",
  /** 그림 아래 글 · 체크 */
  inkSub: "#4D6074",
  /** /10 */
  inkSlash: "#56616A",
  /** 앞 점수 */
  inkStruck: "#5C646B",
  /** 큰 점수 */
  paperScore: "#B23F23",
  /** 상담 전 꼬리표 */
  tagPre: "#EEF1F4",
  tagPreInk: "#4A5B6B",
  /** 더한 불편 꼬리표 */
  tagMore: "#E1EFEE",
  /** 더한 불편 글자 · 점검 점 */
  teal: "#1F6F6F",
  /** 지도 ① ② (그려진 값) */
  num: "#376770",
  /** 상담 전 점 */
  preDot: "#9AA7B3",
  /** 아직 점 */
  futureDot: "#B9B2A2",
} as const;

/** 모서리 (px) — 칸 20 · 작은 칸 16 · 큰 단추 알약 */
export const s6radius = { card: 20, cell: 16, cta: 28, pill: 24, small: 18, choice: 14, chip: 12, yesno: 10, rowcell: 8, tag: 4, bar: 2 } as const;

/** 글자 (px) — 원문에 그려진 크기만. 글자 크게는 배율이 아니라 원문처럼 칸마다 zoom (base.css) */
export const s6font = [14, 15, 16, 18, 20, 22, 24, 26, 30] as const;

/** 굵기 — 원문 600 · 800도 700 파일로 그려진다 */
export const s6weight = { semi: 600, bold: 700, heavy: 800 } as const;

/** 4의 배수가 아닌 원문 치수 (px). 4의 배수는 CSS에 바로 쓴다 */
export const s6px = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 18, 21, 22, 26, 30, 31, 34, 38, 46, 50, 54, 58, 59, 70, 74, 78, 110] as const;

/** 목각인형 색 (원문 :22445 언저리 · 그려진 SVG). SVG에 바로 쓴다. 강도 색은 rules/check/figure heatOf */
export const s6figure = {
  /** 받침대 옆 · 윗면 · 테두리 · 막대 · 막대 끝 */
  baseSide: "#06192C",
  baseTop: "#0A2642",
  baseRim: "#5B7A96",
  rod: "#9AA9B5",
  cap: "#C9D3DA",
  /** 몸 · 조각 */
  body: "#FBFCFD",
  shade: "#0A2642",
  sheen: "#FFFFFF",
  outline: "#7F93A3",
  inner: "#B7C4CE",
  /** 마디 선 · 관절 */
  joint: "#24384A",
  /** 경락 · 경혈 점 */
  meridian: "#2F7FA8",
  point: "#B4372A",
} as const;
