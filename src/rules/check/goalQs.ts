// 분야 추가 질문 — 분야 추가 확인 화면에서 체크 칸들 아래에 번호를 매겨 묻는다 (원문 fs74 · 분야마다 한 곳에 :26776-26794).
// 질문 · 보기 = 원문 QBANK(:2763) + QADD(:15138) · QOPT(:15094-15136), 고객 화면 보기 바꿈(:24917-24922 대변 · 음주 · 뷰티 물).
// 거르는 규칙 = 원문 qcList(:19892: '답과 같음' 보기 · 여자만 질문) · QV_SKIP(:26722) · QV_AUTO(:26740, 앞 답이 있으면 숨김) ·
// 생리 · 임신 문항을 묻는 여자 만 15~55세는 '생리 주기·기간' · '임신 계획·가능성' · '생리량'을 뺌(v12 변경 표 :1823).
// CHK_FROM(:26757): 같은 내용의 체크 칸은 숨기고 이 질문 답으로 켠다.
// 사용자 결정 2026-12-18: 원문처럼 모든 분야의 추가 질문을 넣는다. 우리 앱이 따로 묻는 것은 겹치지 않게 뺐다 —
//   '피임약 · 여성호르몬제'(추가 안전 확인 oc가 같은 질문) · '마지막 생리 시작일'(생리 자세히) · '임신 계획·가능성'(위 규칙으로 늘 빠짐)
import type { CheckAnswers, CheckSex, GoalKey, GoalQId } from "../../api/check";
import { CELLS } from "./cells";
import { pregAsk } from "./goals";

/** 생리통 증상 번호 — 분야 체크 '생리통이 있음'(fm.pain)이 켜는 번호 · 몸 그림에서 골라도 같다 */
const FM_PAIN_IDS = CELLS.find((c) => c.key === "fm.pain")!.ids;

export interface GoalQ {
  id: GoalQId;
  goal: GoalKey;
  q: string;
  options: string[];
  /** parent = 아빠 · 엄마 키 칸 + 모름 · memo = 글 칸 + 모름 (원문 :19952 · ph72 :27422) */
  kind?: "parent" | "memo";
  /** 여자에게만 (원문 FEMRE /생리|임신|피임|자궁|수유/ :19879) */
  fem?: true;
  /** 생리 · 임신 문항을 묻는 나이(여자 만 15~55세)에는 뺌 (:1823) */
  noPreg?: true;
  /** 앞 답으로 알 수 있거나 해당 없으면 숨김 (QV_AUTO · QV_SKIP) */
  hide?: (a: CheckAnswers) => boolean;
  /** 이 답으로 켜는 체크 칸 이름표 → 조건 (CHK_FROM) — 그 칸은 화면에서 숨긴다 */
  cells?: [string, (v: number) => boolean][];
}

const ALC = ["거의 안 마심", "월 1~3회", "주 1~2회", "주 3회 이상"]; // :24918 — 생활 습관 술과 같은 보기
const STOOL = ["무른 편", "보통", "단단한 편"]; // :24919 KQM.A02
const lifeNum = (a: CheckAnswers, k: string) => (typeof a.life?.[k] === "number" ? (a.life[k] as number) : null);
const mensNone = (a: CheckAnswers) => a.mens === 0;

export const GOAL_QS: GoalQ[] = [
  // 다이어트 (:2764 + QADD)
  { id: "dtTerm", goal: "다이어트", q: "목표 체중까지 원하는 기간", options: ["1개월 이내", "1~3개월", "3~6개월", "6개월 이상"] },
  { id: "dtPrior", goal: "다이어트", q: "이전 다이어트 약·한약 경험과 부작용", options: ["경험 없음", "있음 · 불편 없음", "있음 · 불편 있었음"] },
  { id: "dtWater", goal: "다이어트", q: "하루 물 섭취량", options: ["2컵 이하", "3~5컵", "6~8컵", "9컵 이상 (1컵 200mL)"] },
  { id: "dtBinge", goal: "다이어트", q: "폭식 빈도와 상황", options: ["지난 4주 0회", "1~3회", "주 1회 이상"], cells: [["dt.binge", (v) => v >= 1]] },
  { id: "dtThy", goal: "다이어트", q: "갑상선 질환 · 검사 이력", options: ["없음", "있음 · 치료 중", "있음 · 치료 끝", "모름"], hide: (a) => !!a.health?.dx.length },
  { id: "dtMens", goal: "다이어트", q: "생리 불순", options: ["없음", "주기 불규칙", "3개월 이상 거름", "해당 없음"], fem: true, hide: mensNone, cells: [["dt.mens", (v) => v === 1 || v === 2]] },
  // 여성건강 (:2765 + QADD)
  { id: "fmCycle", goal: "여성", q: "생리 주기·기간", options: ["21일 미만", "21~35일", "35일 초과", "불규칙"], fem: true, noPreg: true, hide: mensNone, cells: [["fm.cycle", (v) => v === 3]] },
  {
    id: "fmPainkill",
    goal: "여성",
    q: "생리통 진통제 사용",
    options: ["안 먹음", "생리 때 1~2번", "생리 때 3번 이상"],
    fem: true,
    // 생리가 없거나 생리통을 고르지 않았으면 묻지 않음 (painAny :26720 — 분야 체크 '생리통이 있음')
    hide: (a) => mensNone(a) || !Object.keys(a.body.picks).some((id) => FM_PAIN_IDS.includes(id)),
  },
  {
    id: "fmAmt",
    goal: "여성",
    q: "생리량",
    options: ["보통", "많아짐 (패드 1~2시간마다)", "줄어듦"],
    fem: true,
    noPreg: true,
    hide: mensNone,
    cells: [
      ["fm.heavy", (v) => v === 1],
      ["fm.light", (v) => v === 2],
    ],
  },
  { id: "fmFibroid", goal: "여성", q: "자궁근종 · 자궁내막증 진단", options: ["없음", "있음", "모름"], fem: true },
  // 아이 (:2766 + QADD)
  { id: "kdParent", goal: "아이", q: "부모 키 (아빠·엄마)", options: ["메모에 기록", "모름"], kind: "parent" },
  { id: "kdYear", goal: "아이", q: "최근 1년 키 변화", options: ["메모에 기록", "모름"], kind: "memo" },
  { id: "kdPuberty", goal: "아이", q: "2차 성징 시작 여부", options: ["아직", "시작함", "모름"] },
  { id: "kdClinic", goal: "아이", q: "소아과·성장클리닉 진료 여부", options: ["없음", "진료함", "치료 중"] },
  { id: "kdGh", goal: "아이", q: "성장호르몬 주사 치료 중", options: ["아니요", "예 · 담당의 확인 전", "예 · 담당의 확인 기록 있음"] },
  // 원기회복 (:2767)
  { id: "enStart", goal: "원기", q: "피로가 시작된 시기", options: ["1개월 미만", "1~6개월", "6개월 이상"] },
  { id: "enCaf", goal: "원기", q: "하루 커피·에너지음료", options: ["안 마심", "1잔", "2잔", "3잔 이상"], hide: (a) => lifeNum(a, "caf") != null },
  { id: "enSkip", goal: "원기", q: "식사를 거르는 빈도", options: ["거의 안 거름", "주 1~2회", "주 3회 이상", "매일 1끼 이상"] },
  { id: "enCheckup", goal: "원기", q: "최근 건강검진 결과(빈혈 등)", options: ["이상 없음", "이상 있음", "1년 넘게 안 받음"] },
  // 남성 컨디션 (:2768)
  { id: "mlNight", goal: "남성", q: "야간뇨 횟수", options: ["0회", "1회", "2회 이상"] },
  { id: "mlAlc", goal: "남성", q: "음주·흡연", options: ALC, hide: (a) => lifeNum(a, "alc") != null },
  { id: "mlRecov", goal: "남성", q: "운동 후 회복 시간", options: ["당일", "1~2일", "3일 이상"], cells: [["ml.recovery", (v) => v >= 1]] },
  { id: "mlUro", goal: "남성", q: "비뇨기과 진료 여부", options: ["없음", "진료함", "치료 중"] },
  // 이너뷰티 (:2769 · 물·커피 → 하루 물 섭취량 :24922) — 생리 주기와 트러블 관계는 생리 문항을 따로 묻는 나이에는 뺀다 (원문 v13.69R :29444)
  { id: "btArea", goal: "뷰티", q: "피부 고민 부위·시기", options: ["얼굴 전체", "T존", "볼 · 턱", "생리 전후만"] },
  { id: "btWater", goal: "뷰티", q: "하루 물 섭취량", options: ["2컵 이하", "3~5컵", "6~8컵", "9컵 이상 (1컵 200mL)"] },
  { id: "btStool", goal: "뷰티", q: "대변 형태", options: STOOL, hide: (a) => lifeNum(a, "stool4") != null },
  { id: "btMens", goal: "뷰티", q: "생리 주기와 트러블 관계", options: ["관계 없음", "생리 전후 심해짐", "해당 없음"], fem: true, noPreg: true, hide: mensNone, cells: [["bt.mens", (v) => v === 1]] },
  // 소화·숙취 (:2770)
  { id: "digestWhen", goal: "소화", q: "불편한 시점(공복·식후)", options: ["공복", "식후 바로", "식후 2시간 이후", "일정하지 않음"] },
  { id: "dgStool", goal: "소화", q: "대변 횟수와 형태", options: STOOL, hide: (a) => lifeNum(a, "stool4") != null },
  { id: "dgAlc", goal: "소화", q: "음주 빈도와 양", options: ALC, hide: (a) => lifeNum(a, "alc") != null },
  { id: "dgCold", goal: "소화", q: "찬 음식을 먹은 뒤 변화", options: ["변화 없음", "더부룩함", "설사 · 복통"], cells: [["dg.coldfood", (v) => v >= 1]] },
  // 수면·스트레스 (:2771 + QADD)
  { id: "slFall", goal: "수면", q: "잠드는 데 걸리는 시간", options: ["15분 이내", "15~30분", "30~60분", "60분 이상"], cells: [["sl.fall", (v) => v >= 2]] },
  {
    id: "slWake",
    goal: "수면",
    q: "깨는 횟수·시각",
    options: ["0회", "1회", "2회 이상"],
    cells: [
      ["sl.wake", (v) => v >= 2],
      ["sl.early", (v) => v >= 2],
    ],
  },
  { id: "slCaf", goal: "수면", q: "마지막 카페인 시각", options: ["안 마심", "정오 전", "정오~오후 3시", "오후 3시 이후"], hide: (a) => lifeNum(a, "caf") === 0 },
  { id: "slNight", goal: "수면", q: "주당 야근 시간", options: ["없음", "5시간 미만", "5~10시간", "10시간 이상"] },
  { id: "slPill", goal: "수면", q: "수면제·수면 보조제 사용", options: ["안 씀", "가끔", "매일"] },
  { id: "slStress", goal: "수면", q: "주된 스트레스 요인", options: ["업무", "가족", "건강", "기타"] },
  { id: "slSnore", goal: "수면", q: "코골이 · 숨 멈춤", options: ["없음", "코골이", "숨 멈춤까지 들음"], cells: [["sl.snore", (v) => v >= 1]] },
  { id: "slShift", goal: "수면", q: "교대 근무", options: ["아니요", "예"] },
];


export interface GoalQFacts {
  age: number | null;
  sex: CheckSex | null;
}

/** 지금 분야에서 물을 추가 질문 (번호 순서) */
export const goalQsFor = (f: GoalQFacts, a: CheckAnswers): GoalQ[] =>
  GOAL_QS.filter((x) => x.goal === a.goal && (!x.fem || f.sex === "여") && !(x.noPreg && pregAsk(f.age, f.sex)) && !x.hide?.(a));

/** 화면에서 숨기는 체크 칸 이름표: 지금 질문으로 묻는 칸 + 생리 문항에서 따로 묻는 칸(원문 :29444 · 사용자 결정(2026-12-30)) */
export const goalQCellKeys = (f: GoalQFacts, a: CheckAnswers): Set<string> => {
  const elsewhere = pregAsk(f.age, f.sex) ? GOAL_QS.filter((x) => x.goal === a.goal && x.noPreg) : [];
  return new Set([...goalQsFor(f, a), ...elsewhere].flatMap((x) => (x.cells ?? []).map(([k]) => k)));
};

/** 마지막 확인 칸에 붙일 '질문: 답' (지금 분야 · 지금 묻는 것만) */
export function goalQText(f: GoalQFacts, a: CheckAnswers): string[] {
  return goalQsFor(f, a).flatMap((x) => {
    const name = x.q.replace(/\s*\(.*\)$/, "");
    if (x.kind === "parent") {
      const p = a.parentH;
      if (p && (p.f || p.m)) return [`${name}: 아빠 ${p.f ?? "?"} · 엄마 ${p.m ?? "?"}cm`];
    } else if (x.kind === "memo") {
      const t = a.goalMemo?.[x.id]?.trim();
      if (t) return [`${name}: ${t}`];
    }
    const v = a.goalQ?.[x.id];
    return v == null || x.options[v] == null ? [] : [`${name}: ${x.options[v]}`];
  });
}

/** 보기 [번호, 글] — 남자에게는 생리 보기를 뺀다 (원문 :28692). 번호는 그대로 */
export const goalQOptions = (x: GoalQ, sex: CheckSex | null): [number, string][] =>
  x.options.map((t, i): [number, string] => [i, t]).filter(([, t]) => sex === "여" || !t.includes("생리"));
