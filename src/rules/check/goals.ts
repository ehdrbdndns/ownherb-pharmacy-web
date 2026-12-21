// 고민 분야로 시작 갈래 규칙 (티켓 #111) — 순수 함수. 분야 카드 · 분야 체크 칸 · 추가 안전 확인 · 생리 · 임신 · 수유.
// 분야 체크 ↔ 몸 그림 이음(칸 누르기)은 goalCheckLink.ts, 칸 자료는 cells.ts.
// 근거(새 기준 N:): 분야 카드 6칸 · 대표 증상 3개 N:1834-1839 · N:59021, 분야별 보이는 나이 · 성별 goalOK N:2725 · N:24336(이너뷰티 만 13세 이상),
//   분야 하나만 고름 N:1834, 칸 85개 · 이름표 N:55922-55948, 추가 안전 확인 N:56013-56020 · N:55910, 임신 문항 N:55909 · N:55951-55963 · pregAsk N:2800.
import type { CheckAnswers, CheckSex, ExtraId, GoalKey, PregId } from "../../api/check";
import { CELLS, type Cell } from "./cells";

export interface Goal {
  k: GoalKey;
  /** 카드 이름 (원문 GOALS.t) */
  t: string;
  /** 카드에 크게 보이는 대표 증상 3개 (원문 GOALS.ex). 이너뷰티 둘째 문구는 성별에 따라 달라진다(N:28146) */
  ex: [string, string, string];
}

export const GOALS: Goal[] = [
  { k: "뷰티", t: "이너뷰티", ex: ["피부가 푸석하고 얼굴이 칙칙해요", "생리 전이나 잠이 부족한 날 트러블이 올라와요", "아침마다 얼굴이 붓고 속이 더부룩해요"] },
  { k: "다이어트", t: "다이어트", ex: ["밤늦게 먹는 습관을 끊기 어려워요", "다이어트 후 요요가 반복돼요", "하체·복부만 유독 신경 쓰여요"] },
  { k: "여성", t: "여성건강", ex: ["생리통·생리 전 증후군이 심해요", "손발·아랫배가 늘 차요", "임신 준비 중이거나 갱년기 증상이 있어요"] },
  { k: "수면", t: "수면·스트레스", ex: ["새벽에 자꾸 깨요", "스트레스(일 · 공부 등)로 어깨 · 목이 늘 뭉쳐요", "주말에 쉬어도 쉰 것 같지 않아요"] },
  { k: "원기", t: "원기회복", ex: ["아침부터 지쳐요", "병치레·수술 후 회복이 더뎌요", "집중력이 예전 같지 않아요"] },
  { k: "소화", t: "소화·숙취", ex: ["점심만 먹으면 더부룩해요", "회식 다음 날 컨디션이 무너져요", "찬 음식을 먹으면 탈이 나요"] },
  { k: "남성", t: "남성 컨디션 · 피로", ex: ["40대 이후 체력이 확 떨어졌어요", "밤에 소변 때문에 깨요", "운동해도 몸이 무거워요"] },
  { k: "아이", t: "아이 성장", ex: ["편식이 심하고 입이 짧아요", "쉽게 지치고 감기를 자주 앓아요", "잠드는 시간이 들쭉날쭉해요"] },
];
export const GOAL_BY_KEY = Object.fromEntries(GOALS.map((g) => [g.k, g])) as Record<GoalKey, Goal>;

const goalOk = (k: GoalKey, age: number, sex: CheckSex | null): boolean => {
  switch (k) {
    case "아이":
      return age < 19;
    case "여성":
      return sex === "여" && age >= 12;
    case "남성":
      return sex === "남" && age >= 19;
    case "다이어트":
      return age >= 19;
    case "수면":
    case "소화":
    case "뷰티":
      return age >= 13;
    default:
      return true;
  }
};

/** 이 나이 · 성별에게 보이는 분야 카드 (원문 순서). 나이를 모르면 없음 */
export const goalsFor = (age: number | null, sex: CheckSex | null): GoalKey[] => (age == null ? [] : GOALS.filter((g) => goalOk(g.k, age, sex)).map((g) => g.k));

/** 분야 카드 짧은 예 한 줄 (원문 고-4 분야 6칸 EX :59140 — 카드의 대표 문장 셋을 이것으로 바꿔 보인다) */
export const CARD_EX: Record<GoalKey, string> = {
  뷰티: "피부 건조 · 트러블 · 칙칙한 안색",
  다이어트: "식욕 · 야식 · 체중 증가",
  여성: "생리 주기 · 생리통 · 생리 전 증후군",
  수면: "잠들기 어려움 · 자주 깸 · 스트레스",
  원기: "쉽게 피곤 · 아침 기상 · 오후 기운",
  소화: "식후 더부룩 · 신물 · 가스",
  남성: "피로 · 활력 · 회복",
  아이: "키 · 성장 속도 · 식사량",
};

export function cardExamples(g: Goal, sex: CheckSex | null): string[] {
  if (g.k === "뷰티" && sex === "남") return [g.ex[0], "잠이 부족하거나 스트레스 받은 뒤 트러블이 올라와요", g.ex[2]];
  return g.ex;
}

/** 분야 체크 칸 (화면에 보이는 것만, 원문 순서). 여자 전용 칸은 남자에게 안 보임 */
export const cellsOf = (goal: GoalKey, sex: CheckSex | null): Cell[] => CELLS.filter((c) => c.goal === goal && !c.hidden && (!c.femaleOnly || sex === "여"));

const idsOf = (c: Cell) => [...c.ids, ...(c.alt ?? []), ...(c.sub ?? []).map(([, id]) => id)];

/** 이 칸이 켜져 있나 — 몸 그림 같은 증상 번호가 고른 것에 있으면 켜진 것 (양방향), 체크만 하는 칸은 이름표로 */
export const cellOn = (a: CheckAnswers, c: Cell): boolean => (c.ids.length === 0 ? a.chk.includes(c.key) : idsOf(c).some((id) => a.body.picks[id]));
/** 칸을 끌 때 지울 증상 번호 */
export const cellIds = idsOf;
/** 지금 분야의 체크만 하는 칸 이름표 — 분야를 바꿔도 앞 분야 칸은 남겨 두므로(원문 k.chk[분야] :3148) 읽을 때는 이것으로 (#134) */
export const goalChk = (a: CheckAnswers): string[] => a.chk.filter((k) => CELLS.find((c) => c.key === k)?.goal === a.goal);
/** 이 분야 칸에 이어진 증상 번호 (보이지 않는 칸 포함) */
export const goalIds = (goal: GoalKey): Set<string> => new Set(CELLS.filter((c) => c.goal === goal).flatMap(idsOf));

// ── 추가 안전 확인 (분야를 고른 사람만, 체크 답과 상관없이 한 번 확인 — N:56013-56020) ──
export interface ExtraQ {
  id: ExtraId;
  /** 예일 때 분야 체크 칸도 켜지는 칸 이름표 (주의력결핍 약은 없음) */
  key: string | null;
  q: string;
  /** [글, 값] */
  options: [string, 0 | 1 | 2][];
  /** 비었을 때 막힘 안내 (원문에 따로 있을 때만) */
  miss?: string;
}
const YN: ExtraQ["options"] = [["아니요", 0], ["예", 1]];
export const EXTRA_QS: (ExtraQ & { show: (goal: GoalKey | null, sex: CheckSex | null, a: CheckAnswers) => boolean })[] = [
  { id: "purge", key: "dt.purge", q: "먹고 나서 일부러 토하거나 설사약 · 이뇨제를 쓴 적이 있나요?", options: YN, show: (g) => g === "다이어트" },
  { id: "oc", key: "fm.oc", q: "피임약이나 여성호르몬제를 먹고 있나요?", options: YN, show: (g, s) => g === "여성" && s === "여" },
  { id: "adhd", key: null, q: "주의력결핍 등으로 병원 약을 먹나요?", options: [...YN, ["모름", 2]], show: (g) => g === "아이" },
  // 원문 ikMeno fu73 (:14952 · :14956 · 막힘 :14987): 여성건강에서 '갱년기 관련 불편감'을 고른 사람만
  {
    id: "hrt",
    key: null,
    q: "여성호르몬 치료 중인가요?",
    options: [...YN, ["모름", 2]],
    miss: "여성호르몬 치료 여부를 골라 주세요",
    show: (g, s, a) => g === "여성" && s === "여" && cellOn(a, CELLS.find((c) => c.key === "fm.meno")!),
  },
];
/** 이 답으로 물어야 하는 추가 안전 확인 질문 (고민 분야로 시작하지 않았으면 없음) */
export const extraList = (a: CheckAnswers): ExtraQ[] => (a.start === "goal" ? EXTRA_QS.filter((x) => x.show(a.goal, a.sex, a)) : []);
/** 답. 피임약 · 토함은 분야 체크 칸을 켜도 '예' */
export const extraVal = (a: CheckAnswers, x: ExtraQ): 0 | 1 | 2 | null => (x.key && a.chk.includes(x.key) ? 1 : a.extra[x.id] ?? null);

// ── 생리 · 임신 · 수유 (여자 만 15~55세만, N:2800) ──
export const MENS_OPTIONS = ["없음", "적음", "보통", "많음"];
/** 생리 자세히 — 원문 MQ :25414-25415 (양은 위 MENS_OPTIONS로 따로 묻는다) */
export const MENS_COLOR = ["선홍색", "어두운 적갈색", "옅은 색", "잘 모르겠음"];
export const MENS_CLOT = ["없음", "가끔 작은 것", "자주 · 큰 것"];
export interface PregQ {
  id: PregId;
  q: string;
}
const PREG_ALL: PregQ[] = [
  { id: "now", q: "임신 중인가요?" },
  { id: "plan", q: "임신 준비 중인가요?" },
  { id: "lact", q: "현재 수유 중인가요?" },
  { id: "ivf", q: "난임 시술 중인가요?" },
  { id: "maybe", q: "임신 가능성을 배제할 수 없나요? (생리 예정일이 지났거나 피임하지 않음)" }, // 원문 PGQ :14227 · :55956
];
/** 생리 · 임신 · 수유 화면을 보이나 (여자 만 15~55세) */
export const pregAsk = (age: number | null, sex: CheckSex | null) => sex === "여" && age != null && age >= 15 && age <= 55;
/** 임신 질문 — 만 15~18세는 '임신 가능성이 있나요?' 한 문항만 (N:55909) */
export function pregList(age: number | null, sex: CheckSex | null): PregQ[] {
  if (!pregAsk(age, sex)) return [];
  return age! <= 18 ? [{ id: "maybe", q: "임신 가능성이 있나요?" }] : PREG_ALL;
}
/** 임신 중 '예'면 '임신 준비 중인가요?'는 묻지 않는다 — 버그 고침(#133, 원문은 둘 다 물음 :55909). 이 규칙은 여기 한 곳 */
const planSkipped = (preg: CheckAnswers["preg"]) => preg.now === 1;
/** 지금 답으로 물을 임신 질문 */
export const pregAsked = (age: number | null, sex: CheckSex | null, preg: CheckAnswers["preg"]): PregQ[] =>
  pregList(age, sex).filter((p) => !(p.id === "plan" && planSkipped(preg)));
/** 묻지 않는 답을 뺀 임신 답 — 화면에서 고칠 때와 보낼 때(서버) 모두 쓴다 (옛 이어서 하기 답에 남은 준비 중 답도 빠진다) */
export function pregEff(preg: CheckAnswers["preg"]): CheckAnswers["preg"] {
  if (!planSkipped(preg) || !("plan" in preg)) return preg;
  const { plan: _plan, ...rest } = preg;
  return rest;
}
/** 임신 질문 답 넣기 */
export const setPreg = (a: CheckAnswers, id: PregId, v: 0 | 1 | 2): CheckAnswers => ({ ...a, preg: pregEff({ ...a.preg, [id]: v }) });

