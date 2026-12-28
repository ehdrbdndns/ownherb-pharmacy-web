// 6단계 자료 모양 (설계서 #137 '데이터'). 화면 · 공용 부품 · 고정 자료 · 서버의 '복약 정보 받기'(CourseApi.info)가 같이 쓴다.
// 처방 이름은 고객에게 가는 자료에 담지 않는다 — 화면은 늘 '맞춤 한약'.
import type { CheckSex } from "./check";
import type { Course, Question } from "./types";

/** 점검 단계 이름 — 복약 문서의 점검 일정이 담아 준다 */
export type CheckInStage = "첫 반응" | "중간 점검" | "다 드실 즈음" | "다 드신 뒤";

/** 전반 답: 편해졌어요 · 비슷해요 · 불편해졌어요 */
export type Overall = "better" | "same" | "worse";
/** 안전 확인: 새로 생긴 이상 · 묽은 변 · 새 약 · 임신 가능성(대상만) */
export type SafetyKey = "new" | "dia" | "med" | "pg";

/** 정해진 때에 챙겨 드셨나: 대체로 그랬어요 · 가끔 달랐어요 · 자주 달랐어요. 연락 필요를 정하는 데는 쓰지 않는다 */
export type OnTime = "mostly" | "sometimes-off" | "often-off";

/** 답 하나 (점검 또는 지금 컨디션). scores는 리포트 불편 순서대로 0~10 */
export type CourseAnswer =
  | {
      kind: "check-in";
      day: number;
      scores: number[];
      overall: Overall;
      /** 정한 때에 먹었나 — 점검마다 꼭 묻는다 (놓친 점검 채우기에서는 묻지 않는다) */
      onTime: OnTime;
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

/** 약을 먹는 때 */
export type DoseSlot = "아침" | "점심" | "저녁" | "자기 전";
/** 한약사가 고르는 복용 시점 10가지 */
export type DoseTiming = "식전 1시간" | "식전 30분" | "식사 직전" | "빈속 (기상 직후)" | "식후 바로" | "식후 30분" | "식후 1시간" | "식간 (식후 2시간)" | "자기 전 30분" | "시간 상관없음";

/** 복용법 — 상담에서 한약사가 정한다. 고객 웹은 읽기만 한다 */
export interface Dosing {
  /** 때마다 정한 시점, 하루 1~4번 */
  slots: { slot: DoseSlot; timing: DoseTiming }[];
  /** 한 번 양 ('1팩 (100ml)' · '1포') */
  amount: string;
  /** 먹는 법 ('가볍게 데워서') */
  how: string;
}

/** 식사 · 잠 시각 'HH:MM' — 알림 시각을 셈하는 바탕 */
export type AlarmMeal = "wake" | "breakfast" | "lunch" | "dinner" | "bed";
/** 복용 시간 알림을 대신 받는 보호자. 손님이 직접 등록하고 동의한다 (문자 인증 없음) */
export interface AlarmGuardian {
  name: string;
  /** 관계 ('딸') */
  relation: string;
  /** 숫자만 (01012345678). 화면에는 이름과 관계만 보인다 */
  phone: string;
  /** '보호자께 제 복용 시간을 알리는 데 동의해요'를 체크하고 등록한 때 (ISO) */
  agreedAt: string;
}
/** 복용 시간 알림 설정. 알림톡은 앱이 닫혀 있을 때 서버가 보낸다 */
export interface AlarmSettings {
  on: boolean;
  /** 받는 곳. 웹에서는 카카오톡만 고를 수 있다 — app은 설치하는 앱이 생기면 쓴다 */
  channel: "kakao" | "app";
  /** 받는 사람. guardian은 보호자를 등록했을 때만 */
  to: "self" | "guardian";
  meals: Record<AlarmMeal, string>;
  /** 손님이 직접 바꾼 시각 'HH:MM' — 바꾼 때만. 나머지는 식사 · 잠 시각과 복용 시점으로 셈한다 (src/rules/stage6/alarm.ts) */
  manual: Partial<Record<DoseSlot, string>>;
  guardian: AlarmGuardian | null;
}
/** 복용 기록 하나. no-answer = 그날 밤 12시까지 답이 없음. 아직 기다리는 때는 담지 않는다 */
export interface IntakeRecord {
  /** 며칠째 (수령일 = 1) */
  day: number;
  slot: DoseSlot;
  result: "taken" | "no-answer";
}

/** '설정 바꾸기'가 받는 것 — 바꾼 것만 */
export interface SettingsChanges {
  consents?: OptionalConsents;
  alarm?: Partial<AlarmSettings>;
}

/** 약을 받은 지점 */
export interface CourseStore {
  /** 찾아오는 곳 ('현대백화점 판교점 지하 1층') */
  name: string;
  /** 짧은 이름 ('판교점') — 전화 단추에 쓴다 */
  branch: string;
  /** 영업시간 '10:30~20:00' */
  hours: string;
  /** 전화번호, 숫자만 */
  tel: string;
}

/** 복약 문서에 더하는 것 */
export interface Stage6CourseInfo {
  /** 1~4개, 순서 있음 */
  discomforts: ReportDiscomfort[];
  prescription: Prescription;
  /** 복용법. 아직 정하지 않았으면 null — 상담 탭은 복약 안내서와 전화를 안내한다 */
  dosing: Dosing | null;
  /** 담당 한약사 이름 */
  pharmacist: string;
  /** 첫 상담 날 'YYYY-MM-DD' */
  firstVisit: string;
  age: number | null;
  /** 성별. 모르면 null — 나이와 함께 임신 가능성을 물을지 정한다 (여성 만 15~55세) */
  sex: CheckSex | null;
  store: CourseStore;
}

/** 새 네 탭이 쓰는 복약 문서 */
export type CourseDocument = Course & Stage6CourseInfo;

/** '복약 정보 받기'가 한 번에 주는 것 */
export interface CourseInfo {
  course: CourseDocument;
  /** 점검 · 지금 컨디션 기록, 보낸 순서 */
  answers: CourseAnswer[];
  /** 한약사에게 한 질문과 답, 새것부터 */
  questions: Question[];
  /** 복용 시간 알림 설정. 아직 바꾼 적이 없으면 null — 꺼진 채로 시작한다 */
  alarm: AlarmSettings | null;
  /** 지금 약의 복용 기록 (알림톡의 '먹었어요'와 답 없음) */
  intake: IntakeRecord[];
}

/** 동의 내역의 항목. guard = 보호자(법정대리인) 동의 */
export type ConsentKey = "pi" | "health" | "guard" | "kakao" | "noti" | "track" | "wear" | "mkt" | "hq";
/** 항목마다 동의했나. guard는 만 14세 미만 아이의 약일 때만 있다 */
export type Consents = Record<Exclude<ConsentKey, "guard">, boolean> & { guard?: boolean };
/** 저장하기 전에 바꾼 것만 */
export type ConsentChanges = Partial<Consents>;

/** 서버에 알리는 선택 동의 — 바꾼 것만. 필수(pi · health · guard)는 바꿀 수 없어 없다 */
export type OptionalConsents = Partial<Record<Exclude<ConsentKey, "pi" | "health" | "guard">, boolean>>;

/** 바뀐 기록 하나. at = 바꾼 때('14:32'). 때가 없는 기록은 원문처럼 글이 왼쪽 좁은 칸(64px)에 접힌다 */
export interface ConsentRecord {
  at?: string;
  text: string;
}

/** 이 휴대폰에 둔 동의 내역 (서버에 묻지 않는다) */
export interface CourseConsents {
  consents: Consents;
  /** 바뀐 기록, 새것부터 */
  history: ConsentRecord[];
  /** 동의 기록이 없고 아직 '확인했어요'도 누르지 않았나 — 내 정보 맨 위 동의 확인 칸 */
  ask: boolean;
  /** 점검 알림을 끄기로 고른 기록이 있나 — 고른 적이 없으면 false다 (consents.noti는 그때도 false라 구별하지 못한다). 앱 동의에서 고르지 않고 저장한 것도 끈 것이다 */
  alertsOff: boolean;
}
