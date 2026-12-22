// 6단계 자료 모양 (설계서 #137 '데이터'). 화면 · 공용 부품 · 고정 자료가 같이 쓴다. 서버 묶음(CourseApi)에 잇는 일은 뒤 티켓이 한다.
// 처방 이름은 고객에게 가는 자료에 담지 않는다 — 화면은 늘 '맞춤 한약'.

/** 전반 답: 편해졌어요 · 비슷해요 · 불편해졌어요 */
export type Overall = "better" | "same" | "worse";
/** 안전 확인: 새로 생긴 이상 · 묽은 변 · 새 약 · 임신 가능성(대상만) */
export type SafetyKey = "new" | "dia" | "med" | "pg";

/** 답 하나 (점검 또는 지금 컨디션). scores는 리포트 불편 순서대로 0~10 */
export type CourseAnswer =
  | {
      kind: "check-in";
      day: number;
      scores: number[];
      overall: Overall;
      /** 물은 것은 모두 있어야 한다 */
      safety: Partial<Record<SafetyKey, boolean>>;
      /** 바로 앞 점검을 놓쳤을 때만 — 점수만 있고 전반 답은 없다 */
      missed?: { day: number; scores: number[] };
    }
  | { kind: "condition"; scores: number[] };

/** 리포트 불편 하나. 한약사가 정하고 고객 웹은 읽기만 한다 */
export interface ReportDiscomfort {
  name: string;
  /** 상담 전 점수. 상담에서 새로 정했으면 null */
  pre: number | null;
  /** 상담 날 점수 */
  consult: number;
  /** 몸 그림 자리 = 증상 번호('0.7.0'). 그림에 자리가 없으면 null (몸 전체를 옅게 칠한다) */
  bodyId: string | null;
}

/** 처방 — 이름은 없다 */
export interface Prescription {
  form: "탕" | "정" | "환" | "가루";
  /** 조제일 'YYYY-MM-DD' */
  date: string;
  /** raised = 늘린 약재 */
  herbs: { name: string; raised?: boolean }[];
}

/** 복약 문서에 더하는 것 */
export interface Stage6CourseInfo {
  /** 1~4개, 순서 있음 */
  discomforts: ReportDiscomfort[];
  prescription: Prescription;
  /** 담당 한약사 이름 */
  pharmacist: string;
  /** 첫 상담 날 'YYYY-MM-DD' */
  firstVisit: string;
  age: number | null;
}
