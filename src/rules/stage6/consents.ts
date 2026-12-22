// 동의 내역의 항목과 '저장 전 바꾼 것' 규칙 (티켓 #142). 원문 raw/assignment/v3/ownherb-pharmacy-v13.37R.html
// 항목 AGREE :6289-6299 · 건강 앱 :6966 · 본사 :8371. 글은 화면에 그려진 글이다 (코드의 '문진'은 뒤 스크립트가 '체크'로 바꾼다).
// 통계 활용 · 후기 공개는 원문 화면에 나오지 않아 없다. 1 · 2단계의 앱 동의(rules/check/consent.ts)와는 다른 목록이다 — 잇는 곳은 src/client/courseConsent.ts.
import type { ConsentChanges, ConsentKey, Consents } from "../../api/stage6";

export type { ConsentChanges, ConsentKey, Consents };

export interface ConsentItem {
  key: ConsentKey;
  title: string;
  required?: boolean;
  /** '새로 생김' 표 */
  isNew?: boolean;
  /** '민감정보' 표 */
  sensitive?: boolean;
  /** 표 아래 한 줄 설명 */
  summary?: string;
  /** 자세히: 항목 · 목적 · 보관 · 동의 안 하면 (철회 창에도 쓴다) */
  items: string;
  why: string;
  keep: string;
  off: string;
}

export const CONSENT_ITEMS: readonly ConsentItem[] = [
  { key: "pi", required: true, title: "개인정보 수집·이용", items: "이름, 휴대폰 번호, 생년월일, 성별", why: "예약 확인, 상담, 조제, 복약 안내", keep: "마지막 방문 후 5년 (법정 기준 확인 필요)", off: "상담·조제를 할 수 없어요" },
  { key: "health", required: true, sensitive: true, title: "건강정보(민감정보) 수집·이용", items: "증상, 생활습관, 복용 약, 임신·질환·알레르기, 체질 경향", why: "한약 상담, 조제 안전 확인", keep: "조제기록 보존 기간과 같음 (확인 필요)", off: "맞춤 조제를 할 수 없고 완제품만 안내해요" },
  // 만 14세 미만 아이의 약일 때만 보인다 — consentItemsFor (원문 :6293 cond)
  { key: "guard", required: true, title: "보호자(법정대리인) 동의", items: "자녀의 개인정보·건강정보", why: "만 14세 미만 아동의 정보 처리", keep: "자녀 정보 보관 기간과 같음", off: "자녀 상담·조제를 할 수 없어요" },
  { key: "kakao", isNew: true, title: "카카오 계정 정보 제공", items: "카카오 계정의 이름, 휴대폰 번호, 출생연도 (카카오 → 오너브)", why: "카카오톡 질문 페이지 로그인, 고객 기록 연결", keep: "연결을 끊을 때까지", off: "질문 페이지 대신 문자 링크로 안내해요" },
  { key: "noti", title: "복약 점검 알림톡 받기", items: "처방, 복용 시작일", why: "복용 기간에 맞춘 점검 질문 보내기 (첫 반응·중간·다 드실 즈음·다 드신 뒤)", keep: "복용이 끝나고 90일", off: "점검 질문이 가지 않아요" },
  { key: "track", isNew: true, sensitive: true, title: "점검 응답·질문 기록 저장", items: "복용률, 몸 상태, 고민 변화, 만족도, 한약사에게 한 질문과 답변", why: "다음 상담에서 지난번과 비교, 처방 조정 참고", keep: "마지막 방문 후 5년", off: "불편 응답에는 연락드리지만, 응답을 다음 상담 비교에 쓰지 않아요" },
  { key: "wear", isNew: true, sensitive: true, title: "건강 앱 측정값 연동", items: "수면 시간, 걸음 수, 안정 시 심박, 체중 (휴대폰 건강 앱)", why: "자기 보고 응답을 기계로 잰 값과 함께 보기, 경과 확인", keep: "연결을 끊을 때까지 · 끊으면 90일 뒤 삭제", off: "설문 응답으로만 경과를 봐요" },
  { key: "mkt", isNew: true, title: "광고성 정보 받기 (카카오톡·문자)", items: "이름, 휴대폰 번호, 관심 분야", why: "계절 관리 팁, 신제품, 행사 안내", keep: "철회할 때까지 · 2년마다 수신 의사 다시 확인", off: "광고성 메시지를 보내지 않아요" },
  { key: "hq", isNew: true, sensitive: true, title: "본사 제공·공동 이용", summary: "이름 · 체크 · 처방 기록을 본사와 오너브 지점이 함께 봐요", items: "이름, 휴대폰 번호(암호화 보관), 생년월일, 성별, 체크·점검 응답, 처방·조제 기록", why: "다른 지점에서도 내 기록을 이어서 상담, 본사의 이상반응 감시·품질 관리", keep: "마지막 방문 후 5년 · 철회하면 즉시 본사 실명 열람 중단", off: "본사는 이름·연락처를 지운 통계로만 보고, 다른 지점에서는 기록을 이어 볼 수 없어요" },
];

/** 이 손님에게 보이는 항목 — 보호자 동의가 필요 없는 손님은 guard 값이 없다 */
export const consentItemsFor = (consents: Consents) => CONSENT_ITEMS.filter((x) => x.key !== "guard" || consents.guard !== undefined);

/** 하나 바꾸기. 저장된 값과 같아지면 바꾼 것에서 빠지고, 필수는 바뀌지 않는다 (원문 kqAg :6433 · kqSheet :6434) */
export function changeConsent(saved: Consents, changes: ConsentChanges, key: ConsentKey, on: boolean): ConsentChanges {
  if (CONSENT_ITEMS.find((x) => x.key === key)?.required) return changes;
  const { [key]: _, ...rest } = changes;
  return on === saved[key] ? rest : { ...rest, [key]: on };
}
