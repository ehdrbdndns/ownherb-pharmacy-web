// API 묶음 — 상담 전 체크 · 앱 동의 영역의 데이터 모양 (티켓 #109). types.ts의 CheckApi · LinkApi가 이 파일의 타입을 쓴다.
// 다른 영역 티켓과 types.ts에서 부딪히지 않게 체크 쪽 모양은 여기에 모았다.
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html — 생년월일 먼저 N:28116 · N:28170, 며칠 1~4 N:1854 · N:32822,
//       몸 그림 건너뛰기 없음 N:1854, 1순위 고민 = 몸 그림 1~10 N:1853-1854, 앱 동의 필수 3 · 선택 5 N:18607-18609.

import type { GuardianConsent } from "./guardian";

/** 누가 상담받나 — 본인 · 휴대폰 없는 아이 · 다른 분. 체크 맨 앞 '누가 상담받으세요?'(#130)에서 골라 예약에 올린다(booking.changeTarget) */
export type CheckTarget = "self" | "kid" | "other";
/** '무엇부터 이야기할까요?' 두 갈래: 고민 분야로 시작 · 불편한 곳으로 시작 */
export type CheckStart = "goal" | "body";
/** 고민 분야 8개 (원문 GOALS, N:2713). 한 사람에게는 나이 · 성별에 맞는 6개 안팎만 카드로 보인다 */
export type GoalKey = "뷰티" | "다이어트" | "여성" | "수면" | "원기" | "소화" | "남성" | "아이";
/** 추가 안전 확인 질문 (먹고 토함 · 피임약 · 주의력결핍 약, N:55910) — 값 0 아니요 · 1 예 · 2 모름 */
export type ExtraId = "purge" | "oc" | "adhd" | "hrt";
/** 분야 추가 질문 (원문 QBANK :2763 · 고객 화면 분야 추가 확인, 사용자 결정 2026-12-18) — 질문 · 보기는 rules/check/goalQs.ts */
export type GoalQId =
  | "dtTerm" | "dtPrior" | "dtWater" | "dtBinge" | "dtThy" | "dtMens"
  | "fmCycle" | "fmPainkill" | "fmAmt" | "fmFibroid"
  | "kdParent" | "kdYear" | "kdPuberty" | "kdClinic" | "kdGh"
  | "enStart" | "enCaf" | "enSkip" | "enCheckup"
  | "mlNight" | "mlAlc" | "mlRecov" | "mlUro"
  | "btArea" | "btWater" | "btStool" | "btMens"
  | "digestWhen" | "dgStool" | "dgAlc" | "dgCold"
  | "slFall" | "slWake" | "slCaf" | "slNight" | "slPill" | "slStress" | "slSnore" | "slShift";
/** 생리 · 임신 · 수유 질문 (N:56000 부근 PGQ) — 값 0 아니요 · 1 예 · 2 모름. 만 15~18세는 maybe 하나만 */
export type PregId = "now" | "plan" | "lact" | "ivf" | "maybe";
/** 성별 (화면 표기는 나이와 상관없이 '여자 · 남자', N:1855) */
export type CheckSex = "여" | "남";

/**
 * 고른 증상 하나의 답. 원문 저장 이름과의 짝: since = sn(언제부터 0~4) · days = bf(지난 7일 중 며칠 1~4) · tod = td(하루 중 언제, 여러 개) · sev = s(강도 1~10)
 * · dir = 추위 · 더위 '어느 쪽' 0~5(증상 6.2.0만) · shape = 대변 모양 0~2(증상 4.2.0만)
 */
export interface SymptomAnswer {
  since?: number;
  days?: number;
  /** 하루 중 언제 (#132, 원문 td :22089 TOD) — 0 아침 · 1 오후 · 2 저녁 · 3 밤 · 4 식후 · 5 때 없음(혼자만). 여러 개 · 고른 순 · 비워도 된다 */
  tod?: number[];
  intensity?: number;
  direction?: number;
  shape?: number;
  /** 분야 체크에서 고른 증상 (몸 그림에는 부위를 켜지 않고 증상만 이어 둠, 원문 c6 표시 · 우리 이름 fromGoalCheck) — 자세히는 분야 체크 뒤에서 물음 */
  fromGoalCheck?: true;
}

/** 몸 그림 답. none = '불편한 곳 없어요'(따로 저장 — 건너뛴 것과 구별) · regions = 고른 부위 번호(고른 순) · picks = 고른 증상 id → 답(고른 순) */
export interface CheckBody {
  none: boolean;
  regions: number[];
  picks: Record<string, SymptomAnswer>;
  /** '바로 진료가 먼저인 증상'(위험 신호) 증상 id (고른 순). 지금은 고르는 상자를 원문대로 손님 화면에서 숨겨 새로 채워지지 않는다(2026-12-30) — 자세히 묻지 않고 1순위 고민 후보도 아니다 (#110, N:22182) */
  urgent?: string[];
  /** '그 밖에 · 직접 쓰기': 부위 번호(글자) → 목록에 없는 불편함 (#110, N:22183) */
  etc?: Record<string, string>;
  /** 답한 부위 번호 (#132, 원문 doneR) — 부위 화면과 그 증상 질문을 마치고 넘어간 부위. '다른 부위는 어떠세요?'에서 색칠 · 'n가지 답함' · 다시 누르면 고치러 연다 */
  done?: number[];
  /** 몸 그림 확인 칸 (#132, 원문 okInline :26909-26916) — ok1 '표시된 부위와 답이 맞아요' · ok2 '진단이 아닌 상담 참고임을 확인했어요'. 다음을 막지 않는다 */
  ok1?: boolean;
  ok2?: boolean;
  /** 몸 그림 확인 '이렇게 보낼게요'를 마쳤나 (#134, 원문 b.done :22222-22224). false = 확인에서 부위를 고치러 갔거나 '다른 부위 더 고르기'를 눌렀음 —
   *  확인으로 돌아오면 [다음] 대신 '확인했어요'(두 칸 다 눌러야). 없으면 마친 것. 앞으로 지나가면(다른 부위 '더 없어요 · 다음') 다시 마친 것 */
  confirmed?: boolean;
}

/** 고치러 들어간 화면에서 돌아갈 곳 (#134, 이어서 하기에 저장). review = 확인 화면의 [고치기]로 들어옴(goal = 그때 분야 — 바뀌면 새 분야 체크를 거쳐 확인으로) ·
 *  via = 몸 그림 '다른 부위는 어떠세요?'(more, 원문 b.ret 'more') · '이렇게 보낼게요'(map, 원문 b81Edit b.ret 'map' :22222)에서 부위로 들어옴 — 그 부위의 ‹ 이전 · 마친 뒤 그리로 */
export interface CheckReturn {
  review?: { goal: GoalKey | null };
  via?: "more" | "map";
}

/** 하루 시계: 한 시(0~23, 글자 키)에 잠 · 식사 · 커피·차 중 하나 + 바깥 줄 '불편이 심한 때'(여럿 가능). edited = 고객이 눌러 내 값으로 정함 (#110, N:1805) */
export interface CheckClock {
  h: Record<string, "slp" | "meal" | "caf">;
  bad: number[];
  edited: boolean;
  /** 식사 · 커피·차를 칠해 가려진 잠 칸 — 그 칸을 지우면 잠이 돌아온다 (버그 고침 2026-12-21: 지우면 잠도 사라졌다). 잠 시간은 h의 잠 칸만 센다 */
  under?: Record<string, "slp">;
}

/** 생활 한 칸의 저장 값 (고객이 직접 고른 것만). 하나 고르기 = 보기 번호 · 여러 개 = 보기 번호 목록.
 *  쓰는 중에는 sleepHr(수면 막대에서 고른 시간 4~10)이 더 있고, 보낸 답에는 구간 sleepH5만 있다 */
export type LifeAnswers = Record<string, number | number[]>;

/** 건강 · 질병과 안전 7문항. dx = 고른 질환(없음 포함) · thy = 갑상선 종류 0~3 · safety = 안전 문항 키 → 0 아니요 · 1 예 · 2 모름 */
export interface CheckHealth {
  dx: string[];
  thy: number | null;
  safety: Record<string, number>;
  /** 안전 문항에 '예'라고 한 뒤 창에서 고른 자세한 답. 고르지 않아도 되고, 하나도 없으면 통째로 없다 */
  detail?: CheckSafetyDetail;
}

/** '예' 창의 답 — 고른 보기의 글 그대로 (여러 개). 답이 '예'가 아니면 그 문항의 것은 없다 */
export interface CheckSafetyDetail {
  /** 지금 먹는 약 · 건강기능식품 */
  meds?: string[];
  /** 최근 3개월 비만치료제 · 식욕억제제 */
  diet?: string[];
  /** 그 약을 지금도 쓰는지: using 쓰고 있음 · stopped 그만둠 */
  dietUse?: "using" | "stopped";
  /** 그만뒀을 때 마지막으로 쓴 달 1~12 */
  dietLast?: number;
  /** 한약을 먹고 불편했던 점 */
  herbx?: string[];
  /** 약재 · 음식 알레르기 */
  allergy?: string[];
}

/** 핵심 18문항 점수(0~4)와 불편 합계(K01~K15만 더함, 0~60). 보낼 때 서버가 계산해 붙인다 (#110) */
export interface CheckCore {
  scores: Record<string, number>;
  sum: number | null;
}

/** 상담 전 체크 답 전체 (이어서 하기 저장 · 보내기에 그대로 쓴다). 다음 티켓(#110 · #111 · #112)이 칸을 더한다 */
export interface CheckAnswers {
  ver: 3;
  target: CheckTarget;
  /** 생년월일 8자리 YYYYMMDD (없으면 ""). 앱 동의 전에는 저장하지 않는다 */
  birth: string;
  sex: CheckSex | null;
  /** 키 cm · 몸무게 kg, 소수 한 자리까지 (적기 전 null — 기본정보 화면은 둘 다 적어야 다음, #133) */
  height: number | null;
  weight: number | null;
  start: CheckStart | null;
  body: CheckBody;
  /** 1순위 고민: 고른 증상 id와 그 강도 1~10 (몸 그림에서 매긴 값 그대로 — 복용 전 기준) */
  priority: { id: string; value: number } | null;
  /** 하루 시계 · 생활 · 건강 · 안전 (#110). 안 건드렸으면 없음 */
  clock?: CheckClock;
  life?: LifeAnswers;
  /** [고치기]로 펴 둔 생활 칸 키 (앞 답이 있어도 접지 않음) */
  lifeOpen?: string[];
  health?: CheckHealth;
  /** 보낼 때만 붙는다 (보낸 뒤 읽기용) */
  core?: CheckCore;
  /** 고민 분야로 시작했을 때 고른 분야 하나 (불편한 곳으로 시작하면 null) */
  goal: GoalKey | null;
  /** '추가 질문 모두 건너뛰기'(원문 '이 단계 건너뛰기')를 눌렀나 — 분야 추가 확인 · 고른 증상 자세히를 상담 때 한약사와 (원문 pro56Skip :20294 · skip56). 자세히 빈 칸이 막지 않는다 */
  skipChk?: true;
  /** 분야 체크 가운데 '체크만 하는 칸'(몸 그림 증상과 안 이어진 칸) 이름표. 이어진 칸은 body.picks에서 읽는다 */
  chk: string[];
  /** 추가 안전 확인 답. 피임약 · 토함은 예일 때 chk에도 켜진다 */
  extra: Partial<Record<ExtraId, 0 | 1 | 2>>;
  /** 분야 추가 질문 답 — 보기 번호 (보기는 goalQs.ts GOAL_QS). 안 골라도 된다. 글 칸 질문은 '모름'만 여기에 */
  goalQ?: Partial<Record<GoalQId, number>>;
  /** 분야 추가 질문의 글 칸 답 (아이 '최근 1년 키 변화' — 원문 qt54) */
  goalMemo?: Partial<Record<GoalQId, string>>;
  /** 아이 부모 키 cm (원문 ph72: 아빠 f · 엄마 m) — 한약사가 중간 부모 키를 계산한다 */
  parentH?: { f?: number; m?: number };
  /** 지난 생리 양: 0 없음 · 1 적음 · 2 보통 · 3 많음 (여자 만 15~55세) */
  mens: number | null;
  /** 생리 자세히 (생리 양이 '없음'이 아닐 때, 원문 g6 서랍 :36252 · MQ :25412). lmp = 마지막 생리 시작일 YYYY-MM-DD 또는 "unknown"(모름) ·
   * col = 생리혈 색 MENS_COLOR 번호 · clot = 덩어리 MENS_CLOT 번호. 생리 양을 '없음'으로 고르면 지운다 */
  mensDetail?: { lmp?: string; col?: number; clot?: number };
  preg: Partial<Record<PregId, 0 | 1 | 2>>;
  /** 이어서 하기: 마지막으로 연 화면 id (체크 순서 규칙 모듈의 Screen.id) */
  at?: string;
  /** 이어서 하기: 고치러 들어간 화면에서 돌아갈 곳 (#134). 보낼 때는 뺀다 */
  ret?: CheckReturn;
  /** 대상이 아이일 때 '아이가 만 14세 미만인가요?' 답 (#112 · 대상 화면 안 #130). 생년월일은 보호자 동의 뒤에 받는다 N:56973 */
  under14?: boolean;
}

/** 체크 상태. no-booking = 확정된 예약이 없음 · ready = 시작 전 · in-progress = 저장된 답 있음 · sent = 보냄 */
export type CheckStatus =
  | { state: "no-booking" }
  /** 체크할 확정 예약이 '다른 분' 예약뿐 — 예약자(그분)의 휴대폰에서 연결해 체크한다. 이 기기에서는 체크를 열지 않는다 (GLOSSARY 예약자) */
  | { state: "elsewhere"; bookingId: string; name: string }
  /** partial = '여기까지 보내기'로 덜 된 답을 보낸 때 · 어느 화면까지 (원문 partial56 · partStep56) — 이어서 끝까지 할 수 있다 */
  | { state: "ready" | "in-progress"; bookingId: string; target: CheckTarget; partial?: { sentAt: string; at: string } }
  | { state: "sent"; bookingId: string; sentAt: string; answers: CheckAnswers; guardian?: GuardianConsent };

/** 앱 동의 필수 3 · 선택 5 (원문 키 그대로) */
export type AppReqKey = "age" | "basic" | "sens";
export type AppOptKey = "noti" | "track" | "hq" | "mkt" | "wear";

/** 앱 동의 기록 (연결한 사람 하나에 하나). at = 처음 동의한 때, updatedAt = 마지막으로 바꾼 때 (ISO) */
export interface AppConsent {
  ver: string;
  req: Record<AppReqKey, boolean>;
  opt: Record<AppOptKey, boolean>;
  /** 본인이 만 14세 미만이라 '만 14세 이상입니다'(req.age) 대신 보호자 동의를 근거로 받았다 */
  ageByGuardian?: true;
  at: string;
  updatedAt: string;
}

export interface AppConsentInput {
  req: Record<AppReqKey, boolean>;
  opt: Record<AppOptKey, boolean>;
  /**
   * 본인 대상이 만 14세 미만: '만 14세 이상입니다'(req.age) 대신 체크에서 받은 보호자 동의를 근거로 한다.
   * 지금 체크(확정 예약)의 보호자 동의가 끝나 있어야 한다 — 아니면 ApiError("invalid-input")
   */
  ageByGuardian?: boolean;
}
