// 1단계 고객 휴대폰 첫 화면(소개 · 서랍 3개)의 글 — 원문 문구 그대로 (이슈 #120).
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//   :2950 첫 화면(주소 · 영업시간 · 이런 분들이 찾아요 · 투명하게 공개해요 · 유의사항) · :5443-5447 약재 도감(DEX_TOP · HERB_DEX)
//   :9961-9962 방문 흐름 · 재방문 글 · :15838 '0.1g 단위 정밀 조제' → '약재마다 계량해 확인하는 조제' · :18769 고객 화면 말 바꾸기(사전 문진 → 상담 전 체크)
//   :45159 첫 화면 꼴(약 17분 · 서랍 3개) · :3745 · :4965 전화(031-000-0000, 번호 확정 전)
// 원문과 다른 점: 네이버 · 카카오 · 알림톡 언급만 뺐다. 방문 흐름은 이 앱의 순서(승인 뒤 체크)대로 2 · 3번째 줄을 바꿔 놓고,
//   '약국이 예약을 넣으면'(네이버 예약 넣기)은 GLOSSARY의 '예약 승인'으로 썼다.

export const INTRO_EYEBROW = "한약사 맞춤 상담 · 현대백화점 판교점";
export const INTRO_FIG = { top: ["상담 뒤 약 조제", "조제 끝나면 바로 수령"], big: "약 17", unit: "분" } as const;
export const INTRO_ADDRESS = { text: "경기 성남시 분당구 판교역로146번길 20 현대백화점 판교점", note: "(입점 층 확인 필요)" };
export const INTRO_HOURS = { text: "10:30–20:00", note: "(백화점 영업시간 기준)" };
/** 원문 전화는 번호 확정 전 자리값 — tel 링크도 원문 그대로 0310000000 */
export const INTRO_PHONE = { text: "031-000-0000", note: "(번호 확정 전)", tel: "tel:0310000000" };
export const INTRO_NOTE = "한약사의 한약 상담으로 의료행위(진단·처방)가 아닙니다. 복용하실 분과 함께 오셔야 맞춤 조제가 가능해요.";
export const INTRO_REVISIT = "다시 오셨나요? 재방문도 날짜·시간만 고르면 돼요";
export const INTRO_BOOK = "맞춤 한약 상담 예약";

/** 서랍 ① 이런 분들이 찾아요 */
export const INTRO_USES: [string, string][] = [
  ["이너뷰티", "피부·안색·붓기를 속부터"],
  ["다이어트", "식욕·부기·요요"],
  ["수면·스트레스", "번아웃·새벽 각성"],
];

/** 서랍 ① 오너브 약재 도감 — 원문 DEX_TOP 10가지와 HERB_DEX의 한자 · 한 줄 */
export const INTRO_DEX_LEAD = "한약사가 쓰는 약재를 미리 만나 보세요";
export const INTRO_DEX: { name: string; hanja: string; line: string }[] = [
  { name: "인삼", hanja: "人蔘", line: "기운의 근본을 채우는 뿌리" },
  { name: "당귀", hanja: "當歸", line: "피를 채우고 돌리는 뿌리" },
  { name: "황기", hanja: "黃芪", line: "지친 기운을 끌어올리는" },
  { name: "백출", hanja: "白朮", line: "비위를 든든히 받치는 뿌리" },
  { name: "숙지황", hanja: "熟地黃", line: "검게 익힌 보혈의 뿌리" },
  { name: "감초", hanja: "甘草", line: "약들을 조화시키는 단맛" },
  { name: "천궁", hanja: "川芎", line: "피와 기를 함께 돌리는" },
  { name: "대조", hanja: "大棗", line: "기운을 채우는 붉은 대추" },
  { name: "진피", hanja: "陳皮", line: "막힌 속을 풀어주는 묵은 향" },
  { name: "산약", hanja: "山藥", line: "비·폐·신을 두루 보하는 마" },
];

/** 서랍 ② 투명하게 공개해요 */
export const INTRO_TRUST: [string, string][] = [
  ["면허", "한약사가 직접 상담·조제 (보건복지부 고시 100처방 범위)"],
  ["원료", "모든 원료 NIR·HPLC 성분 검사, 고가 약재는 정품 인증서 보관"],
  ["조제", "약재마다 계량해 확인하는 조제 · 조제 과정을 라운지 창으로 볼 수 있어요"],
  ["기록", "처방·원료·복용 기록을 남기고 다음 상담에 이어가요"],
  ["참고", "눈(홍채) 사진·맥파는 진단이 아니라, 다음 방문 때 변화를 비교하는 컨디션 기록으로만 남겨요"],
];

/** 서랍 ③ 방문 흐름 */
export const INTRO_FLOW: string[] = [
  "예약 · 날짜와 시간만 골라요 (1분)",
  "한약사가 예약을 승인하면 확정 알림",
  "예약자 정보 확인 → 상담 전 체크 (3~5분)",
  "도착 · 매장 태블릿에서 휴대폰 번호로 방문 등록 (1분)",
  "한약사 상담 · 결과 설명 · 동의 · 조제 · 수령",
];

export type IntroDrawerId = "uses" | "trust" | "flow";
export const INTRO_DRAWERS: { id: IntroDrawerId; label: string; title: string }[] = [
  { id: "uses", label: "이런 분들이 찾아요 · 약재 도감", title: "이런 분들이 찾아요" },
  { id: "trust", label: "투명하게 공개해요", title: "투명하게 공개해요" },
  { id: "flow", label: "방문 흐름", title: "방문 흐름" },
];
