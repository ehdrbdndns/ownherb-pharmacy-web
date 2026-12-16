// 안전 신호 · 경보 판정 규칙 (티켓 #114). 순수 함수 — 화면과 가짜 구현(실제 서버도)이 함께 쓴다.
// 규칙 원천: consult-app/src/domain/course.ts (SAFE_T · judge)를 새 기준(v13.15R)으로 고침. 원본은 고치지 않는다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//   안전 3단계 :12209-12212 (SAFE_T, 점검 질문 = 안전 카드 = 완료 화면 = 약국 알림이 같은 목록) · :14562-14564 (o 이름 · y 증상 목록)
//   경보 :6058-6061 (불편 신고 · 2단계 이상 악화 · 전반 나빠짐 · 별 2개 이하) · :14833-14834 ('심함' 이상 새로 생김 · 묽은 변)
//        :14591 (임신 가능성) · :56192-56206 (경보 조건 요약) · 지금 컨디션 :6478-6482 (복용 전 기준 대비 2단계 악화)
import type { AlertReason, CheckInAnswers, CheckInKind, SafetyLevel } from "../../api/checkin";
import { CORE, CORE_BY_ID, type CoreId } from "../check/core";

export interface SafetyTier {
  level: SafetyLevel;
  /** 짧은 이름 (GLOSSARY: 119 · 오늘 연락 · 알려 주세요) */
  short: string;
  /** 안내 제목 */
  title: string;
  /** 할 일 */
  act: string;
  /** 이 단계의 증상 (점검 '새로 생긴 증상' 보기) */
  symptoms: string[];
}

/** 원문 SAFE_T 마지막 모양 (:12209-12212 + :14562-14564). '카카오톡 한약사에게 묻기'는 우리 앱의 '한약사에게 질문'으로 */
export const SAFETY: Record<SafetyLevel, SafetyTier> = {
  "119": {
    level: "119",
    short: "119",
    title: "바로 119 · 응급실",
    act: "복용을 멈추고 바로 119에 전화하거나 응급실로 가세요.",
    symptoms: ["가슴 통증·숨참", "입술·혀·목 붓기", "검은 변"],
  },
  today: {
    level: "today",
    short: "오늘 연락",
    title: "오늘 바로 연락 · 복용 중단",
    act: "복용을 멈추고 한약사에게 연락해 주세요. 눈 · 피부가 노래지거나 진한 갈색 소변이면 오늘 내과에서 간 기능 검사를 받아 주세요.",
    symptoms: ["눈·피부 노래짐", "콜라색 소변", "두근거림이 계속됨", "심한 설사", "번지는 발진"],
  },
  tell: {
    level: "tell",
    short: "알려 주세요",
    title: "한약사에게 알려 주세요",
    act: "다음 점검 때나 '한약사에게 질문'으로 알려 주세요.",
    symptoms: ["잠깐 두근거림", "잠들기 어려움", "가벼운 속 불편", "설사 · 복통", "발진 · 가려움", "붓기 증가", "생리 변화", "심한 피로", "입맛 변화", "기타"],
  },
};

/** 급한 순서 */
export const SAFETY_ORDER: SafetyLevel[] = ["119", "today", "tell"];

/** 증상 하나의 단계. 목록에 없는 글은 '알려 주세요' (원문 tierOf와 같음) */
export function tierOf(symptom: string): SafetyLevel {
  if (SAFETY["119"].symptoms.includes(symptom)) return "119";
  if (SAFETY.today.symptoms.includes(symptom)) return "today";
  return "tell";
}

const worst = (levels: (SafetyLevel | null)[]): SafetyLevel | null => SAFETY_ORDER.find((l) => levels.includes(l)) ?? null;

/** 복용을 멈추라고 한 안전 신호 단계 (119 · 오늘 연락) */
export const STOP_LEVELS: SafetyLevel[] = ["119", "today"];

/**
 * 아직 연락하지 않은 경보들 가운데 복용을 멈추라고 한 가장 급한 안전 신호 (없으면 null).
 * 홈이 결과 화면과 같은 안내를 띄우고 '▶ 다음' 복용 표시를 멈추는 데 쓴다. 넘기는 쪽이 openAlerts로 거른다.
 */
export function stopLevel(open: { safety: SafetyLevel | null }[]): SafetyLevel | null {
  const level = worst(open.map((a) => a.safety));
  return level && STOP_LEVELS.includes(level) ? level : null;
}

/**
 * 답에서 나오는 안전 신호 — 고른 새 증상 가운데 가장 급한 단계.
 * 하루 3번 이상 묽은 변(:14834 '즉시 연락 · 복용 보류') · 임신 가능성(:14591 '즉시 복용 중단 · 한약사 연락')은 '오늘 연락'.
 */
export function safetyOf(a: Pick<CheckInAnswers, "side" | "loose" | "pregnant">): SafetyLevel | null {
  return worst([...a.side.map(tierOf), a.loose ? "today" : null, a.pregnant ? "today" : null]);
}

// ── 경보 ──

/** 문항 값 → 불편 정도 0~4 (원문 kSev :5873). A01 = '비슷'(2)에서 멀수록 · '위는 덥고 아래는 참'(5)은 2 / A02 = '보통'(1)만 0 */
export function severity(id: string, v: number): number {
  if (id === "A01") return v === 5 ? 2 : Math.abs(v - 2) * 2;
  if (id === "A02") return v === 1 ? 0 : 2;
  return v;
}

/** 2단계 이상 악화 — 이만큼 오르면 경보 (원문 :6059 `>= 2`) */
export const WORSE_STEP = 2;
/** '심함' — 불편 정도가 이 값 이상 (원문 :14833 `>= 3`) */
export const SEVERE = 3;
/** 전반 변화에서 '조금 나빠짐' 이상 (원문 GIC 3 · 4 = 옛 overall <= 1, :14695-14696 · :6060) */
export const OVERALL_WORSE = 3;
/** 만족 별 이 개수 이하 (원문 :6060 `star <= 2`) */
export const STAR_LOW = 2;

const K15: CoreId[] = CORE.filter((c) => c.sum).map((c) => c.id);

export interface AlertInput {
  kind: CheckInKind;
  answers: CheckInAnswers;
  /** 이번 답의 핵심 문항 점수 */
  core: Record<string, number>;
  /** 2단계 악화 비교 기준 (src/rules/course/checkin.ts referenceFor). 없으면 null */
  ref: Record<string, number> | null;
  /** '심함' 새로 생김 비교 기준 = 복용 전 기준 (없으면 ref). 둘 다 없으면 null */
  base: Record<string, number> | null;
}

const names = (ids: string[]) => ids.map((id) => CORE_BY_ID[id as CoreId]?.name ?? id).join(", ");

/**
 * 경보 까닭 목록 (빈 목록 = 경보 없음). 순서: 불편 신고 · 2단계 이상 악화 · '심함' 새로 생김 · 전반 나빠짐 · 별 2개 이하 · 묽은 변 · 임신 가능성.
 * 지금 컨디션은 2단계 악화만 본다 (원문 :6478-6482 — 새 증상 · 묽은 변을 묻지 않는다).
 * 우리 결정(원문에 없음): 비교 기준이 하나도 없으면(체크 답 · 이전 기록 없음) K 문항이 '심함' 이상인 것을 경보로 본다 —
 * 새로 생긴 것인지 알 수 없으니 연락하는 쪽으로 (점검 · 지금 컨디션 모두).
 */
export function alertReasons({ kind, answers: a, core, ref, base }: AlertInput): AlertReason[] {
  const out: AlertReason[] = [];
  const isCheck = kind === "check-in";
  if (isCheck && a.side.length) out.push({ kind: "side", text: `불편 신고: ${a.side.join(", ")}` });

  if (ref) {
    const worse = CORE.map((c) => c.id).filter((id) => core[id] != null && ref[id] != null && severity(id, core[id]) - severity(id, ref[id]) >= WORSE_STEP);
    if (worse.length) out.push({ kind: "worse", text: `2단계 이상 악화: ${worse.map((id) => `${CORE_BY_ID[id].name} ${ref[id]} → ${core[id]}`).join(", ")}` });
  }

  const from = base ?? ref;
  if (isCheck || !from) {
    const severe = K15.filter((id) => core[id] != null && core[id] >= SEVERE && (from ? (from[id] ?? 0) < SEVERE : true));
    if (severe.length) out.push({ kind: "severe", text: from ? `'심함' 이상 새로 생김: ${names(severe)}` : `'심함' 이상 (비교할 기준 없음): ${names(severe)}` });
  }

  if (isCheck && a.overall != null && a.overall >= OVERALL_WORSE) out.push({ kind: "overall", text: "전반적으로 나빠짐" });
  if (isCheck && a.star != null && a.star <= STAR_LOW) out.push({ kind: "star", text: `만족 별 ${a.star}개` });
  if (isCheck && a.loose) out.push({ kind: "loose", text: "하루 3번 이상 묽은 변" });
  if (isCheck && a.pregnant) out.push({ kind: "pregnancy", text: "임신 가능성" });
  return out;
}
