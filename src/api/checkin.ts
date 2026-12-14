// API 묶음 — 점검 · 지금 컨디션 · 안전 신호 · 경보의 데이터 모양 (티켓 #114). types.ts의 CourseApi가 이 파일의 타입을 쓴다.
// 규칙(무엇을 묻나 · 안전 신호 · 경보 판정)은 src/rules/course/checkin.ts · src/rules/course/safety.ts.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html — 점검 문항 :6066-6075 · :14564-14570 · :14810-14817, 지금 컨디션 :47540-47720,
//       안전 3단계 :12209-12212 · :14562-14564, 경보 :6058-6061 · :14827-14836 · :56192-56248.

/** 점검 단계 (GLOSSARY 점검) — 하나뿐인 목록. 복약 문서의 점검 일정 · 기록 · 경보가 모두 이것을 쓴다 */
export const CHECK_IN_STAGES = ["첫 반응", "중간 점검", "다 드실 즈음", "다 드신 뒤"] as const;
export type CheckInStage = (typeof CHECK_IN_STAGES)[number];

/** 기록 종류 — 점검(정해진 날) · 지금 컨디션(언제든) */
export type CheckInKind = "check-in" | "condition";

/** 안전 신호 3단계 (GLOSSARY): 119 · 오늘 연락 · 알려 주세요 */
export type SafetyLevel = "119" | "today" | "tell";

/** 핵심 문항 하나의 답. K01~K15 · W01 = 며칠(0 없었어요 ~ 4 매일) + 얼마나(1~10, 며칠이 0이면 없음) / A01 · A02 = 어느 쪽(dir) */
export interface CoreAnswer {
  days?: number;
  intensity?: number;
  direction?: number;
}

/** 점검 · 지금 컨디션 답 (화면이 모으는 그대로). 묻지 않은 칸은 비어 있다 */
export interface CheckInAnswers {
  /** 얼마나 챙겨 드셨나요? 0 거의 안 빠뜨림 · 1 2~3번 빠뜨림 · 2 절반쯤 · 3 거의 못 먹음 (다 드신 뒤에는 묻지 않음) */
  take?: number;
  /** 복용 후 새로 생긴 증상이 있나요? */
  sideAny?: boolean;
  /** 고른 새 증상 (안전 3단계 목록의 글 그대로) */
  side: string[];
  /** 핵심 문항 id → 답 */
  core: Record<string, CoreAnswer>;
  /** 1순위 고민 0~10 (0 없었어요 · 1 가벼움 ~ 10 견디기 힘듦) */
  priority?: number;
  /** 복용 전과 비교한 전반 변화 0 많이 좋아짐 · 1 조금 좋아짐 · 2 비슷함 · 3 조금 나빠짐 · 4 많이 나빠짐 */
  overall?: number;
  /** 만족 별 1~5 (다 드실 즈음만) */
  star?: number;
  /** 하루 3번 이상 묽은 변을 본 날이 있었나요? */
  loose?: boolean;
  /** 새로 시작한 약 · 건강기능식품 · 치료 · 시술 */
  newMed?: boolean;
  /** 생리 예정일이 지났거나 임신 가능성 (여성 15~55세만) */
  pregnant?: boolean;
  /** 수술 · 치과 발치 예정 */
  surgery?: boolean;
  /** (지금 컨디션) 약 맛 0 아주 써요 ~ 4 맛있어요 */
  taste?: number;
  /** (지금 컨디션) 복용 편의 0 매우 불편 ~ 4 매우 편함 */
  ease?: number;
}

/** 경보 까닭 하나 (약국이 연락해야 하는 이유). kind는 원문 경보 조건 이름 */
export interface AlertReason {
  kind: "side" | "worse" | "severe" | "overall" | "star" | "loose" | "pregnancy";
  /** 화면 · 약국 알림에 보일 글 ('2단계 이상 악화: 잠들기 1 → 3') */
  text: string;
}

/** 점검 · 지금 컨디션 기록 하나 (보낸 뒤 바뀌지 않는다) */
export interface CheckInRecord {
  id: string;
  kind: CheckInKind;
  /** N일째 (수령일 = 1일째). 점검이면 그 점검 날 */
  day: number;
  /** 점검 단계 (점검만) */
  stage?: CheckInStage;
  /** 보낸 때 ISO */
  at: string;
  answers: CheckInAnswers;
  /** 핵심 문항 점수 0~4 (A01 · A02는 어느 쪽 값) — 답에서 계산 */
  core: Record<string, number>;
  /** 불편 합계 K01~K15 (값이 없으면 null) */
  sum: number | null;
  /** 안전 신호 (없으면 null) */
  safety: SafetyLevel | null;
  /** 경보 까닭 (없으면 빈 목록) */
  reasons: AlertReason[];
}

/** 경보 하나 — 약국이 고객에게 연락해야 하는 상태. 연락 완료는 #115가 바꾼다 */
export interface CourseAlert {
  id: string;
  /** 경보를 만든 기록 */
  recordId: string;
  kind: CheckInRecord["kind"];
  day: number;
  stage?: CheckInRecord["stage"];
  safety: SafetyLevel | null;
  reasons: AlertReason[];
  /** 만든 때 ISO */
  at: string;
  status: "연락 필요" | "연락 완료";
  /** 연락 완료한 때 ISO (#115) */
  contactedAt?: string;
}

/** 경과 리포트 발송 상태 — 다 드신 뒤 점검 전 · 보류(연락 완료 전 경보가 있음) · 보낼 수 있음 (#115가 리포트를 만든다) */
export type ReportGate = { state: "not-yet" } | { state: "hold"; alertIds: string[] } | { state: "ready" };

/** 점검 · 지금 컨디션을 보낸 결과 */
export interface CheckInResult {
  record: CheckInRecord;
  /** 이 답으로 생긴 경보 (없으면 null) */
  alert: CourseAlert | null;
}
