// 마지막 확인 점검판 규칙 (#135, 사용자 결정 2026-12-18) — 화면과 무관한 순수 함수.
// 원문 v13.15R 최종 휴대폰(ego-browser로 눌러 확인한 칸):
//   점검판 G-ik7 postReview :36453-36495 (칸 = 바탕 확인 줄 · 아이콘 ICON :36420 · 필수 MUSTL :36421 · 빈 칸 isEmpty :36422 · 기본정보 두 줄 shortVal :36424-36431)
//   바탕 줄 값 :3095-3098 · reviewExtra :14301-14307 · 1순위 고민 → '가장 불편한 것' + '최근 바뀐 것' :14750 · :26866-26871 (고민 분야로 시작했을 때만 priOK :14699)
//   '자세히 여쭤볼 증상' :14975 · 빈 칸 '아직' · 머리 글 중립 · 회색 조각 :53548-53573
//   불편한 곳으로 시작: '관심 분야' 칸 → '불편한 곳'(부위 · 증상, 1순위는 n점, 두 칸 너비) · '분야별 체크' 칸 뺌 :54330-54372 · :54237-54239 · 머리 다시 셈 :54376-54405
import type { CheckAnswers } from "../../api/check";
import { pickedIds, picksIn, type Facts } from "./order";
import { GOAL_BY_KEY, cellOn, cellsOf, extraList, extraVal, pregAsk, pregAsked } from "./goals";
import { goalQText } from "./goalQs";
import { ANS3, THY, healthEff, lifeOpt, lifeVal, safetyList, type LifeCtx } from "./life";
import { REGIONS, SYM_BY_ID } from "./symptoms";

/** 칸 아이콘 이름 (원문 ICON :36420 — 아이콘 모양은 화면이 그린다) */
export type ReviewIcon = "user" | "doc" | "pin" | "check" | "leaf" | "clock" | "pill" | "hand" | "shield" | "flask" | "chart" | "redo" | "search";

export interface ReviewCell {
  label: string;
  icon: ReviewIcon;
  /** 보이는 값 (줄 바꿈 \n). 비었으면 '아직' 또는 원문 안내 */
  text: string;
  empty: boolean;
  /** 채웠지만 한약사가 볼 것 (복용·안전 '예') */
  warn: boolean;
  /** 비면 제출할 수 없는 칸 (진단받은 질환 · 복용·안전) */
  must: boolean;
  /** 두 칸 너비 (불편한 곳) */
  wide?: boolean;
  /** 누르면 갈 화면 id */
  edit: string;
}

export interface ReviewBoard {
  /** 차례 그대로 — 채움 고리가 쓴다 */
  cells: ReviewCell[];
  /** 점검판에 보이는 차례: 꼭 채워야 하는 빈 칸이 맨 위 (원문 v13.69R :63866) */
  board: ReviewCell[];
  /** '빨간 칸 N개만 채우면 보낼 수 있어요' — 빠진 것이 없으면 null */
  mustNote: string | null;
  filled: number;
  /** '모두 채웠어요' | '빈 칸 n개' */
  title: string;
  /** 빈 칸이 있을 때만 '빈 칸은 상담 때 한약사가 확인해요' (필수 칸이 비면 원문은 경고 문장을 숨긴다 :53563) */
  note: string | null;
}

/** 원문 isEmpty :36422 — 비었거나 '-' · '—' · '·'뿐 */
const isEmpty = (v: string) => !v.trim() || /^[-–—·\s]+$/.test(v);
const DASH = "—";
/** 생활 한 칸의 보이는 글 (여러 개는 ' · '로) — 고른 것이 없으면 '—' */
const lifeText = (c: LifeCtx, k: string): string => {
  const v = lifeVal(c, k);
  if (v == null) return DASH;
  return Array.isArray(v) ? v.map((x) => lifeOpt(k, x)).join(" · ") : lifeOpt(k, v);
};

export function reviewBoard(f: Facts): ReviewBoard {
  const a = f.answers;
  const life: LifeCtx = { answers: a, age: f.age, sex: f.sex, target: f.target };
  const goalDoor = f.branch === "goal";
  const cells: ReviewCell[] = [];
  const add = (label: string, icon: ReviewIcon, value: string, edit: string, more: Partial<ReviewCell> = {}) => {
    const empty = more.empty ?? isEmpty(value);
    cells.push({ warn: false, must: false, edit, ...more, label, icon, empty, text: empty ? more.text ?? "아직" : value });
  };

  add("대상", "user", f.target === "kid" ? "자녀" : "본인", "who");
  const sex = a.sex === "여" ? "여자" : a.sex === "남" ? "남자" : "";
  const who = [sex, f.age != null ? `만 ${f.age}세` : ""].filter(Boolean).join(" · ");
  const size = [a.height != null ? `${a.height}cm` : "", a.weight != null ? `${a.weight}kg` : ""].filter(Boolean).join(" · ");
  add("기본정보", "doc", who && size ? `${who}\n${size}` : who || size, "basic");

  if (goalDoor) {
    add("관심 분야", "pin", /* 용어집: 고민 분야로 시작의 분야 */ a.goal ? GOAL_BY_KEY[a.goal].t : "", "goal");
    const on = a.goal ? cellsOf(a.goal, f.sex).filter((c) => cellOn(a, c)).map((c) => c.label) : [];
    // 분야 추가 질문 답은 같은 칸 뒤에 (사용자 결정 2026-12-18)
    add("분야별 체크", "check", /* 용어집: 분야 체크 */ a.goal ? [on.length ? on.join(" · ") : "해당 없음", ...goalQText(f, a)].join(" · ") : "", "goal-check");
  } else {
    add("불편한 곳", "pin", /* 용어집: 몸 그림 */ bodyText(a), "body", { wide: true });
  }

  // 식사 칸: 원문 바탕 줄 '식사·대변'(:3097)은 묻지 않는 대변 모양(stool4)을 읽어 늘 '아직'이었다 (#135 2차 버그) — 생활 a 화면이 묻는 식사량 · 자주 먹는 것 · 소변 색으로
  const meal = [lifeText(life, "mealAmt"), lifeText(life, "food"), lifeText(life, "con3")];
  add("식사·소변", "leaf", meal.every((x) => x === DASH) ? "" : `${meal[0]} / 자주: ${meal[1]} / 소변: ${meal[2]}`, "life:a");
  const sleep = [lifeText(life, "sleepH5"), lifeText(life, "sleepQ"), lifeText(life, "ex"), lifeText(life, "stress5")];
  add("수면·운동", "clock", sleep.every((x) => x === DASH) ? "" : `${sleep[0]} · ${sleep[1]} · 운동 ${sleep[2]} · 스트레스 ${sleep[3]}`, "life:b");

  // 복용·안전 (필수): 남은 문항 · '예' 수 (원문 safeLeft · safeYes :36398-36403)
  const health = healthEff(life);
  const qs = safetyList(life);
  const left = qs.filter((q) => health.safety[q.k] == null).length;
  const yes = qs.filter((q) => health.safety[q.k] === 1).length;
  // 복용·안전 = 용어집 상담 전 체크의 안전 문항 (life safetyList)
  if (left > 0) add("복용·안전", "pill", "", "safety", { must: true, empty: true, text: `질문 ${left}개 남음` });
  else add("복용·안전", "pill", yes ? `예 ${yes}개 · 한약사 확인` : "해당 없음", "safety", { must: true, warn: yes > 0 });

  if (pregAsk(f.age, f.sex)) {
    const asked = pregAsked(f.age, f.sex, a.preg);
    const on = asked.filter((p) => a.preg[p.id] === 1 || a.preg[p.id] === 2).map((p) => PREG_SHORT[p.id] + (a.preg[p.id] === 2 ? "(모름)" : ""));
    const answered = asked.some((p) => a.preg[p.id] != null);
    // 원문 :14304 — 임신 답 · 마지막 생리(모름 · 날짜 · —) · 예정일(28일)보다 7일 넘게 늦으면 (lmpLate :14253, 주기는 묻지 않아 28일)
    const lmp = a.mensDetail?.lmp;
    const late = lmp && lmp !== "unknown" ? Math.floor((Date.parse(f.today) - Date.parse(lmp)) / 864e5) - 28 : null;
    const lmpText = ` · 마지막 생리 ${lmp === "unknown" ? "모름" : lmp || "—"}${late != null && late >= 7 ? ` · 예정일보다 ${late}일 늦음` : ""}`;
    add("임신·수유", "hand", answered ? (on.length ? on.join(" · ") : "모두 아니요") + lmpText : "", asked.length ? `preg:${asked[0].id}` : "mens", {
      warn: answered && (on.length > 0 || (late != null && late >= 7)),
    });
  }

  const dx = health.dx.map((x) => (x === "갑상선 질환" && health.thy != null ? `갑상선 질환(${THY[health.thy]})` : x));
  if (dx.length) add("진단받은 질환", "shield", dx.join(" · "), "dx", { must: true });
  else add("진단받은 질환", "shield", "", "dx", { must: true, empty: true, text: "고르지 않았어요" });

  add("음주·흡연·카페인", "flask", [lifeText(life, "alc"), lifeText(life, "smk"), lifeText(life, "caf")].join(" · "), "life:c");

  if (goalDoor && a.priority && SYM_BY_ID[a.priority.id]) {
    add("가장 불편한 것", "chart", /* 용어집: 1순위 고민 */ SYM_BY_ID[a.priority.id].t, pickedIds(a).length >= 2 ? "pri" : "body");
    add("최근 바뀐 것", "redo", lifeText(life, "chg"), "life:c");
  }

  const deep = pickedIds(a).filter((id) => a.body.picks[id].fromGoalCheck);
  if (goalDoor && deep.length) add("자세히 여쭤볼 증상", "search", /* 용어집: 증상 (고른 증상 자세히) */ deep.map((id) => SYM_BY_ID[id].t).join(" · "), `deep:${deep[0]}`);

  const adhd = extraList(a).find((x) => x.id === "adhd");
  if (adhd) add("주의력결핍 약", "doc", /* 용어집: 추가 안전 확인 */ ANS3[extraVal(a, adhd) ?? -1] ?? DASH, "extra:adhd");
  // 원문 :14978 — 갱년기 칸을 고른 여성건강
  const hrt = extraList(a).find((x) => x.id === "hrt");
  if (hrt) add("여성호르몬 치료", "doc", /* 용어집: 추가 안전 확인 */ ANS3[extraVal(a, hrt) ?? -1] ?? DASH, "extra:hrt");

  const empties = cells.filter((c) => c.empty).length;
  const red = cells.filter((c) => c.empty && c.must);
  return {
    cells,
    board: [...red, ...cells.filter((c) => !red.includes(c))],
    mustNote: red.length ? `빨간 칸 ${red.length}개만 채우면 보낼 수 있어요` : null,
    filled: cells.length - empties,
    title: empties ? `빈 칸 ${empties}개` : "모두 채웠어요",
    note: empties && !red.length ? "빈 칸은 상담 때 한약사가 확인해요" : null,
  };
}

/** 원문 PGQ 짧은 이름 :14227 (우리는 임신 중 · 준비 중을 따로 묻는다) */
const PREG_SHORT: Record<string, string> = { now: "임신 중", plan: "임신 준비 중", lact: "수유 중", ivf: "난임 시술 중", maybe: "임신 가능성 배제 못 함" };

/** 불편한 곳 칸 (원문 bodyCellText :54330-54346): 고른 부위 · 증상, 1순위 고민은 'n점'을 붙여 앞으로 */
function bodyText(a: CheckAnswers): string {
  const ids = pickedIds(a);
  if (!ids.length) return a.body.none || a.body.regions.length ? "불편한 곳 없어요" : "";
  const regions = REGIONS.filter((r) => picksIn(a, r.ri).length).map((r) => r.t);
  const syms = ids.map((id) => SYM_BY_ID[id].t + (a.priority?.id === id ? ` ${a.priority.value}점` : ""));
  syms.sort((x, y) => (/점$/.test(y) ? 1 : 0) - (/점$/.test(x) ? 1 : 0));
  return `${regions.join(" · ")}\n${syms.join(" · ")}`;
}
