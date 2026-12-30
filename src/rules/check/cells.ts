// 분야 체크 85칸 자료 (티켓 #111). 원문 실행 결과(window.CHKKEY · CHK6.T6, N:55922-55948 · N:56832-56964)를 2026-12-14에 읽어 옮김.
// 칸 이름표(key)는 원문 고정 이름표 그대로(dt.appetite …). 몸 그림 증상 번호(ids)는 symptoms.ts의 id와 같다 — 칸 ↔ 몸 그림이 같은 번호로 이어진다.
// ids = 이 칸을 고르면 몸 그림에 저장되는 증상 번호. 비어 있으면 체크만 하는 칸(며칠 · 얼마나 안 물음, 원문 '다').
// sub = '어느 쪽이에요?' 여러 개 고르는 칸(원문 'A' · 둘 짝 '가') — 하나라도 고르면 칸이 켜진다. alt = 몸 그림의 비슷한 증상도 이 칸으로 합쳐 읽음(원문 'B').
// 원문 문구 고침: 건조 칸의 '(화장 들뜸 · 오후 당김 포함)'은 화면에서 '(오후 당김 포함)' (N:28150).
import type { GoalKey } from "../../api/check";

export interface Cell {
  key: string;
  goal: GoalKey;
  label: string;
  ids: string[];
  sub?: [string, string][];
  alt?: string[];
  /** 여자에게만 보임 (원문 CHKKEY.RULE, N:55943) */
  femaleOnly?: true;
  /** 화면에는 안 보임 (원문이 '생리량 많아짐 · 줄어듦'으로 나눠서 옛 칸을 숨김, N:14930) */
  hidden?: true;
  /** 묶음 이름 — 이너뷰티만 (원문 BSUB · BIDX :15316). 같은 묶음은 이어서 둔다 */
  group?: string;
}

export const CELLS: Cell[] = [
  { key: "dt.appetite", goal: "다이어트", label: "식욕이 많음", ids: ["2.4.0"] },
  { key: "dt.snack", goal: "다이어트", label: "야식·간식을 자주 먹음", ids: ["2.4.6"] },
  { key: "dt.binge", goal: "다이어트", label: "폭식하는 경우가 있음", ids: ["2.4.90"] },
  { key: "dt.gain", goal: "다이어트", label: "체중이 잘 늘어남", ids: ["6.7.0"] },
  { key: "dt.swell", goal: "다이어트", label: "잘 붓는다", ids: ["6.7.4", "0.7.0", "5.0.0"], sub: [["몸 전체", "6.7.4"], ["아침 얼굴", "0.7.0"], ["저녁 다리", "5.0.0"]] },
  { key: "dt.soft", goal: "다이어트", label: "살이 단단하지 않고 처지는 편", ids: [] },
  { key: "dt.spot", goal: "다이어트", label: "복부·하체 등 특정 부위가 고민", ids: ["6.7.3"] },
  { key: "dt.mens", goal: "다이어트", label: "생리가 불규칙하거나 거름", ids: ["4.4.2"], femaleOnly: true },
  { key: "dt.purge", goal: "다이어트", label: "먹고 나서 일부러 토하거나 설사약을 쓴 적이 있어요", ids: [] },
  { key: "fm.cycle", goal: "여성", label: "생리주기가 불규칙함", ids: ["4.4.2"], femaleOnly: true },
  { key: "fm.pain", goal: "여성", label: "생리통이 있음", ids: ["4.4.0"], femaleOnly: true },
  { key: "fm.pms", goal: "여성", label: "생리 전 증후군이 있음", ids: ["4.4.1"], femaleOnly: true },
  { key: "fm.amtchg", goal: "여성", label: "생리량 변화가 있음", ids: ["4.4.3"], femaleOnly: true, hidden: true },
  { key: "fm.swellcold", goal: "여성", label: "부종·냉증이 있음", ids: ["6.7.4", "3.1.1", "5.2.0", "4.1.0", "6.2.1"], sub: [["잘 붓는다", "6.7.4"], ["손이 참", "3.1.1"], ["발이 참", "5.2.0"], ["아랫배가 참", "4.1.0"], ["손발 차고 얼굴 더움", "6.2.1"]], femaleOnly: true },
  { key: "fm.tired", goal: "여성", label: "쉽게 피곤함", ids: ["6.0.2"], femaleOnly: true },
  { key: "fm.meno", goal: "여성", label: "갱년기 관련 불편감이 있음", ids: ["4.4.20", "4.4.21"], sub: [["화끈거림", "4.4.20"], ["땀", "4.4.21"]], femaleOnly: true },
  { key: "fm.etc", goal: "여성", label: "기타", ids: [], femaleOnly: true },
  { key: "fm.heavy", goal: "여성", label: "생리량이 많아짐 (패드 자주 교체)", ids: [], femaleOnly: true },
  { key: "fm.light", goal: "여성", label: "생리량이 줄어듦", ids: [], femaleOnly: true },
  { key: "fm.discharge", goal: "여성", label: "냉 · 대하가 많음", ids: ["4.4.9"], femaleOnly: true },
  // 화면에서만 숨김: 원문도 칸이 아니라 질문으로 묻고, 우리는 추가 안전 확인(oc)이 묻는다
  { key: "fm.oc", goal: "여성", label: "피임약 · 호르몬제 복용 중", ids: [], femaleOnly: true, hidden: true },
  { key: "kd.short", goal: "아이", label: "또래보다 키가 작음", ids: [] },
  { key: "kd.growth", goal: "아이", label: "성장 속도가 걱정됨", ids: [] },
  { key: "kd.eatless", goal: "아이", label: "식사량이 적음", ids: ["2.4.5"] },
  { key: "kd.picky", goal: "아이", label: "편식이 심함", ids: ["2.4.91"] },
  { key: "kd.sweet", goal: "아이", label: "단 음식·간식을 좋아함", ids: ["2.4.1"] },
  { key: "kd.sleep", goal: "아이", label: "잠을 못 잠", ids: ["6.1.0"] },
  { key: "kd.inactive", goal: "아이", label: "활동량이 적음", ids: [] },
  { key: "kd.tired", goal: "아이", label: "쉽게 피곤해함", ids: ["6.0.2"] },
  { key: "kd.weight", goal: "아이", label: "살이 찜", ids: ["6.7.0"] },
  { key: "kd.flush", goal: "아이", label: "열이 없어도 얼굴이 자주 붉어짐", ids: ["0.7.6"] },
  { key: "kd.focus", goal: "아이", label: "집중을 오래 못 해요", ids: ["6.0.4"] },
  { key: "kd.rhinitis", goal: "아이", label: "비염 · 코막힘", ids: ["0.4.0"] },
  { key: "kd.atopy", goal: "아이", label: "아토피 · 피부 가려움", ids: ["6.5.1"] },
  { key: "kd.cold", goal: "아이", label: "감기에 자주 걸림", ids: ["6.8.0"] },
  { key: "kd.bedwet", goal: "아이", label: "밤에 소변을 가리지 못함", ids: ["4.3.92"] },
  { key: "en.tired", goal: "원기", label: "쉽게 피곤함", ids: ["6.0.2"] },
  { key: "en.morning", goal: "원기", label: "아침에 일어나기 힘듦", ids: ["6.0.1"] },
  { key: "en.afternoon", goal: "원기", label: "오후에 기운이 떨어짐", ids: ["6.0.0"] },
  { key: "en.unrefreshed", goal: "원기", label: "자고 일어나도 개운하지 않음", ids: ["6.1.3"] },
  { key: "en.focus", goal: "원기", label: "집중력이 떨어짐", ids: ["6.0.4"] },
  { key: "en.appetite", goal: "원기", label: "식욕이 떨어짐", ids: ["2.3.6"] },
  { key: "en.digest", goal: "원기", label: "소화가 불편함", ids: ["2.3.0"], alt: ["2.3.0", "2.3.12"] },
  { key: "en.numb", goal: "원기", label: "손발이 저림", ids: ["6.9.11"], alt: ["5.2.5", "6.9.11"] },
  { key: "ml.tired", goal: "남성", label: "쉽게 피곤함", ids: ["6.0.2"] },
  { key: "ml.vigor", goal: "남성", label: "활력이 떨어진 느낌", ids: ["6.0.12"] },
  { key: "ml.recovery", goal: "남성", label: "운동 후 회복이 느림", ids: ["6.0.10"] },
  { key: "ml.urine", goal: "남성", label: "소변보기 힘듦", ids: ["4.3.4"] },
  { key: "ml.sleep", goal: "남성", label: "수면의 질이 떨어짐", ids: ["6.1.3"] },
  { key: "ml.stress", goal: "남성", label: "스트레스가 많음", ids: ["6.6.1"] },
  { key: "ml.focus", goal: "남성", label: "집중력이 떨어짐", ids: ["6.0.4"] },
  { key: "ml.digest", goal: "남성", label: "소화가 불편함", ids: ["2.3.0"], alt: ["2.3.0", "2.3.12"] },
  // 이너뷰티는 원문처럼 다섯 묶음 · 아홉 칸. 겹치는 칸은 다른 칸에 합쳐 화면에서만 숨긴다 (원문 :15310-15318 · 사용자 결정(2026-12-30))
  { key: "bt.tone", goal: "뷰티", label: "안색이 칙칙하거나 다크서클이 짙음", ids: ["6.5.3"], group: "안색·톤" },
  { key: "bt.redness", goal: "뷰티", label: "얼굴이 쉽게 붉어짐", ids: ["6.5.7"], alt: ["6.5.7", "0.7.6"], group: "안색·톤" },
  { key: "bt.trouble", goal: "뷰티", label: "뾰루지·트러블이 잦음", ids: ["6.5.2"], alt: ["6.5.2", "0.7.4"], group: "트러블·붉은기" },
  { key: "bt.dry", goal: "뷰티", label: "피부가 건조하거나 탄력이 떨어짐 (오후 당김 포함)", ids: ["6.5.0"], group: "건조·탄력" },
  { key: "bt.dryeye", goal: "뷰티", label: "눈이 마름", ids: ["0.3.95"], group: "건조·탄력" },
  { key: "bt.gut", goal: "뷰티", label: "장이 불편함(변비·가스)", ids: ["4.2.1", "2.5.0"], sub: [["변비", "4.2.1"], ["가스", "2.5.0"]], group: "장·붓기" },
  { key: "bt.morningpuff", goal: "뷰티", label: "아침 얼굴 붓기", ids: ["0.7.0"], group: "장·붓기" },
  { key: "bt.hairthin", goal: "뷰티", label: "머리카락이 가늘어짐·빠짐", ids: ["0.2.2"], group: "모발·손톱" },
  { key: "bt.nailbreak", goal: "뷰티", label: "손톱이 잘 깨짐", ids: ["3.2.0"], group: "모발·손톱" },
  { key: "bt.hairnail", goal: "뷰티", label: "모발·손톱이 약함", ids: ["3.2.0"], hidden: true },
  { key: "bt.swell", goal: "뷰티", label: "쉽게 붓는다", ids: ["6.7.4"], alt: ["6.7.4", "0.7.0"], hidden: true },
  { key: "bt.makeup", goal: "뷰티", label: "화장이 잘 안 먹음", ids: ["6.5.93"], hidden: true },
  { key: "bt.darkcircle", goal: "뷰티", label: "다크서클이 짙음", ids: ["0.3.11"], hidden: true },
  { key: "bt.pmtight", goal: "뷰티", label: "오후에 얼굴이 당김", ids: ["0.7.7"], hidden: true },
  { key: "bt.wrinkle", goal: "뷰티", label: "잔주름·탄력 저하", ids: [], hidden: true },
  { key: "bt.mens", goal: "뷰티", label: "생리 전후 트러블", ids: ["6.5.94"], femaleOnly: true, hidden: true },
  { key: "dg.bloat", goal: "소화", label: "식후 더부룩함", ids: ["2.3.0"] },
  { key: "dg.belch", goal: "소화", label: "트림·신물이 올라옴", ids: ["2.3.2", "2.3.3"], sub: [["트림", "2.3.2"], ["신물", "2.3.3"]] },
  { key: "dg.loose", goal: "소화", label: "변이 무름", ids: ["4.2.2"] },
  { key: "dg.gas", goal: "소화", label: "배에 가스가 참", ids: ["2.5.0"] },
  { key: "dg.coldfood", goal: "소화", label: "찬 음식을 먹으면 탈이 남", ids: ["2.5.4"] },
  { key: "dg.hangover", goal: "소화", label: "음주 다음 날이 유난히 힘듦", ids: ["2.3.96"] },
  { key: "dg.noappetite", goal: "소화", label: "입맛이 없음", ids: ["2.3.6"] },
  { key: "sl.fall", goal: "수면", label: "잠들기 어려움", ids: ["6.1.0"] },
  { key: "sl.wake", goal: "수면", label: "자주 깸", ids: ["6.1.1"] },
  { key: "sl.unrefreshed", goal: "수면", label: "자고 일어나도 피곤함", ids: ["6.1.3"] },
  { key: "sl.stress", goal: "수면", label: "스트레스가 많음 (일 · 공부 등)", ids: ["6.6.1"] },
  { key: "sl.chest", goal: "수면", label: "가슴이 답답함", ids: ["2.0.0"] },
  { key: "sl.irritable", goal: "수면", label: "쉽게 예민해짐", ids: ["6.6.0"] },
  { key: "sl.headneck", goal: "수면", label: "두통·목·어깨 뭉침", ids: ["0.0.0", "1.1.0"], sub: [["두통", "0.0.0"], ["어깨 · 목 뭉침", "1.1.0"]] },
  { key: "sl.dream", goal: "수면", label: "꿈이 많거나 악몽을 꿈", ids: ["6.1.2", "6.1.14"], sub: [["꿈이 많음", "6.1.2"], ["악몽", "6.1.14"]] },
  { key: "sl.snore", goal: "수면", label: "코골이가 심하다는 말을 들음", ids: ["6.1.9"] },
  { key: "sl.early", goal: "수면", label: "새벽에 자주 깸", ids: ["6.1.7", "6.1.4"], sub: [["새벽 2~3시에 깸", "6.1.7"], ["너무 일찍 깸", "6.1.4"]] },
];
