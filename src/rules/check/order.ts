// 체크 순서 규칙 모듈 (티켓 #109) — 화면과 무관한 순수 함수. 체크 화면 · 가짜 구현(보내기 검사)이 같이 쓴다.
// consult-app/src/domain/check.ts · checkBody.ts(CHECK_ORDER · StepGate · checkSteps · checkNextStep · checkResumeAt · syncPri)를 복사해 새 기준으로 고침.
// 근거(새 기준 N:): 순서 '누구 → 생년월일 → 동의 → 기본정보' N:28116 · 두 갈래 N:28670-28688 · N:59020 · 몸 그림 건너뛰기 없음 N:1854
//                  · 증상 자세히 답해야 다음 N:55908 · 1순위 고민 = 몸 그림 1~10 N:1853-1854 · 체크는 한 화면 한 질문(시안 선택 ①-A)
//
// ── 단계 더하기 (다음 티켓) ──────────────────────────────────────────────────────────────
// CHECK_STEPS 배열의 알맞은 자리에 { step, title, lead, when, show, check } 하나를 끼우면 된다.
//   when: { branch: "goal" | "body", minAge, maxAge(미만), sex: "여" | "남", target: ["self" | "kid" | "other"] } — 모두 맞을 때만 보임.
//         나이 · 성별 조건은 아직 모르면(생년월일 · 성별 전) 숨긴다.
//   show: (f) => boolean — 그 밖의 조건 (예: 하루 시계 답으로 생활 문항 숨기기)
//   check: (f) => 안내 글 | null — 답해야 다음일 때만. 없으면 늘 통과
//   expand: (f) => ScreenSpec[] — 한 단계가 여러 화면일 때 (예: 부위마다 · 증상마다)
// 자리: #112 대상 · 보호자 동의 = birth 앞뒤 / #111 고민 분야 갈래 = start 뒤 · body 앞 (when.branch "goal")
//       · 추가 안전 확인 · 생리 · 임신 · 수유 = #110 건강 뒤 / #110 하루 시계 · 생활 4화면 · 건강 · 안전 7문항 = pri 뒤 · review 앞
import type { CheckAnswers, CheckSex, CheckStart, CheckTarget } from "../../api/check";
import { ageOf, basicError, birthState } from "./basic";
import { CLOCK_STEPS, LIFE_SCREENS, dxCheck, safetyCheck } from "./life";
import { reqItems, reqLeftText } from "./consent";
import type { GuardianConsent, GuardianHow } from "../../api/guardian";
import { guardianFirst, needsGuardian } from "./guardian";
import { WHO_LEAD, WHO_TITLE } from "./target";
import { GOAL_BY_KEY, cellsOf, MENS_OPTIONS, extraList, extraVal, goalsFor, pregAsked } from "./goals";
import { A01O, A02O, BOWEL, COLD_HOT, DAYS, REGIONS, SYM_BY_ID, regionOf } from "./symptoms";

export interface CheckContext {
  answers: CheckAnswers;
  /** 앱 동의(필수 3)를 했나 */
  consented: boolean;
  /** 한국 날짜 'YYYY-MM-DD' (나이 계산) */
  today: string;
  /** 보호자 동의를 받았나 (#112 — 만 14세 미만만 본다) */
  guardianOk?: boolean;
  /** 보호자 동의 상태 · 방법 (서버 값). 동의 화면 막힘 글을 상황별로 고른다 (consentVerdict) */
  guardian?: Pick<GuardianConsent, "state" | "how">;
  /** 동의 화면에서 지금 고른 보호자 동의 방법 (서버 값보다 먼저) */
  how?: GuardianHow | null;
  /** 동의 화면에서 아직 켜지 않은 앱 필수 동의 수. 없으면 앱 동의를 했나(consented)로 센다 */
  appLeft?: number;
}

/** 단계 조건이 읽는 사실 — 답에서 나이 · 성별 · 대상 · 갈래를 미리 꺼내 둔다 */
export interface Facts extends CheckContext {
  age: number | null;
  sex: CheckSex | null;
  target: CheckTarget;
  branch: CheckStart | null;
}

/** 화면 하나. id = 'step' 또는 'step:arg' (이어서 하기 at에 저장) */
export interface Screen {
  id: string;
  step: string;
  arg?: string;
  title: string;
  lead?: string;
  /** 제목 위 작은 줄 (예: '고른 증상 2 / 3 · 머리 · 얼굴') */
  eyebrow?: string;
  /** 제목 아래 한 줄: 왼쪽 이름 · 오른쪽 몇 번째 (원문 .b81-h — 부위 · 증상 화면). goal · at은 분야로 고른 증상: 분야 이름 · 번호 칸 · 막대 (원문 .l1p-h) */
  sub?: { name: string; count: string; goal?: string; at?: [number, number] };
  /** 몸 그림 부위 화면 · 그 부위 증상의 자세히 화면이면 부위 번호 (찾는 글 · 많이 고른 더하기가 이것으로 옮김을 가른다, bodySession.ts) */
  region?: number;
  /** 진행 'n / N'에서 한 칸으로 세는 묶음 (#134 — 원문 ikPos :3664는 단계로 센다: 몸 그림은 부위 · 증상 화면이 몇 개든 한 칸). 없으면 화면 id */
  unit?: string;
}

/** 답해야 다음: 통과면 null, 아니면 화면에 보일 안내 */
export type Rule = (f: Facts) => string | null;
export type ScreenSpec = Screen & { check?: Rule };

export interface StepWhen {
  branch?: CheckStart;
  minAge?: number;
  /** 이 나이 미만 */
  maxAge?: number;
  sex?: CheckSex;
  target?: CheckTarget[];
}

export interface StepDef {
  step: string;
  title?: string | ((f: Facts) => string);
  lead?: string | ((f: Facts) => string);
  /** 제목 위 작은 줄 (Screen.eyebrow) */
  eyebrow?: string;
  when?: StepWhen;
  show?: (f: Facts) => boolean;
  check?: Rule;
  expand?: (f: Facts) => ScreenSpec[];
  /** 진행 칸 묶음 (Screen.unit) */
  unit?: string;
}

export function newAnswers(): CheckAnswers {
  return { ver: 3, target: "self", birth: "", sex: null, height: null, weight: null, start: null, body: { none: false, regions: [], picks: {} }, priority: null, goal: null, chk: [], extra: {}, mens: null, preg: {} };
}

export function factsOf(ctx: CheckContext): Facts {
  const a = ctx.answers;
  return { ...ctx, age: ageOf(a.birth, ctx.today), sex: a.sex, target: a.target, branch: a.start };
}

// ── 몸 그림 · 1순위 고민 도우미 ──
/** 고른 증상 id (고른 순). '불편한 곳 없어요'는 몸 그림 증상을 비우므로(분야 체크로 고른 증상은 남음) 따로 가르지 않는다 */
export const pickedIds = (a: CheckAnswers) => Object.keys(a.body.picks).filter((id) => SYM_BY_ID[id]);
/** 한 부위에서 고른 증상 */
export const picksIn = (a: CheckAnswers, ri: number) => pickedIds(a).filter((id) => regionOf(id) === ri);
/** 고른 증상을 강도 순으로 (같으면 고른 순) — 1순위 고민 후보 · 확인 화면 */
export const bySev = (a: CheckAnswers) =>
  pickedIds(a)
    .map((id, i) => ({ id, i, s: a.body.picks[id].intensity ?? -1 }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map((x) => x.id);

const inRange = (v: number | undefined, lo: number, hi: number) => v != null && Number.isInteger(v) && v >= lo && v <= hi;

/**
 * 1순위 고민을 몸 그림 답에 맞춘다 (몸 그림을 고칠 때마다 · 보내기 전에 부른다).
 * 후보 1개면 그것으로 저절로 · 고른 증상이 빠지면 풀림 · 값은 늘 그 증상의 강도 1~10 (원문 '고르는 순간 0' 오류 고침, N:1854)
 */
export function syncPri(a: CheckAnswers): CheckAnswers["priority"] {
  const c = pickedIds(a);
  const id = c.length === 1 ? c[0] : a.priority && c.includes(a.priority.id) ? a.priority.id : null;
  const value = id ? a.body.picks[id].intensity : undefined;
  return id && inRange(value, 1, 10) ? { id, value: value! } : null;
}

export const kidPrefix = (f: Facts) => (f.target === "kid" && (f.age == null || f.age < 19) ? "아이: " : "");

type SymPick = CheckAnswers["body"]["picks"][string];
/** 고른 증상 하나의 자세히 — 한 화면에 언제부터 · 며칠 · 얼마나 (원문 L1 pdeep :32807 '증상 하나씩 한 화면' · 사용자 결정 2026-12-21).
 *  분야 체크 증상(chkDetail)과 몸 그림 증상이 같은 꼴: 윗줄 '분야 또는 부위 · 증상 i / n' · 제목은 묻는 말 · 안내 한 줄.
 *  하루 중 언제(원문 b81 ask :22189)는 원문 pdeep에 없고 한 화면에 넣으려 묻지 않는다 (사용자 결정 2026-12-21 — 앞서 받은 답은 그대로 둔다).
 *  추위 · 더위 방향 · 대변 모양은 넷째 질문이라 같은 증상의 다음 화면(':more').
 *  답해야 다음: 며칠 · 얼마나 · 방향 · 대변 모양 (원문 must :55979, 언제부터는 막지 않음). 분야 체크 증상은 '추가 질문 모두 건너뛰기'를 눌렀으면 막지 않는다 */
function deepSpecs(f: Facts, id: string, eyebrow: string, region?: number, at?: [number, number]): ScreenSpec[] {
  const skip = (x: Facts) => region == null && !!x.answers.skipChk;
  const base = {
    step: "deep",
    arg: id,
    // 분야로 고른 증상은 원문 pdeep 꼴: 제목 '고른 증상 자세히' · 아래에 증상 · 분야 · 번호 (사용자 결정(2026-12-30))
    // 몸 그림에서 고른 증상은 원문대로 제목은 그대로 두고 아래에 '증상 이름 ─ 부위 · 증상 i / n' 한 줄 (사용자 결정(2026-12-30))
    ...(region == null
      ? { title: `${kidPrefix(f)}고른 증상 자세히`, sub: { name: goalSymName(f, id), count: eyebrow, goal: goalName(f), at } }
      : { title: `${kidPrefix(f)}${bodyTitle(f)}`, sub: { name: SYM_BY_ID[id].t, count: eyebrow }, region }),
  };
  const main: ScreenSpec = {
    ...base,
    id: `deep:${id}`,
    check: (x) => {
      if (skip(x)) return null;
      const v = x.answers.body.picks[id] ?? {};
      if (!inRange(v.days, DAYS[0][0], DAYS[DAYS.length - 1][0])) return "지난 7일 중 며칠 있었는지 골라 주세요";
      if (!inRange(v.intensity, 1, 10)) return "얼마나 불편한지 1~10에서 골라 주세요";
      return null;
    },
  };
  const more = id === COLD_HOT ? (v: SymPick) => (inRange(v.direction, 0, A01O.length - 1) ? null : "어느 쪽인지 골라 주세요") : id === BOWEL ? (v: SymPick) => (inRange(v.shape, 0, A02O.length - 1) ? null : "대변 모양을 골라 주세요") : null;
  if (!more) return [main];
  return [main, { ...base, id: `deep:${id}:more`, check: (x) => (skip(x) ? null : more(x.answers.body.picks[id] ?? {})) }];
}

/** 몸 그림에서 직접 고른 증상 (분야 체크로 고른 fromGoalCheck 증상은 분야 체크 바로 뒤에서 이미 물었다) */
const ownIn = (a: CheckAnswers, ri: number) => picksIn(a, ri).filter((id) => !a.body.picks[id].fromGoalCheck);

/** 몸 그림 뒤 화면들: 고른 부위마다 증상 고르기 → 고른 증상마다 언제부터 · 며칠 · 강도 (+ 추위 · 더위 방향 · 대변 모양) */
function bodyDetail(f: Facts): ScreenSpec[] {
  const a = f.answers;
  if (a.body.none) return [];
  const regions = a.body.regions;
  return regions.flatMap((ri, n) => {
    const r = REGIONS[ri];
    const head: ScreenSpec = {
      id: `region:${ri}`,
      step: "region",
      arg: String(ri),
      // 원문대로: 제목은 몸 그림 화면 그대로, 아래에 '부위 이름 ─ 부위 i / n' 한 줄 (사용자 결정(2026-12-30) — 2026-12-21의 '어떤 증상이 있나요?' · 안내 한 줄을 되돌림)
      title: `${kidPrefix(f)}${bodyTitle(f)}`,
      sub: { name: r.t, count: `부위 ${n + 1} / ${regions.length}` },
      region: ri,
      // 고를 증상이 없으면 그대로 다음 — 원문 '고를 것 없음 · 다음'은 그 부위를 마친 것으로 두고 다음 부위로 (b81SymNext :22184 · :22214, #135)
    };
    // 머리: 원문 b81 ask '머리 · 얼굴 · 증상 1 / 2' (:22186) — 부위 안에서 센다
    const own = ownIn(a, ri);
    return [head, ...own.flatMap((id, i) => deepSpecs(f, id, `${r.t} · 증상 ${i + 1} / ${own.length}`, ri))];
  });
}

// #130 대상 고르기 · #112 보호자 동의 화면 (제목 앞 '아이: '를 붙이지 않게 expand로 만든다 — 원문 :28310도 who는 뺌)
/**
 * '누가 상담받으세요?' (원문 :24067). 아이는 같은 화면에서 '만 14세 미만인가요?'를 골라야 다음 (원문 :56990 · :57002).
 * 생년월일을 이미 받았으면 묻지 않는다 (원문 b6ok :57002 — 생년월일이 이긴다)
 */
const WHO: ScreenSpec = {
  id: "who",
  step: "who",
  title: WHO_TITLE,
  lead: WHO_LEAD,
  check: (f) => (askU14(f) && f.answers.under14 == null ? "아이가 만 14세 미만인지 골라 주세요" : null),
};
/** 대상 화면에 '만 14세 미만인가요?'를 보이나 — 아이 대상이고 생년월일을 아직 다 받지 않았을 때 */
export const askU14 = (f: Pick<Facts, "target" | "answers" | "today">) => f.target === "kid" && birthState(f.answers.birth, f.today) !== "ok";
/** 보호자 동의를 아직 받지 않았나 (만 14세 미만만) */
export const guardianLeft = (f: Pick<Facts, "answers" | "today" | "guardianOk">) => needsGuardian(f.answers, f.today) && !f.guardianOk;

/**
 * 동의 화면 [다음] 막힘 — 화면 · canNext · 보내기 검사(submitError)가 모두 이것 하나를 쓴다 (원문 ikCan :28262, #135).
 * 남은 필수 동의 수를 센다 ([필수] 보호자 동의도 한 개로 센다 — 보호자는 곁에서 동의, 사용자 결정 2026-12-21 · 앱 필수는 appLeft, 없으면 앱 동의 여부로).
 */
export function consentVerdict(f: Facts): string | null {
  const need = needsGuardian(f.answers, f.today);
  const gLeft = need && !f.guardianOk;
  const appLeft = f.appLeft ?? (f.consented ? 0 : reqItems(minorSelf(f)).length);
  const left = appLeft + (gLeft ? 1 : 0);
  return left ? reqLeftText(left) : null;
}
/**
 * 동의 화면 (원문 in-check 'consent' :3034 부근 · 보호자 동의 합침 ikMain :28270-28274, #135).
 * 앱 동의(필수 · 선택)와 만 14세 미만이면 보호자 동의 방법 · [필수] 보호자(법정대리인) 동의를 한 화면에서 받는다.
 * 도움말은 보호자 동의가 있을 때만 (원문 화면: 본인은 제목만, 아이는 한 줄)
 */
const consentStep = (show: (f: Facts) => boolean): StepDef => ({
  step: "consent",
  title: "정보 이용에 동의해 주세요",
  lead: (f) => (needsGuardian(f.answers, f.today) ? "상담과 조제에 필요한 정보만 받아요. 건강 정보는 따로 동의를 받습니다." : ""),
  show,
  check: consentVerdict,
});

/** 분야 체크로 고른 증상마다 한 화면 (#111) — 꼴은 deepSpecs. 윗줄 '분야 · 증상 i / n' */
const goalName = (f: Facts) => (f.answers.goal ? GOAL_BY_KEY[f.answers.goal].t : "분야 체크");
/** 분야에서 고른 칸의 글 그대로 (원문 pdeep 제목). 갈래로 고른 증상은 증상 이름 */
const goalSymName = (f: Facts, id: string) => (f.answers.goal && cellsOf(f.answers.goal, f.sex).find((c) => !c.sub && c.ids.includes(id))?.label) || SYM_BY_ID[id].t;
function chkDetail(f: Facts): ScreenSpec[] {
  const ids = pickedIds(f.answers).filter((id) => f.answers.body.picks[id].fromGoalCheck);
  return ids.flatMap((id, i) => deepSpecs(f, id, `${i + 1} / ${ids.length}`, undefined, [i + 1, ids.length]));
}

const PREG_MISS: Record<string, string> = {
  now: "임신 중인지 골라 주세요",
  plan: "임신 준비 중인지 골라 주세요",
  lact: "수유 중인지 골라 주세요",
  ivf: "난임 시술 중인지 골라 주세요",
  maybe: "임신 가능성을 골라 주세요",
};

/** 추가 안전 확인: 질문마다 한 화면 */
function extraSafety(f: Facts): ScreenSpec[] {
  return extraList(f.answers).map((x) => ({
    id: `extra:${x.id}`,
    step: "extra",
    arg: x.id,
    title: kidPrefix(f) + x.q,
    eyebrow: "추가 안전 확인",
    check: (g: Facts) => (extraVal(g.answers, x) != null ? null : x.miss ?? (x.options.length > 2 ? "답을 골라 주세요 · 모르면 ‘모름’" : "아니요 · 예 중에서 골라 주세요")),
  }));
}

/** 생리 자세히 남은 문항 — 시작일 · 색 · 덩어리 (원문 nLeft :36221) */
export function mensLeft(a: CheckAnswers, today: string): number {
  const d = a.mensDetail ?? {};
  return (lmpOk(d.lmp, today) ? 0 : 1) + (d.col == null ? 1 : 0) + (d.clot == null ? 1 : 0);
}
/** 시작일: '모름' 또는 오늘까지의 날짜 (원문 input max = 오늘) */
const lmpOk = (lmp: string | undefined, today: string) => lmp === "unknown" || (!!lmp && /^\d{4}-\d{2}-\d{2}$/.test(lmp) && lmp <= today);
/** 생리 색 · 덩어리 막힘 — 원문 `생리 ${l}문항이 남았어요` (:36246, 색 · 덩어리 가운데 빈 것 수) */
const mensQLeft = (a: CheckAnswers) => (a.mensDetail?.col == null ? 1 : 0) + (a.mensDetail?.clot == null ? 1 : 0);

/** 생리 자세히 화면 셋 — 원문은 서랍 한 장(:36252)이지만 한 화면 한 질문 */
function mensDetail(f: Facts): ScreenSpec[] {
  if (f.answers.mens == null || f.answers.mens < 1) return [];
  const eyebrow = "생리 자세히";
  return [
    {
      id: "mens:lmp",
      step: "mens-detail",
      arg: "lmp",
      title: kidPrefix(f) + "마지막 생리 시작일",
      lead: "모르면 ‘모름’을 눌러 주세요.",
      eyebrow,
      check: (g) => (lmpOk(g.answers.mensDetail?.lmp, g.today) ? null : "마지막 생리 시작일을 고르거나 ‘모름’을 눌러 주세요"),
    },
    ...(["col", "clot"] as const).map((k) => ({
      id: `mens:${k}`,
      step: "mens-detail",
      arg: k,
      title: kidPrefix(f) + (k === "col" ? "생리혈 색" : "덩어리"),
      eyebrow,
      check: (g: Facts) => (g.answers.mensDetail?.[k] != null ? null : `생리 ${mensQLeft(g.answers)}문항이 남았어요`),
    })),
  ];
}

/** 생리 · 임신 · 수유 (여자 만 15~55세): 지난 생리 양 → 생리 자세히 → 임신 질문마다 한 화면. 만 15~18세는 '가능성' 하나 */
function periodPreg(f: Facts): ScreenSpec[] {
  return [
    {
      id: "mens",
      step: "mens",
      title: kidPrefix(f) + "생리 양 · 지난 생리 기준", // 원문 dxf 묶음 이름 (:36219)
      eyebrow: "생리 · 임신 · 수유",
      check: (g) => (g.answers.mens != null && g.answers.mens >= 0 && g.answers.mens < MENS_OPTIONS.length ? null : "지난 생리 양을 골라 주세요"),
    },
    ...mensDetail(f),
    ...pregAsked(f.age, f.sex, f.answers.preg).map((p) => ({
      id: `preg:${p.id}`,
      step: "preg",
      arg: p.id,
      title: kidPrefix(f) + p.q,
      lead: "모르면 ‘모름’을 골라 주세요.",
      eyebrow: "생리 · 임신 · 수유",
      check: (g: Facts) => (g.answers.preg[p.id] != null ? null : PREG_MISS[p.id]),
    })),
  ];
}

/** 본인 대상인데 만 14세 미만 — 앱 동의의 '만 14세 이상' 대신 보호자 동의를 근거로 한다 */
export const minorSelf = (f: Pick<Facts, "answers" | "today" | "target">) => f.target === "self" && needsGuardian(f.answers, f.today);

/** 몸 그림 화면 제목 (부위 고르기 · 다른 부위 같음) */
const bodyTitle = (f: Facts) => (f.branch === "goal" ? "그 밖에 불편한 곳" : "어디가 불편하세요?");

/** 체크 단계 정의 — 위에서 아래 순서. 다음 티켓은 맨 위 주석의 '자리'에 단계를 끼운다 */
export const CHECK_STEPS: StepDef[] = [
  // #130 대상(누가 상담받으세요?) — 늘 맨 앞. 고른 대상은 예약에 올린다(booking.changeTarget → 체크 상태의 대상 → answers.target)
  // 아이 길은 대상 화면 안 '만 14세 미만인가요?' → 보호자 동의 → 아이 생년월일 (원문 :56970-57026) — 그 앞에 생년월일을 받지 않는다
  { step: "who", expand: () => [WHO] },
  consentStep((f) => guardianFirst(f.answers, f.target) && (!f.consented || needsGuardian(f.answers, f.today))),
  {
    step: "birth",
    title: "생년월일",
    lead: "만 나이를 확인해서 보호자 동의가 필요한지 정해요.", // 원문 birth184 h (:28170) — 한 줄
    check: (f) => {
      const st = birthState(f.answers.birth, f.today);
      return st === "ok" ? null : st === "bad" ? "생년월일을 다시 확인해 주세요" : "생년월일 8자리를 넣어 주세요";
    },
  },
  // #112 만 14세 미만이면 경로와 상관없이 (N:1855) 동의 화면에서 보호자 동의 — 아이 길은 앞에서 받았으면 여기는 없음 (#135 동의 화면 안으로 :28274)
  consentStep((f) => !guardianFirst(f.answers, f.target) && (!f.consented || needsGuardian(f.answers, f.today))),
  // #133 기본정보 한 화면 (원문 IK basic :3034 · G-ik3 :35214-35421): 작성 · 생년월일 · 나이 줄 → 성별 → 키 · 몸무게 → 키·몸무게 지수 막대
  // 아이 대상은 제목이 poss('아이의 ', :2922)로 바뀐다. '아이 기준' 칩(원문 'RELN 기준' :3111)은 화면 틀(QuestionFrame chip)이 모든 화면에 단다
  {
    step: "basic",
    expand: (f) => [
      {
        id: "basic",
        step: "basic",
        title: f.target === "kid" ? `${kidPrefix(f)}아이의 기본정보` : "기본정보",
        lead: "용량과 주의 사항을 정하는 데 쓰여요.",
        check: (f) => basicError(f.answers, f.age),
      },
    ],
  },
  {
    step: "start",
    title: "무엇부터 이야기할까요?",
    // 원문 문 화면은 고른 뒤 도움말 '고민 분야로 시작하거나, …이어 여쭤요'가 있으나 뺐다 — 탭 설명과 겹침 (사용자 결정 2026-12-18) · 막힘 안내 '어떻게 시작할지 먼저 골라 주세요'
    lead: "",
    check: (f) => (f.branch ? null : "어떻게 시작할지 먼저 골라 주세요"),
  },
  // ← #111: 고민 분야로 시작 — 분야 카드 · 분야 체크 · 고른 증상 자세히 (when: { branch: "goal" })
  {
    step: "goal",
    title: "무엇부터 이야기할까요?", // 원문 ik-goal은 문 · 분야 카드가 한 화면 — 같은 제목, 도움말 없음
    when: { branch: "goal" },
    check: (f) => (f.answers.goal && goalsFor(f.age, f.sex).includes(f.answers.goal) ? null : "분야를 하나 골라 주세요"),
  },
  {
    step: "goal-check",
    // 제목 '분야 추가 확인' · 본문 맨 위에 '분야 질문 n / N' 막대와 '[분야]' (원문 ik-chk · 사용자 결정(2026-12-30) — 2026-12-21에 분야 이름을 제목으로 올렸던 것을 되돌림)
    title: "분야 추가 확인",
    // 원문 안내 '고른 관심 분야에서만 조금 더 여쭤봐요. 앞에서 답한 것은 다시 묻지 않아요.'는 뺀다 — 스크롤 없이 한 화면에 담기 위해 (사용자 결정 2026-12-21)
    lead: "",
    when: { branch: "goal" },
    unit: "goal-check",
    show: (f) => !!f.answers.goal && goalsFor(f.age, f.sex).includes(f.answers.goal),
  },
  { step: "chk-detail", unit: "goal-check", when: { branch: "goal" }, expand: chkDetail },
  {
    step: "body",
    unit: "body",
    title: (f) => bodyTitle(f),
    // 불편한 곳으로 시작: 원문 최종 화면은 제목만 (#132 — 안내 줄 :22174 span은 :35585에서 숨김)
    // 분야 문: 원문 ik-k10-map '그 밖에 불편한 곳' 아래 '어디가 불편하세요?'
    lead: (f) => (f.branch === "goal" ? "어디가 불편하세요?" : ""),
    check: (f) => (f.answers.body.none || f.answers.body.regions.length ? null : "불편한 부위를 고르거나 '불편한 곳 없어요'를 눌러 주세요"),
  },
  { step: "body-detail", unit: "body", expand: bodyDetail },
  // #132 '다른 부위는 어떠세요?' (원문 b81 ph 'more' :22174) — 고른 부위를 모두 마친 뒤. 제목은 몸 그림과 같고 화면 안에 '다른 부위는 어떠세요?'
  // 새로 고른 부위는 그 부위 화면으로 (CheckPage), 답한 부위를 누르면 고치러 연다. 확인 칸 2개는 원문 okInline(:26909)처럼 여기에도 있다
  {
    step: "more",
    unit: "body",
    title: (f) => bodyTitle(f),
    show: (f) => !f.answers.body.none && f.answers.body.regions.length > 0,
  },
  // #134 몸 그림 확인 '이렇게 보낼게요' (원문 b81 'map' :22194-22200 · 꾸밈 decoOk :35774). v12.58에서 확인을 앞 화면에 합쳐(:26908)
  // 앞으로 갈 때는 건너뛰고(CheckPage — :27385 [다음]이 바로 다음 단계), 다음 화면에서 [이전]으로 오면 보인다. 같은 몸 그림 단계라 진행 칸은 그대로
  {
    step: "map",
    unit: "body",
    title: (f) => bodyTitle(f),
    show: (f) => !f.answers.body.none && f.answers.body.regions.length > 0,
  },
  // 몸 그림에서 고른 증상이 둘 이상일 때만 보인다. 진행 칸은 숨어 있어도 제 칸으로 센다 (progressOf — 원문 posN :54513-54514)
  {
    step: "pri",
    title: "가장 불편한 것 하나",
    lead: "방금 고른 증상 중 가장 불편한 것 하나를 골라 주세요.", // 원문 화면 ik-pri
    show: (f) => pickedIds(f.answers).length >= 2,
    check: (f) => {
      const p = f.answers.priority;
      return p && pickedIds(f.answers).includes(p.id) && inRange(p.value, 1, 10) ? null : "가장 불편한 것 하나를 골라 주세요";
    },
  },
  // ← #110: 하루 시계 → 생활 4화면 → 건강 · 질병 → 안전 7문항
  {
    // 하루 시계: 질문 4개 (잠 · 식사 · 커피 · 차 · 불편한 때), 진행 칸은 하나 (사용자 결정 2026-12-21)
    step: "clock",
    unit: "clock",
    expand: (f) =>
      CLOCK_STEPS.map((s, i) => ({
        id: s.id,
        step: "clock",
        arg: s.k,
        title: kidPrefix(f) + s.title,
        eyebrow: `하루 일과 · ${i + 1} / ${CLOCK_STEPS.length}`, // '하루 시계'는 우리 쪽 이름이라 손님 말로 (사용자 결정 2026-12-21)
        lead: s.lead,
      })),
  },
  {
    step: "life",
    expand: (f) =>
      LIFE_SCREENS.map((s) => ({
        id: `life:${s.key}`,
        step: "life",
        arg: s.key,
        title: kidPrefix(f) + s.title,
        lead: s.lead || undefined,
        // check 없음 = 막지 않는다: 빈 칸이 있어도 넘어가고 상담 때 한약사가 여쭤본다 (N:35859 SOFT · N:35980)
      })),
  },
  {
    step: "dx",
    title: "진단받은 질환 · 해당하는 것 모두", // 원문 dxHTML 묶음 이름 (:36210)
    eyebrow: "건강 · 질병", // 원문 화면 ik-dx 제목 (질환 · 안전이 한 화면 — 우리는 한 화면 한 질문)
    check: dxCheck,
  },
  {
    step: "safety",
    title: "복용 · 안전 확인", // 원문 화면 ik-dx 안 묶음 이름
    eyebrow: "건강 · 질병",
    check: safetyCheck,
  },
  // ← #111: 추가 안전 확인(분야로 시작했을 때만) · 생리 · 임신 · 수유(여자 만 15~55세)
  { step: "extra-safety", unit: "extra-safety", when: { branch: "goal" }, expand: extraSafety },
  { step: "period-preg", unit: "period-preg", when: { sex: "여", minAge: 15, maxAge: 56 }, expand: periodPreg },
  // #135 원문 점검판 (G-ik7 :36453-36495) · 도움말 :36413 · 진단받은 질환 · 복용 · 안전이 비면 막음 :36411
  {
    step: "review",
    title: "마지막으로 확인해 주세요",
    lead: "고칠 칸을 누르면 그 화면으로 가요.",
    check: (f) => (dxCheck(f) || safetyCheck(f) ? REVIEW_MUST_MISS : null),
  },
];

/** 확인 화면 [다음] 막힘 (원문 G-ik7 ikCan :36411 — 진단받은 질환 · 복용 · 안전이 비면) */
export const REVIEW_MUST_MISS = "진단받은 질환 · 복용 · 안전을 먼저 채워 주세요";

function visible(d: StepDef, f: Facts): boolean {
  const w = d.when;
  if (w) {
    if (w.branch && f.branch !== w.branch) return false;
    if ((w.minAge != null || w.maxAge != null) && f.age == null) return false;
    if (w.minAge != null && f.age! < w.minAge) return false;
    if (w.maxAge != null && f.age! >= w.maxAge) return false;
    if (w.sex && f.sex !== w.sex) return false;
    if (w.target && !w.target.includes(f.target)) return false;
  }
  return !d.show || d.show(f);
}

const text = (t: StepDef["title"], f: Facts) => (typeof t === "function" ? t(f) : t ?? "");

function build(ctx: CheckContext, steps: StepDef[]): ScreenSpec[] {
  const f = factsOf(ctx);
  return steps
    .filter((d) => visible(d, f))
    .flatMap((d) =>
      (d.expand
        ? d.expand(f)
        : [{ id: d.step, step: d.step, title: kidPrefix(f) + text(d.title, f), lead: text(d.lead, f) || undefined, ...(d.eyebrow ? { eyebrow: d.eyebrow } : {}), check: d.check }]
      ).map((s) => (d.unit ? { ...s, unit: d.unit } : s)),
    );
}

/** 지금 답으로 보이는 화면 목록 (순서대로). steps는 시험 · 미리보기용 */
export function checkScreens(ctx: CheckContext, steps: StepDef[] = CHECK_STEPS): Screen[] {
  return build(ctx, steps).map(({ check: _c, ...s }) => s);
}

const failOf = (s: ScreenSpec, f: Facts) => (s.check ? s.check(f) : null);

/** 이 화면에서 [다음]을 눌러도 되나 */
export function canNext(ctx: CheckContext, id: string, steps: StepDef[] = CHECK_STEPS): { ok: true } | { ok: false; reason: string } {
  const s = build(ctx, steps).find((x) => x.id === id);
  if (!s) return { ok: false, reason: "지금 답으로는 없는 질문이에요" };
  const reason = failOf(s, factsOf(ctx));
  return reason ? { ok: false, reason } : { ok: true };
}

/**
 * 진행 'n / N' (#134). 원문 posN(:54509-54529)처럼 센다 — N이 답에 따라 뛰지 않게:
 * - 같은 묶음(unit)의 화면은 한 칸: 몸 그림(부위 고르기 · 부위 · 증상 자세히 · 다른 부위 · 확인), 분야 체크와 그 자세히(:54512 · :54523), 추가 안전 확인, 생리 · 임신 · 수유
 * - 문을 고르기 전에는 분야 문으로, 분야는 없으면 '소화'로 센다(:54511-54512) · 몸 문은 분야 · 분야 체크를 세지 않는다(ikVis :59103-59105, #135) · 1순위 고민은 숨어 있어도 제 칸(:54513-54514) · 동의는 마쳐도 센다
 * - 확인 화면 전에는 N-1까지만(:54525)
 */
export function progressOf(ctx: CheckContext, id: string, steps: StepDef[] = CHECK_STEPS): { n: number; total: number } {
  const a = ctx.answers;
  const counted: CheckContext = { ...ctx, consented: false, answers: { ...a, start: a.start ?? "goal", goal: a.goal ?? "소화" } };
  const list = build(
    counted,
    steps.map((d) => (d.step === "pri" ? { ...d, show: undefined } : d)),
  );
  const units: string[] = [];
  for (const s of list) {
    const u = s.unit ?? s.id;
    if (units[units.length - 1] !== u) units.push(u);
  }
  const total = units.length;
  const s = list.find((x) => x.id === id);
  if (s?.step === "review") return { n: total, total };
  const at = s ? units.indexOf(s.unit ?? s.id) + 1 : 1;
  return { n: Math.min(at, Math.max(1, total - 1)), total };
}

/** 다음 화면 id (마지막이면 null) */
export function nextScreen(ctx: CheckContext, id: string, steps: StepDef[] = CHECK_STEPS): string | null {
  const list = build(ctx, steps);
  const i = list.findIndex((s) => s.id === id);
  return i >= 0 ? list[i + 1]?.id ?? null : null;
}

/** 앞 화면 id (첫 화면이면 null) */
export function prevScreen(ctx: CheckContext, id: string, steps: StepDef[] = CHECK_STEPS): string | null {
  const list = build(ctx, steps);
  const i = list.findIndex((s) => s.id === id);
  return i > 0 ? list[i - 1].id : null;
}

/** 덜 된 첫 화면. 다 됐으면 마지막(확인) 화면 */
export function firstIncomplete(ctx: CheckContext, steps: StepDef[] = CHECK_STEPS): string {
  const list = build(ctx, steps);
  const f = factsOf(ctx);
  return (list.find((s) => failOf(s, f)) ?? list[list.length - 1]).id;
}

/** 다시 열 때 갈 화면: 저장한 자리(at). 그 앞에 덜 된 화면이 있거나 자리가 없어졌으면 덜 된 첫 화면 */
export function resumeAt(ctx: CheckContext, steps: StepDef[] = CHECK_STEPS): string {
  const list = build(ctx, steps);
  const f = factsOf(ctx);
  const at = ctx.answers.at === "life:b2" ? "life:b" : ctx.answers.at; // 나뉘어 있던 운동 · 스트레스 화면에서 멈춘 답
  const i = at ? list.findIndex((s) => s.id === at) : -1;
  if (i < 0) return firstIncomplete(ctx, steps);
  return (list.slice(0, i).find((s) => failOf(s, f)) ?? list[i]).id;
}

/** '추가 질문 모두 건너뛰기'(원문 '이 단계 건너뛰기' · 분야 추가 확인 · 고른 증상 자세히, 원문 pro56Skip :20294 · :26850) 뒤 갈 화면: 분야 체크 묶음 다음 첫 화면 */
export function skipChkTo(ctx: CheckContext, steps: StepDef[] = CHECK_STEPS): string | null {
  const list = build(ctx, steps);
  const last = list.map((s) => s.unit).lastIndexOf("goal-check");
  return last >= 0 ? list[last + 1]?.id ?? null : null;
}

/** 보내도 되나 (서버가 보내기 전에 부른다): 보이는 화면을 차례로 보고 처음 걸리는 안내. 통과면 null */
export function submitError(ctx: CheckContext, steps: StepDef[] = CHECK_STEPS): string | null {
  const f = factsOf(ctx);
  for (const s of build(ctx, steps)) {
    const r = failOf(s, f);
    if (r) return r;
  }
  return null;
}
