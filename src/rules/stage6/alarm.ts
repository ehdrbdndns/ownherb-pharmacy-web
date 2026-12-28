// 복용 시간 알림의 시각 셈 · 글. 순수 함수.
// 근거: 원문 v13.69R F36 :62927-63090 (minOf · alarmOf · pageHTML · kakaoBody). 처음에 꺼져 있는 것 · 보호자 등록은 사용자 결정(2026-12-28)
import type { AlarmGuardian, AlarmMeal, AlarmSettings, CourseStore, DoseSlot, DoseTiming, Dosing, IntakeRecord } from "../../api/stage6";
import { phoneOk } from "../link";
import { dosingRows, type DosingRow } from "./dosing";

const DAY = 24 * 60;
const toMinutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);
/** 분 → 'HH:MM'. 자정을 넘으면 다음 날(앞 날) 시각으로 */
const toTime = (m: number) => {
  const x = ((m % DAY) + DAY) % DAY;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
/** 시각을 앞당기거나 늦춘다 */
export const shiftTime = (time: string, minutes: number) => toTime(toMinutes(time) + minutes);

/** 아직 바꾼 적이 없을 때. 사용자 결정(2026-12-28): 꺼진 채로 시작한다 (원문은 켜져 있다) */
export const DEFAULT_ALARM: AlarmSettings = {
  on: false,
  channel: "kakao",
  to: "self",
  meals: { wake: "07:00", breakfast: "08:00", lunch: "12:30", dinner: "19:00", bed: "23:00" },
  manual: {},
  guardian: null,
};

const MEAL_OF: Record<DoseSlot, AlarmMeal> = { 아침: "breakfast", 점심: "lunch", 저녁: "dinner", "자기 전": "bed" };
/** 식사 시각에서 몇 분 */
const OFFSET: Record<DoseTiming, number> = {
  "식전 1시간": -60,
  "식전 30분": -30,
  "식사 직전": -5,
  "식후 바로": 0,
  "식후 30분": 30,
  "식후 1시간": 60,
  "식간 (식후 2시간)": 120,
  "시간 상관없음": 0,
  "빈속 (기상 직후)": 0,
  "자기 전 30분": -30,
};
type Dose = Pick<DosingRow, "slot" | "timing">;
/** 이 때의 알림이 어느 시각을 따라가나 */
const mealOf = ({ slot, timing }: Dose): AlarmMeal => (timing === "자기 전 30분" ? "bed" : timing === "빈속 (기상 직후)" && slot !== "자기 전" ? "wake" : MEAL_OF[slot]);
/** 한약사가 정한 시점의 알림 시각 */
const timeFor = (dose: Dose, meals: AlarmSettings["meals"]) => shiftTime(meals[mealOf(dose)], dose.slot === "자기 전" ? OFFSET["자기 전 30분"] : OFFSET[dose.timing]);

export interface AlarmRow extends DosingRow {
  /** 알림이 오는 시각 */
  time: string;
  /** 정한 때의 시각 */
  fixed: string;
  /** 손님이 직접 바꿨나 */
  moved: boolean;
}
/** 때마다 알림 시각. 직접 바꾼 때는 식사 시각이 바뀌어도 그대로다 */
export const alarmRows = (dosing: Dosing, { meals, manual }: Pick<AlarmSettings, "meals" | "manual">): AlarmRow[] =>
  dosingRows(dosing).map((r) => {
    const fixed = timeFor(r, meals);
    const time = manual[r.slot] ?? fixed;
    return { ...r, time, fixed, moved: time !== fixed };
  });

/** 지금 약에 있는 때의 직접 바꾼 시각만 — 새 약에서 없어진 때는 버린다 */
export const keepManual = (dosing: Dosing | null, manual: AlarmSettings["manual"]): AlarmSettings["manual"] =>
  Object.fromEntries(Object.entries(manual).filter(([slot]) => dosing?.slots.some((s) => s.slot === slot)));

/** 한 때를 앞당기거나 늦춘 뒤의 '직접 바꾼 시각'. 정한 때로 돌아오면 직접 바꾼 것이 아니다 */
export function stepAlarm(dosing: Dosing, alarm: AlarmSettings, slot: DoseSlot, minutes: number): AlarmSettings["manual"] {
  const row = alarmRows(dosing, alarm).find((r) => r.slot === slot);
  const { [slot]: _, ...rest } = keepManual(dosing, alarm.manual);
  if (!row) return rest;
  const time = shiftTime(row.time, minutes);
  return time === row.fixed ? rest : { ...rest, [slot]: time };
}

export const MEAL_LABEL: Record<AlarmMeal, string> = { wake: "일어나는 때", breakfast: "아침 식사", lunch: "점심 식사", dinner: "저녁 식사", bed: "잠자리" };
const MEALS = Object.keys(MEAL_LABEL) as AlarmMeal[];
/** 이 약의 알림이 따라가는 식사 · 잠 시각만, 이른 것부터 */
export const mealsFor = (dosing: Dosing): AlarmMeal[] => MEALS.filter((m) => dosing.slots.some((s) => mealOf(s) === m));
/** '식사 08:00 · 19:00 기준'. 식사를 따르는 때가 없으면 원문은 '식사  기준'으로 비므로 '일어나는 때 07:00 기준'처럼 적는다 */
export function mealBasis(dosing: Dosing, meals: AlarmSettings["meals"]): string {
  const need = mealsFor(dosing);
  const eat = need.filter((m) => m !== "wake" && m !== "bed");
  return `${eat.length ? `식사 ${eat.map((m) => meals[m]).join(" · ")}` : need.map((m) => `${MEAL_LABEL[m]} ${meals[m]}`).join(" · ")} 기준`;
}

/** 내 정보 맨 위 줄: '카카오톡 · 아침 07:30 · 저녁 19:30' / '꺼짐' */
export const alarmSummary = (dosing: Dosing | null, alarm: AlarmSettings) =>
  dosing && alarm.on ? ["카카오톡", ...alarmRows(dosing, alarm).map((r) => `${r.label} ${r.time}`)].join(" · ") : "꺼짐";

/** 먹었어요 · 답 없음 횟수 */
export function intakeCount(intake: readonly IntakeRecord[]) {
  const taken = intake.filter((x) => x.result === "taken").length;
  return { total: intake.length, taken, missed: intake.length - taken };
}

/** '김○○ (딸)' */
export const guardianLabel = ({ name, relation }: Pick<AlarmGuardian, "name" | "relation">) => `${name} (${relation})`;

export interface GuardianDraft {
  name: string;
  relation: string;
  /** 숫자만 */
  phone: string;
  agree: boolean;
}
/** 보호자 등록에서 모자란 것. keepPhone = 바꿀 때 번호를 비워 두면 앞 번호 그대로 */
export function guardianErrors({ name, relation, phone, agree }: GuardianDraft, keepPhone = false): Partial<Record<keyof GuardianDraft, string>> {
  return {
    ...(name.trim() ? {} : { name: "이름을 넣어 주세요" }),
    ...(relation.trim() ? {} : { relation: "관계를 넣어 주세요 (예: 딸)" }),
    ...(phoneOk(phone) || (keepPhone && !phone) ? {} : { phone: phone ? "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)" : "휴대폰 번호를 넣어 주세요" }),
    ...(agree ? {} : { agree: `동의를 체크해야 ${keepPhone ? "바꿀" : "등록할"} 수 있어요` }),
  };
}

/** 카카오톡 보낸 이 — '오너브 현대백화점 판교점' (층은 뺀다) */
export const kakaoSender = ({ name, branch }: Pick<CourseStore, "name" | "branch">) => `오너브 ${name.includes(branch) ? name.slice(0, name.indexOf(branch) + branch.length) : name}`;
/** 알림톡 글 — 문단마다. 실제로 보내는 글은 서버의 템플릿이고, 이것은 미리 보기다 (원문 kakaoBody :62964) */
export function kakaoMessage({ name, guardian, row, sender }: { name: string; guardian: Pick<AlarmGuardian, "name"> | null; row: Pick<AlarmRow, "label" | "time">; sender: string }): string[] {
  return [
    guardian ? `${guardian.name}님, 보호자로 신청하신 가족분의 복용 시간 알림이에요.` : `${name}님, 신청하신 복용 시간 알림이에요.`,
    `· 지금: ${row.label} 복용 시간 (${row.time})`,
    guardian ? "드신 것을 확인하시면 아래 버튼을 눌러 주세요. 복용 기록으로 남아 한약사가 경과를 볼 때 참고해요." : "드신 뒤 아래 버튼을 눌러 주시면 복용 기록으로 남아 한약사가 경과를 볼 때 참고해요.",
    `※ 알림 시각은 오너브 앱 내 정보에서 바꾸거나 끌 수 있어요.\n※ 불편하면 복용을 멈추고 ${sender}으로 연락 주세요.`,
  ];
}
