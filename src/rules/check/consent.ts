// 앱 동의 — 처음 연결 뒤 한 번 받는 동의 필수 3 · 선택 5 (티켓 #109).
// consult-app/src/domain/appConsent.ts를 복사해 고침 — 원본은 고치지 않는다.
// 근거: 동의 설정 화면 N:18606-18610 (제목 · 한 줄 설명 · '여기서 한 번만 받아요'), 자세히 보기 고지 N:27958 부근 · AGREE N:6120.
// 원문과 다른 점: 카카오 · 문자 대신 웹 안 알림 (설계서 #102 — 네이버 · 카카오 없음): '알림 · 카카오 점검 받기' → '알림 · 앱 점검 받기', 광고 보내는 방법 → 앱 알림.
import type { AppConsent, AppConsentInput, AppOptKey, AppReqKey } from "../../api/check";

/** 동의 문구 판 — 기록(AppConsent.ver)에 같이 남긴다. 문구를 바꾸면 판을 올린다 */
export const APP_CONS_VERSION = "v13.15R-2026-12-14";

export const APP_REQ: AppReqKey[] = ["age", "basic", "sens"];
export const APP_OPT: AppOptKey[] = ["noti", "track", "hq", "mkt", "wear"];

/** 건강 앱 연결 기능이 아직 없음 (R4) — 동의해도 지금은 아무것도 받지 않는다 */
export const WEAR_NOT_YET = "지금은 건강 앱을 연결할 수 없어요 · 연결할 수 있게 되면 그때부터 쓰여요";

/** 보관 기간 (원문 값. 원문의 내부 확인 표시는 고객 화면에서 뺐다 — #124 C2, 숫자 · 기간은 그대로) */
const KEEP = { visitYears: 5, notiDays: 90, mktRecheckYears: 2, wearDeleteDays: 90 };

export interface AppConsItem {
  k: AppReqKey | AppOptKey;
  req: boolean;
  t: string;
  /** 제목 아래 한 줄 (동의 설정 화면 N:18608-18609) */
  sub?: string;
  /** 내 정보 '앱 동의' 화면(/me/consent)의 짧은 설명 한 줄 — 선택 항목만. 자세한 것은 '자세히'(rows)에 있다 */
  brief?: string;
  /** 민감정보 → '다른 동의와 따로' */
  sens?: boolean;
  /** 자세히 보기 고지 표: 항목 · 내용 */
  rows: [string, string][];
  /** 동의하지 않으면 */
  no: string;
  law: string;
}

export const APP_CONS: AppConsItem[] = [
  {
    k: "age",
    req: true,
    t: "만 14세 이상입니다",
    law: "개인정보 보호법 제22조의2",
    rows: [
      ["확인하는 것", "앱을 쓰는 분이 만 14세 이상인지"],
      ["왜", "만 14세 미만 아동의 개인정보는 법정대리인(보호자) 동의를 받아야 해요"],
      ["만 14세 미만이면", "보호자 휴대폰으로 앱을 연결하고, 아이 체크 전에 보호자 동의를 따로 받아요"],
      ["보관", "확인 결과만 저장해요"],
    ],
    no: "동의하지 않으면 이 휴대폰으로 본인 앱을 시작할 수 없어요 · 보호자 휴대폰으로 진행해요",
  },
  {
    k: "basic",
    req: true,
    t: "앱 이용 · 개인정보 수집",
    sub: "이름(가린 표시) · 휴대폰 확인 값과 끝 4자리 · 예약 시각 · 연결 기록",
    law: "개인정보 보호법 제15조 제1항 제1호 · 제2항",
    rows: [
      ["수집 항목", "이름(가린 표시), 휴대폰 확인 값과 끝 4자리, 예약 시각, 연결 기록"],
      ["이용 목적", "예약 확인 · 앱 연결, 상담 · 조제, 복약 안내"],
      ["보유 · 이용 기간", `마지막 방문 후 ${KEEP.visitYears}년`],
    ],
    no: "동의하지 않으면 앱을 쓸 수 없어요 · 매장에서 직접 상담은 받을 수 있어요",
  },
  {
    k: "sens",
    req: true,
    sens: true,
    t: "건강 관련 민감정보",
    sub: `상담 전 체크 · 복용 중 점검 답과 복약 기록 · 마지막 상담 후 ${KEEP.visitYears}년`,
    law: "개인정보 보호법 제23조 제1항 제1호 (다른 동의와 따로)",
    rows: [
      ["수집 항목", "건강 정보(민감정보) · 증상, 생활습관, 복용 약, 임신·질환·알레르기, 체질 경향, 상담 전 체크 · 복용 중 점검 답, 복약 기록"],
      ["이용 목적", "한약 상담, 조제 안전 확인"],
      ["보유 · 이용 기간", `마지막 상담 후 ${KEEP.visitYears}년`],
    ],
    no: "동의하지 않으면 맞춤 조제를 할 수 없고 완제품만 안내해요",
  },
  {
    k: "noti",
    req: false,
    t: "알림 · 앱 점검 받기",
    brief: "예약 · 복약 알림과 점검 질문",
    sub: "예약 확정 · 상담 전날 · 복약 시간 · 복용 중 점검 질문 · 경과 리포트",
    law: "개인정보 보호법 제15조 제2항",
    rows: [
      ["이용 항목", "휴대폰 번호, 예약 시각, 복용 시작일 · 복용 기간"],
      ["이용 목적", "예약 확정 · 상담 전날 · 복약 시간 알림, 복용 중 점검 질문, 경과 리포트 보내기"],
      ["보유 · 이용 기간", `복용이 끝나고 ${KEEP.notiDays}일`],
    ],
    no: "동의하지 않아도 상담 · 조제는 그대로예요. 점검 질문은 보내지 않아요",
  },
  {
    k: "track",
    req: false,
    sens: true,
    t: "점검 답을 경과 기록으로 저장",
    brief: "다음 상담 비교에 써요",
    sub: "다음 상담 비교 · 경과 리포트에 써요",
    law: "개인정보 보호법 제15조 제2항 · 제23조 제1항 제1호",
    rows: [
      ["수집 항목", "건강 정보(민감정보) · 복용률, 몸 상태, 고민 변화, 만족도, 한약사에게 한 질문과 답변"],
      ["이용 목적", "다음 상담에서 지난번과 비교, 처방 조정 참고"],
      ["보유 · 이용 기간", `마지막 방문 후 ${KEEP.visitYears}년`],
    ],
    no: "동의하지 않아도 상담 · 조제는 그대로예요. 불편하다고 답하시면 연락드리지만, 그 답은 다음 상담 비교에 쓰지 않아요",
  },
  {
    k: "hq",
    req: false,
    sens: true,
    t: "본사 제공 · 공동 이용",
    brief: "다른 지점과 기록을 이어 봐요",
    sub: "다른 지점에서도 기록을 이어 보고 본사가 안전을 함께 살펴요",
    law: "개인정보 보호법 제17조 제1항 제1호 · 제2항 · 제23조",
    rows: [
      ["제공받는 자", "주식회사 오너브(본사) 및 오너브 가맹 지점"],
      ["제공받는 자의 이용 목적", "다른 지점에서도 내 기록을 이어서 상담, 본사의 이상반응 감시·품질 관리"],
      ["제공 항목", "이름, 휴대폰 번호(암호화 보관), 생년월일, 성별, 상담 전 체크 · 점검 답, 처방·조제 기록 · 건강 정보(민감정보) 포함"],
      ["제공받는 자의 보유 · 이용 기간", `마지막 방문 후 ${KEEP.visitYears}년 · 철회하면 즉시 본사 실명 열람 중단`],
    ],
    no: "동의하지 않아도 이 지점의 상담 · 조제 · 복약 안내는 그대로예요. 본사는 이름·연락처를 지운 통계로만 보고, 다른 지점에서는 기록을 이어 볼 수 없어요",
  },
  {
    k: "mkt",
    req: false,
    t: "광고성 정보 받기",
    brief: "계절 팁 · 신제품 안내",
    sub: `계절 관리 팁 · 신제품 · ${KEEP.mktRecheckYears}년마다 다시 확인`,
    law: "정보통신망법 제50조 · 개인정보 보호법 제22조 제4항 · 시행령 제17조 제3항 제1호",
    rows: [
      ["알림", "재화 · 서비스 홍보와 판매 권유를 위해 연락드릴 수 있어요"],
      ["이용 항목", "이름, 휴대폰 번호, 관심 분야"],
      ["보내는 것", "계절 관리 팁, 신제품, 행사 안내"],
      ["보유 · 이용 기간", `철회할 때까지 · ${KEEP.mktRecheckYears}년마다 수신 의사 다시 확인`],
      ["보내는 방법 · 시간", "앱 알림 · 밤 9시 ~ 아침 8시에는 보내지 않아요"],
    ],
    no: "동의하지 않아도 상담 · 조제 · 복약 알림은 그대로예요. 광고성 메시지만 보내지 않아요",
  },
  {
    k: "wear",
    req: false,
    sens: true,
    t: "워치 · 건강 앱 기록 보내기",
    // 2026-12-14 결정 R4: 동의는 남기되 지금 웹에는 연결 기능이 없음을 밝힌다 (건강 앱 연결은 네이티브 앱 때)
    brief: "지금은 연결할 수 없어요",
    sub: `걸음 · 수면 · 심박 하루 합계 · ${WEAR_NOT_YET}`,
    law: "개인정보 보호법 제15조 제2항 · 제23조 제1항 제1호",
    rows: [
      ["수집 항목", "건강 정보(민감정보) · 걸음 · 수면 · 심박 하루 합계"],
      ["이용 목적", "경과 확인"],
      ["지금", WEAR_NOT_YET],
      ["보유 · 이용 기간", `연결을 끊을 때까지 · 끊으면 ${KEEP.wearDeleteDays}일 뒤 삭제`],
    ],
    no: "동의하지 않아도 상담 · 조제는 그대로예요. 점검 답으로만 경과를 봐요",
  },
];

export const APP_CONS_RETRACT = "앱 '내 정보' · 매장에서 언제든 철회할 수 있어요";
export const APP_CONS_SENS_NOTE = "건강 정보는 민감정보예요 · 다른 동의와 따로 받아요";

/** 아무것도 켜지 않은 동의 입력 */
export function emptyConsent(): AppConsentInput {
  return {
    req: Object.fromEntries(APP_REQ.map((k) => [k, false])) as AppConsentInput["req"],
    opt: Object.fromEntries(APP_OPT.map((k) => [k, false])) as AppConsentInput["opt"],
  };
}

/**
 * 필수를 다 했나 — 셋 모두, 또는 본인이 만 14세 미만이면 '만 14세 이상'(age) 대신 보호자 동의(ageByGuardian) + 나머지 둘.
 * 보호자 동의가 실제로 끝났는지는 서버(가짜 구현 saveConsent)가 확인한다
 */
export const reqDone = (c: Pick<AppConsentInput, "req" | "ageByGuardian"> | AppConsent | null | undefined) =>
  !!c && APP_REQ.every((k) => c.req[k] === true || (k === "age" && c.ageByGuardian === true));

/** 동의 화면에서 받는 필수 항목 — 본인 대상 만 14세 미만(minor)이면 '만 14세 이상입니다'를 빼고 보호자 동의로 대신한다 */
export const reqItems = (minor: boolean) => APP_CONS.filter((c) => c.req && !(minor && c.k === "age"));

/**
 * '필수 항목만 모두 동의' (QA 9): 이미 필수만 켜진 상태면 필수를 끄고, 아니면 필수는 모두 켜고 선택은 모두 끈다.
 * 원문 ap73AgAll(N:18641)은 필수만 뒤집어 '전체 동의' 뒤에 누르면 선택만 남았다 — 이름대로 '필수만'이 되게 고쳤다.
 * reqKeys = 이 화면에서 받는 필수 (만 14세 미만이면 age 빼고 · reqItems)
 */
export const isReqOnly = (v: AppConsentInput, reqKeys: AppReqKey[]) => reqKeys.every((k) => v.req[k]) && APP_OPT.every((k) => !v.opt[k]);
export function toggleReqOnly(v: AppConsentInput, reqKeys: AppReqKey[]): AppConsentInput {
  const on = !isReqOnly(v, reqKeys);
  return {
    ...v,
    req: { ...v.req, ...Object.fromEntries(reqKeys.map((k) => [k, on])) },
    opt: on ? (Object.fromEntries(APP_OPT.map((k) => [k, false])) as AppConsentInput["opt"]) : v.opt,
  };
}

/** 필수를 다 하지 않았을 때 안내 */
export const reqMissText = (minor: boolean) => `필수 항목 ${minor ? "두" : "세"} 가지에 동의해 주세요`;

/** 체크 안 동의 화면 [다음] 막힘 — 남은 필수 동의 수 (원문 ikCan 기본 '필수 동의 n개가 남았어요', 화면 덤프 ik-consent) */
export const reqLeftText = (n: number) => `필수 동의 ${n}개가 남았어요`;

/** 본인 대상 만 14세 미만일 때 '만 14세 이상' 자리에 보이는 글 (#135 보호자 동의가 같은 화면에 있다) */
export const AGE_BY_GUARDIAN_NOTE = "만 14세 미만이라 '만 14세 이상입니다' 확인은 보호자 동의로 대신해요";
