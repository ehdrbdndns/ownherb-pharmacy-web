// 원문 견주기(#144)에서 '달라도 되는 것' — 이 표에 없는 차이는 모두 실패다. 통과시키려고 늘리지 않는다.
// 줄마다: why(설계서 #137 '원문과 다른 곳' 항목 또는 결정 번호) · states(이름) · kind · what · orig · ours(정규식 또는 글자 그대로).
// 한 번도 안 쓰인 줄은 전체를 돌릴 때 실패로 친다 — 낡은 허락이 남지 않게.
/** 질문 쓰기 2단계 (결정 14) — 1단계인 ask-2-empty-question-kept는 아니다 */
const ASK2 = /^ask-(big-2|2(-filled|-side)?)$/;
export const ALLOW = [
  { why: "결정 8: '글자 크게 보기'도 켜면 켜진 모양", states: /^me-big/, kind: "색", what: /switch 바탕|^i 바탕/, orig: /#2B4A72|#97A7B9/, ours: /#F2F6F8|#12335C/ },
  { why: "결정 9: 첫 불편의 막대도 점수만큼 켠다", states: /^progress/, kind: "색", what: "i 바탕", orig: "#E2DACB", ours: "#F08A4B" },
  // 결정 5: 원문은 이 손님에게 없는 점검 날(1 · 14일째)까지 물어 6단계, 우리는 서버 일정대로 — 정한 때 질문까지 7단계 · 5단계
  { why: "결정 5: 없는 점검 날을 묻지 않아 단계 수가 다름", states: /^checkin-(first|after-finish)$/, kind: "문구", what: /^[57]$/ },
  { why: "결정 5: 단계 수가 다르니 진행 막대 폭도 다름", states: /^checkin-(first|after-finish)$/, kind: "상자", what: "i 자리", orig: /5\d\.\d×8/, ours: /71\.\d×8/ },
  // 결정 4: 원문에서는 나오지 않는 임신 질문 한 줄 (원문에 없고 우리에게만 있는 것, 그 줄 자리에서만)
  { why: "결정 4: 임신 가능성 질문의 글", states: /^checkin-safety-age-39$/, kind: "문구", what: /^(생리예정일이지났거나임신가능성|이생겼나요\?|예이면바로복용을멈추고한약사에|게연락이가요|아니요|예|아니요예)$/, orig: "없음" },
  { why: "결정 4: 임신 가능성 질문의 [아니요] [예] 단추와 줄 금", states: /^checkin-safety-age-39$/, kind: /^(상자|선)$/, orig: "없음", ours: /^\((16|236\.3|309|316|373),(5[67]\d|59\d|60\d|64\d)/ },
  // 결정 7: 글자 크게에서 한마디를 '…'로 자르지 않고 줄을 바꾼다 (결정 13: 사용자 확정 2026-12-22)
  { why: "결정 13(7): 잘리던 한마디 끝 글자가 보임", states: /^progress-big/, kind: "문구", what: "요", orig: "없음" },
  // 결정 14: 질문 쓰기의 '사진 1장 첨부' 줄(높이 62)을 사진 기능을 만들 때까지 숨긴다 (사용자 결정 2026-12-22). 숫자 '1'은 그 줄의 '1'과 아래 안내 글의 '1'이 짝지어져 나온다
  { why: "결정 14: 숨긴 사진 줄의 글", states: ASK2, kind: "문구", what: /^(사진1?장첨부\(증상·약포장등\)|사진|장첨부\(증상·약포장등\)|1)$/, ours: "없음" },
  { why: "결정 14: 숨긴 사진 줄의 체크 칸 · 줄 금", states: ASK2, kind: "선", what: /^#(2A496E|26456B)$/, orig: /button\.kq-tg\.b8opt|span\.cb/, ours: "없음" },
  { why: "결정 14: 사진 줄의 '1'이 안내 글의 '1'과 짝지어짐", states: /^ask-(big-2|2(-filled)?)$/, kind: /^(글자|색)$/, what: /^'1' (크기|굵기|글자색)$/ },
  { why: "결정 14: 사진 줄의 '1'이 안내 글의 '1'과 짝지어짐", states: /^ask-2(-filled)?$/, kind: "자리", what: "'1' 자리", ours: "-71.9,-17.6" },
  { why: "결정 14: 숨긴 줄만큼 안내 글이 올라옴", states: /^ask-2(-filled|-side)?$/, kind: "자리", ours: "0,-62" },
  { why: "결정 14: 숨긴 줄만큼 짧아져 넘치지 않음", states: /^ask-2-side$/, kind: "스크롤", what: "본문 넘침", ours: "0" },
  // 결정 15: 지금 컨디션 기록 뒤 "한약사도 함께 봐요"만 남긴다 (사용자 결정 2026-12-22)
  { why: "결정 15: 뺀 앞 문장", states: /^condition-done$/, kind: "문구", what: "내경과선끝에'오늘'로붙어요·", ours: "없음" },
  { why: "결정 15: 남은 글이 가운데로", states: /^condition-done$/, kind: "자리", what: "'한약사도함께봐요' 자리", ours: "-98.4,0" },
  // 결정 18: 예약이 없어도 '내 예약' 칸 높이를 예약이 있을 때와 같게 (사용자 결정 2026-12-23) — 74.5 → 122.8, '내 현재 상태'가 그만큼 낮아짐
  { why: "결정 18: 높아진 칸만큼 글이 내려옴", states: /^home-no-booking$/, kind: "자리", ours: /^0,\+(48\.[23]|24\.[12]|32\.[12]|16\.[01])$/ },
  { why: "결정 18: 높아진 칸만큼 상자가 내려옴", states: /^home-no-booking$/, kind: "상자", what: /#173B67|#24526A|^i 자리$|^div 자리$|s6-home-none 자리$|s6-chip 자리$/ },
  // 결정 20: 점검 화면의 다듬은 글은 여기 적지 않는다 — copyback.inpage.js가 재기 직전에 원문 글로 되돌린다
  // 결정 19: 이전 · 다음에 늘 옅은 테두리, 아직 못 누르면 흐린 글자 (사용자 결정 2026-12-23)
  { why: "결정 19: 이전 · 다음의 옅은 테두리", states: /^(ask-(big-)?[12]|checkin-)/, kind: "선", what: "#3D597B", orig: "없음", ours: /button\.s6-foot-(prev|btn)$/ },
  { why: "결정 19: 아래 금도 테두리 색으로", states: /^(ask-(big-)?[12]|checkin-)/, kind: "색", what: /^button\.s6-foot-(prev|btn) 선$/, orig: /^#(2A496E|26456B)$/, ours: "#3D597B" },
  { why: "결정 19: 아직 못 누르는 단추의 흐린 글자", states: /^(ask-(big-)?[12]|checkin-)/, kind: "색", what: /^'(다음|질문보내기|보내기)' 글자색$/, orig: "#B8C7D3", ours: "#8798AB" },
  // 원문은 점을 밝은 청록(#9FCFD8)으로 적어 두고 나중 색 손보기가 바탕과 거의 같은 색으로 덮는다 → '앞에 점이 있어요'라는 글과 맞게 적어 둔 색으로 (원문 버그, 2026-12-28)
  { why: "새 항목 점: 원문이 적어 둔 밝은 색으로", states: /^consents/, kind: "상자", what: "바탕,,, #1C4267", orig: /b\.b8p\d+\.b8p\d+::before$/, ours: "없음" },
  { why: "새 항목 점: 원문이 적어 둔 밝은 색으로", states: /^consents/, kind: "상자", what: "바탕,,, #9FCFD8", orig: "없음", ours: /i\.s6-newdot$/ },
  // 꺼 둔 동안에는 '이 시각으로 와요'가 틀린 말이다 (2026-12-28)
  { why: "알림을 꺼 두면 '켜면 … 와요'", states: /^alarm-off$/, kind: "문구", what: /^(셔서지금은쉬|셨|켜면)$/ },
  { why: "알림을 꺼 두면 '켜면 … 와요'", states: /^alarm-off$/, kind: "자리", what: /다음약부터이시각으로와요|어요·다음/ },
  // 설계서 '원문과 다른 곳' ①: 내 예약의 [상담 전 체크하기]
  { why: "설계서 ① 상담 전 체크 단추 글", states: /^home-(check-|booking-later)/, kind: "문구", what: /^(상담전체크하기|상담전체크이어서하기|✓상담전체크완료)$/, orig: "없음" },
  { why: "설계서 ① 상담 전 체크 단추", states: /^home-(check-(open|going|locked)|booking-later)$/, kind: "상자", what: /^바탕,,, #(1E4574|193F6C)$/, orig: "없음", ours: /×36\) button\.s6-sm/ },
  { why: "설계서 ① 잠긴 까닭 두 줄", states: /^home-check-locked$/, kind: "문구", what: /^(예약확정문자를받은이○○님휴대폰에서앱을연결|하면상담전체크를할수있어요\.)$/, orig: "없음" },
  // 원문 [바꾸기]가 오른쪽 위에 있어 체크는 원문 글 아래 새 줄 — 단추 48 · 완료 글 23.6 · 잠김 까닭까지 91.2만큼 아래 칸이 낮아진다 (2026-12-28)
  { why: "설계서 ① 체크 단추 줄(48)만큼 글이 밀림", states: /^home-(check-(open|going)|booking-later)$/, kind: "자리", ours: /^0,\+(48|32|16)$/ },
  { why: "설계서 ① 체크 완료 줄(23.6)만큼 글이 밀림", states: /^home-check-sent$/, kind: "자리", ours: /^0,\+(23\.6|15\.7|7\.9)$/ },
  { why: "설계서 ① 잠긴 단추 · 까닭(91.2)만큼 글이 밀림", states: /^home-check-locked$/, kind: "자리", ours: /^0,\+(91\.2|60\.8|30\.4)$/ },
  { why: "설계서 ① 체크 줄만큼 상자가 밀림", states: /^home-(check-|booking-later$)/, kind: "상자", what: /#(173B67|24526A|EE7447|35557B)$|^i 자리$|s6-home-booked 자리$|s6-chip 자리$/ },
  // 설계서 '원문과 다른 곳' ②: 오늘이 아닌 예약은 날짜로
  { why: "설계서 ② '오늘' 대신 날짜", states: /^home-booking-later$/, kind: "문구", what: /^(오늘|5:|\/811:3)$/ },
  { why: "설계서 ② 날짜 · 시각 글자의 자리", states: /^home-booking-later$/, kind: "자리", what: "'100' 자리" },
];

/** 원문에 없는 상태 → 가장 가까운 원문 상태와 견주고, 더해진 곳만 ALLOW에 적는다 */
export const NO_TWIN = {
  "home-check-open": { base: "home-default" },
  "home-check-going": { base: "home-default" },
  "home-check-sent": { base: "home-default" },
  "home-check-locked": { base: "home-default" },
  "home-booking-later": { base: "home-default" },
};
/** 원문에 비슷한 모습도 없는 상태 — 견주지 않는다. 까닭을 적는다 (설계서 '원문과 다른 곳' · 규칙) */
export const OURS_ONLY = {
  "consult-no-dosing": "복용법 없음: 원문은 늘 있다고 본다",
  "checkin-timing-no-dosing": "복용법 없음: 원문은 늘 있다고 본다",
  "alarm-first": "처음에 꺼짐 · 기록 없음: 원문은 켜진 채 시작한다",
  "alarm-no-dosing": "복용법 없음: 원문은 늘 있다고 본다",
  "alarm-guardian-new": "보호자 등록: 원문은 묻지 않고 등록한다",
  "alarm-guardian-edit": "보호자 바꾸기 · 지우기: 원문에 없다",
};
/** 그림 견주기에서만 남는 자리 — 위 허락에 딸린 것. box: [x0, y0, x1, y1] */
export const PIXEL = [
  { why: "새 항목 점의 색", states: /^consents/, box: [48, 176, 72, 640], max: 255 },
  { why: "결정 19: 막힌 '다음' 뒤 푸른빛을 뺌", states: /^checkin-(score|second|one|first|after|missed|overall|timing|alerts)/, box: [0, 576, 390, 800], max: 60 },
  { why: "결정 14: 숨긴 사진 줄과 그만큼 올라온 안내 글", states: /^ask-2(-filled|-side)?$/, box: [16, 656, 374, 736], max: 255 },
];
