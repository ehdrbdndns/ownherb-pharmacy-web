// 점검 · 지금 컨디션 규칙 (티켓 #114). 순수 함수 — 화면과 가짜 구현이 함께 쓴다. 안전 신호 · 경보 판정은 ./safety.ts.
// 규칙 원천: consult-app/src/domain/course.ts (CheckAns · dueCheck)를 새 기준(v13.15R)으로 고침.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//   점검 문항 fuForm :6066-6075 · 모든 단계에 take · side · need(새 약 · 임신 · 수술) :14564-14570 · body · pri · gic :14809 · 묽은 변 :14817
//   다 드실 즈음(옛 14일째) 만족 별 :5912 · :6073 · 다 드신 뒤 take 빼기 · 앞말 '약을 다 드신 뒤 1주일 동안' :56229-56236
//   앞말 KPRE :5868 · 1순위 고민 눈금 '0 없었어요 · 1 가벼움 ~ 10 견디기 힘듦' :14814 · 임신 질문 15~55세 :56238-56241 (체크와 같은 조건 goals.ts pregAsk)
//   A01은 점검에서 뺌 :5861 · 생리통은 해당 없으면 넘어감(opt) :5860 · 지금 컨디션 = 18문항 + 맛 + 복용 편의 :47660-47675 · '전부 없었어요' :56298-56330
import type { CheckSex } from "../../api/check";
import type { CheckInAnswers, CheckInKind, CheckInRecord, CheckInStage, CourseAlert, ReportGate } from "../../api/checkin";
import type { Course, CourseBaseline, CourseCheck } from "../../api/types";
import { ageOf } from "../check/basic";
import { CORE, CORE_BY_ID, asksW01, foldScore, type CoreId } from "../check/core";
import { pregAsk } from "../check/goals";
import { CONTINUE_AFTER } from "./continueRules";
import { dayNumber } from "./schedule";


/** 무엇을 묻나를 정하는 사실들 */
export interface CheckInFacts {
  kind: CheckInKind;
  /** 점검 단계 (점검만) */
  stage?: CheckInStage;
  /** 체크 답의 성별 · 만 나이 (모르면 null — 생리통 · 임신 질문을 묻지 않는다) */
  sex: CheckSex | null;
  age: number | null;
  /** 1순위 고민 이름 (모르면 null → '가장 불편한 것') */
  priorityLabel: string | null;
  /** '며칠' 문항이 묻는 기간 (일, 1~7). 없으면 7. 첫 반응(3일째)은 복용을 시작한 뒤 3일뿐이라 '5~6일'을 보이지 않는다 */
  span?: number;
}

export type CheckInStep = "take" | "side" | "side-pick" | "core" | "priority" | "overall" | "star" | "loose" | "newMed" | "pregnant" | "surgery" | "taste" | "ease";

export interface CheckInScreen {
  /** 'take' · 'core:K05' … */
  id: string;
  step: CheckInStep;
  arg?: CoreId;
  /** 질문 (화면 제목) */
  title: string;
  /** 작은 머리글 (예: 핵심 문항 이름) */
  eyebrow?: string;
  /** 제목 아래 도움말 */
  lead?: string;
}

// ── 보기 ──
export const TAKE_OPTIONS = ["거의 안 빠뜨림", "2~3번 빠뜨림", "절반쯤 먹음", "거의 못 먹음"];
export const OVERALL_OPTIONS = ["많이 좋아짐", "조금 좋아짐", "비슷함", "조금 나빠짐", "많이 나빠짐"];
/** 며칠 (0 없었어요 · 1~4) — 생리통은 지난 생리 기간 중 며칠 */
export const DAYS_OPTIONS = ["없었어요", "1~2일", "3~4일", "5~6일", "매일"];
export const W01_DAYS_OPTIONS = ["없었어요", "1일", "2일", "3일", "4일 이상"];
export const TASTE_OPTIONS = ["아주 써요", "조금 써요", "괜찮아요", "먹기 좋아요", "맛있어요"];
export const EASE_OPTIONS = ["매우 불편", "불편", "보통", "편함", "매우 편함"];
/** 1순위 고민 이름을 모를 때 쓰는 이름 */
export const PRIORITY_FALLBACK = "가장 불편한 것";
/** 1순위 고민 눈금 끝 글 */
export const PRI_SCALE = { min: "0 없었어요", low: "1 가벼움", max: "10 견디기 힘듦" };

const PREFIX: Record<CheckInStage, string> = {
  "첫 반응": "복용을 시작한 뒤로, ",
  "중간 점검": "지난 점검 이후, ",
  "다 드실 즈음": "지난 점검 이후, ",
  "다 드신 뒤": "약을 다 드신 뒤 1주일 동안, ",
};
/** 주제 조사 은 · 는 — 마지막 글자 받침으로 고른다 (한글이 아니면 '은(는)') */
export const topicJosa = (word: string) => {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return "은(는)";
  return (c - 0xac00) % 28 ? "은" : "는";
};

/** '며칠' 보기의 아래 끝 (없었어요 0 · 1~2일 1 · 3~4일 3 · 5~6일 5 · 매일 —) */
const DAYS_LOW = [0, 1, 3, 5, 0];

/** '며칠' 보기 [값, 글] — 묻는 기간(span)에 있을 수 없는 칸은 뺀다 (값 0~4는 그대로라 점수 · 판정은 같다). '없었어요' · '매일'은 늘 있다 */
export function daysChoices(f: CheckInFacts): [number, string][] {
  const span = f.span ?? 7;
  return DAYS_OPTIONS.map((label, i): [number, string] => [i, label]).filter(([i]) => i === 0 || i === DAYS_OPTIONS.length - 1 || DAYS_LOW[i] < span);
}

/** '며칠' 질문 — 앞말(묻는 기간)과 같은 기간으로 (원문 LEGFU '지난 점검 이후(최근 7일 안)' :15391) */
export function daysQuestion(f: CheckInFacts): string {
  if (f.kind === "condition" || !f.stage) return "지난 7일 가운데 며칠 있었나요?";
  if (f.stage === "첫 반응") return "복용을 시작한 뒤로 며칠 있었나요?";
  if (f.stage === "다 드신 뒤") return "다 드신 뒤 1주일 가운데 며칠 있었나요?";
  return "지난 점검 이후(최근 7일 안) 며칠 있었나요?";
}

const prefixOf = (f: CheckInFacts) => (f.kind === "condition" || !f.stage ? "지난 7일 동안, " : PREFIX[f.stage]);

/** 이 사람에게 묻는 핵심 문항 (점검은 A01 뺌 · 생리통은 여성 만 12세 이상만 — core.ts W01_MIN_AGE, 원문 ikList :15368) */
export function coreItems(f: CheckInFacts) {
  return CORE.filter((c) => (c.id === "A01" ? f.kind === "condition" : true)).filter((c) => !c.fem || (f.sex != null && asksW01(f.sex, f.age)));
}


/** 화면 목록 (한 화면 한 문항). 답에 따라 '증상 고르기' 화면이 끼어든다 */
export function checkInScreens(f: CheckInFacts, a: CheckInAnswers): CheckInScreen[] {
  const pre = prefixOf(f);
  const priority = f.priorityLabel ?? PRIORITY_FALLBACK;
  const core: CheckInScreen[] = coreItems(f).map((c) => ({
    id: `core:${c.id}`,
    step: "core",
    arg: c.id,
    eyebrow: c.name,
    title: c.fem ? c.question : pre + c.question,
    lead: c.fem ? "해당하지 않으면 그대로 다음을 눌러 주세요" : undefined,
  }));
  if (f.kind === "condition")
    return [
      ...core,
      { id: "taste", step: "taste", title: "약 맛은 어떤가요?" },
      { id: "ease", step: "ease", title: "드시기 편한가요?", lead: "포장 · 시간 · 양을 떠올려 주세요" },
    ];
  const out: CheckInScreen[] = [];
  if (f.stage !== "다 드신 뒤") out.push({ id: "take", step: "take", title: "얼마나 챙겨 드셨나요?" });
  out.push({ id: "side", step: "side", title: "복용 후 새로 생긴 증상이 있나요?" });
  if (a.sideAny) out.push({ id: "side-pick", step: "side-pick", title: "어떤 증상인가요?", lead: "해당하는 것을 모두 눌러 주세요 (여러 개)" });
  out.push(...core);
  out.push({ id: "priority", step: "priority", title: `${pre}'${priority}'${topicJosa(priority)} 어느 정도였나요?`, lead: "처음 고른 고민 그대로예요" });
  out.push({ id: "overall", step: "overall", title: "복용을 시작하기 전과 비교하면 전반적으로 어떤가요?" });
  if (f.stage === "다 드실 즈음") out.push({ id: "star", step: "star", title: "전체적으로 만족하셨나요?" });
  out.push({ id: "loose", step: "loose", title: "하루 3번 이상 묽은 변을 본 날이 있었나요?" });
  out.push({ id: "newMed", step: "newMed", title: "복용을 시작한 뒤로 새로 시작한 약 · 건강기능식품 · 치료 · 시술이 있나요?", lead: "예이면 한약사가 이름을 여쭤봐요" });
  if (pregAsk(f.age, f.sex)) out.push({ id: "pregnant", step: "pregnant", title: "생리 예정일이 지났거나 임신 가능성이 생겼나요?", lead: "예이면 바로 복용을 멈춰 주세요. 한약사가 확인하고 오늘 안에 연락드려요" });
  out.push({ id: "surgery", step: "surgery", title: "수술 · 치과 발치 예정이 생겼나요?" });
  return out;
}

/** 이 화면에 답했나 (다음으로 넘어갈 수 있나) */
export function canNext(s: CheckInScreen, a: CheckInAnswers): boolean {
  switch (s.step) {
    case "core": {
      const c = CORE_BY_ID[s.arg!];
      const v = a.core[c.id];
      if (c.dirOptions) return v?.direction != null;
      if (c.fem) return true;
      return v?.days != null && (v.days === 0 || v.intensity != null);
    }
    case "side":
      return a.sideAny != null;
    case "side-pick":
      return a.side.length > 0;
    default:
      return a[s.step] != null;
  }
}

/** 덜 된 첫 화면 id (다 됐으면 null) */
export function firstMissing(f: CheckInFacts, a: CheckInAnswers): string | null {
  return checkInScreens(f, a).find((s) => !canNext(s, a))?.id ?? null;
}

/** 보낼 답 정리 — 묻지 않은 칸 · '없어요' 뒤 고른 증상 · '없었어요' 뒤 강도를 버린다 (판정이 보이지 않는 답에 흔들리지 않게) */
export function cleanAnswers(f: CheckInFacts, a: CheckInAnswers): CheckInAnswers {
  const asked = new Set(checkInScreens(f, a).map((s) => s.id));
  const out: CheckInAnswers = { side: asked.has("side-pick") ? [...a.side] : [], core: {} };
  for (const step of ["take", "sideAny", "priority", "overall", "star", "loose", "newMed", "pregnant", "surgery", "taste", "ease"] as const) {
    const screen = step === "sideAny" ? "side" : step;
    if (asked.has(screen) && a[step] != null) (out as unknown as Record<string, unknown>)[step] = a[step];
  }
  for (const c of coreItems(f)) {
    const v = a.core[c.id];
    if (!v) continue;
    if (c.dirOptions) {
      if (v.direction != null) out.core[c.id] = { direction: v.direction };
    } else if (v.days != null) out.core[c.id] = v.days === 0 || v.intensity == null ? { days: v.days } : { days: v.days, intensity: v.intensity };
  }
  return out;
}

/** 지금 컨디션 '전부 없었어요' — K · 생리통을 모두 '없었어요'로 (어느 쪽 문항 A01 · A02는 따로 묻는다) */
export function allNone(a: CheckInAnswers, f: CheckInFacts): CheckInAnswers {
  const core = { ...a.core };
  for (const c of coreItems(f)) if (!c.dirOptions) core[c.id] = { days: 0 };
  return { ...a, core };
}

/** 답 → 핵심 문항 점수 (덜 된 문항은 빠진다) */
export function scoreCore(a: CheckInAnswers): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of CORE) {
    const v = a.core[c.id];
    if (!v) continue;
    const s = c.dirOptions ? (v.direction ?? null) : foldScore(v.days, v.intensity);
    if (s != null) out[c.id] = s;
  }
  return out;
}

/**
 * 2단계 악화 비교 기준.
 * 점검 = 지난 점검(원문 :6059 prev) → 복용 전 기준 · 지금 컨디션 = 복용 전 기준(원문 :6479).
 * 우리 결정: 체크 답(복용 전 기준)이 없으면 가장 최근 기록(점검 · 컨디션)과 비교, 그것도 없으면 null.
 */
export function referenceFor(kind: CheckInKind, baseline: CourseBaseline | null, records: CheckInRecord[]): Record<string, number> | null {
  const last = (k?: CheckInRecord["kind"]) => [...records].reverse().find((r) => !k || r.kind === k)?.core ?? null;
  if (kind === "check-in") return last("check-in") ?? baseline?.core ?? last();
  return baseline?.core ?? last();
}

/**
 * 지금 열린 점검 (아직 답하지 않았을 때만). 2026-12-14 결정 R1:
 * 점검은 그날부터 다음 점검 날 전까지 열린다 · 다 드신 뒤 점검은 다 드신 뒤 14일까지(이어서 받기 기간 CONTINUE_AFTER와 같음).
 * 다음 점검 날이 되면 앞 점검은 닫힌다 (답하지 않은 채로 남는다).
 */
export function openCheckIn(course: Course, records: CheckInRecord[], today: string): CourseCheck | null {
  const day = dayNumber(course.startDate, today);
  const plan = [...course.checks].sort((a, b) => a.day - b.day);
  const i = plan.findLastIndex((c) => c.day <= day);
  if (i < 0) return null;
  const c = plan[i];
  const until = i + 1 < plan.length ? plan[i + 1].day - 1 : course.days + CONTINUE_AFTER;
  if (day > until) return null;
  return records.some((r) => r.kind === "check-in" && r.day === c.day) ? null : c;
}

/** 오늘 뒤 가장 가까운 점검 날 (없으면 null) — 시연 페이지 '다음 점검 날로' */
export function nextCheckInDate(course: Course, today: string): CourseCheck | null {
  const day = dayNumber(course.startDate, today);
  return [...course.checks].sort((a, b) => a.day - b.day).find((c) => c.day > day) ?? null;
}

/** 아직 연락하지 않은 경보 ('연락 필요') — 경보를 거르는 하나뿐인 곳 (홈 경보 · 리포트 보류 · 연락 완료가 함께 쓴다) */
export const openAlerts = (alerts: CourseAlert[]): CourseAlert[] => alerts.filter((x) => x.status === "연락 필요");

/** 다 드신 뒤 점검 기록인가 */
export const isAfterCheckIn = (r: CheckInRecord) => r.kind === "check-in" && r.stage === "다 드신 뒤";

/**
 * 경과 리포트 발송 상태 — 다 드신 뒤 점검에 답한 뒤, 연락 필요 경보가 하나도 없을 때만 보낸다 (GLOSSARY 경보 · 원문 :56192-56248).
 * 내 경과 막대(report.ts recordBars)도 이 규칙으로 다 드신 뒤 기록을 가린다.
 */
export function reportGate(records: CheckInRecord[], alerts: CourseAlert[]): ReportGate {
  if (!records.some(isAfterCheckIn)) return { state: "not-yet" };
  const open = openAlerts(alerts).map((x) => x.id);
  return open.length ? { state: "hold", alertIds: open } : { state: "ready" };
}

/**
 * '며칠' 문항이 묻는 기간 (일, 최대 7). 지금 컨디션 · 다 드신 뒤 = 7일.
 * 그 밖 점검 = 앞 점검 날 뒤부터 오늘까지(첫 점검은 수령일부터) — 3일째 첫 반응 3일 · 7일째 중간 점검 4일
 */
export function spanFor(course: Course, kind: CheckInKind, today: string, stage?: CheckInStage, day?: number): number {
  if (kind === "condition" || !stage || stage === "다 드신 뒤") return 7;
  const at = day ?? course.checks.find((c) => c.stage === stage)?.day ?? 0;
  const prev = course.checks.filter((c) => c.day < at).reduce((m, c) => Math.max(m, c.day), 0);
  return Math.min(7, Math.max(1, dayNumber(course.startDate, today) - prev));
}

/** 복약 문서 + 오늘 → 묻는 사실. day = 점검 날 (N일째, 점검만) */
export function factsFor(course: Course, kind: CheckInKind, today: string, stage?: CheckInStage, day?: number): CheckInFacts {
  const b = course.baseline;
  return {
    kind,
    stage,
    sex: b?.sex ?? null,
    age: b ? ageOf(b.birth, today) : null,
    priorityLabel: b?.priority?.label ?? null,
    span: spanFor(course, kind, today, stage, day),
  };
}
