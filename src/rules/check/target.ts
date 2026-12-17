// 체크 대상 고르기 '누가 상담받으세요?' (#130) — 화면 · 순서 규칙이 같이 쓰는 문구 · 검사. 시각은 늘 인자로 받는다.
// 원문(raw/assignment/v3/ownherb-pharmacy-v13.15R.html)에서 고객 앱(알림톡 링크로 연 체크 = isLink)에 마지막으로 남는 것:
//   제목 · 도움말 :24067 (v12.18, '왜 묻나요?'는 휴대폰에서 숨김 :31206) · 카드 셋 :24100-24103 + 셋째 카드 앱 문구 :24083
//   · 아이 칸 :24096-24098 · 아이 확정 줄 + [취소] :24099 · 다른 분 칸 :24087-24091 (번호 꼴 ph3 :24050)
//   · 칸 안 단추를 아래 [다음] 자리로 합침 + 그 안내 :35040-35053 (G-ik2, 칸은 고른 카드 바로 아래 :35035-35037 · 아이콘 :35017-35033)
//   · 아이 확정 뒤 '아이가 만 14세 미만인가요?'를 같은 화면에 붙임 :56990 · :57002 · :57026 · 다른 분에게 보낸 뒤 화면 :23952-23957
import type { CheckAnswers, CheckTarget } from "../../api/check";
import { goalsFor } from "./goals";

export const WHO_TITLE = "누가 상담받으세요?";
export const WHO_LEAD = "상담받으실 분이 직접 와서, 그분 입장에서 답해요.";

/** 카드 셋 (원문 :24100-24103 · 앱 길 셋째 카드 :24083) */
export const WHO_CARDS: { key: CheckTarget; title: string; desc: string }[] = [
  { key: "self", title: "본인", desc: "상담받을 사람이 저예요" },
  { key: "kid", title: "휴대폰 없는 아이예요", desc: "보호자와 함께 와요 · 보호자 번호로 진행해요" },
  { key: "other", title: "다른 분이 방문할 거예요", desc: "가족 · 지인이 상담받아요 · 그분 휴대폰으로 사전 체크를 보내 드려요" },
];

/** 칸 안 단추 글 → 아래 [다음] 자리 글 (원문 :24091 · :24098, G-ik2 :35049) */
export const KID_START = "아이 이름으로 시작하기";
export const OTHER_SEND = "사전 체크 전달하기";

/** 아이 이름 검사 — 2자 이상 (원문 :24125 · G-ik2 :35050). 통과면 null */
export const kidNameError = (name: string) => (name.trim().length >= 2 ? null : "아이 이름을 넣어 주세요");

/** 다른 분 번호 잣대 (원문 :23984 · :35050) — 숫자만 */
export const otherPhoneOk = (digits: string) => /^01\d{8,9}$/.test(digits);

/** 다른 분 이름 · 번호 검사 — 이름 2자 이상 · 번호 /^01\d{8,9}$/, 안내는 G-ik2 :35052. 통과면 null */
export const otherInputError = (name: string, digits: string) =>
  name.trim().length >= 2 && otherPhoneOk(digits) ? null : "이름과 휴대폰 번호(010으로 시작)를 넣어 주세요";

/** 아이 확정 뒤 '만 14세 미만인가요?' (원문 :56990) */
export const U14 = { q: "아이가 만 14세 미만인가요?", sub: "생년월일은 보호자 동의를 받은 뒤에 넣어요", yes: "예 · 만 14세 미만", no: "아니요" } as const;

/** 분야를 거를 때 쓰는 어른 나이 — 원문은 대상의 연령대 가운데 해(medianYear :3505, 19~54세)로 거른다. 우리는 그 가운데 값 36세로 (판단) */
const ADULT_MEDIAN_AGE = 36;

/**
 * 대상을 바꿀 때 되돌리는 칸 — 원문 relDefaults :3129를 따른다: 생년월일 · 키 · 몸무게를 지우고, 본인이 아니면 성별도 지우고,
 * 분야는 맞지 않는 것만 뺀다(아이는 '아이' 분야). 몸 그림 · 갈래 · 생활 답 · 자리는 그대로.
 * 원문에 없는 '만 14세 미만' 답도 지운다 (#130 버그 — 앞 대상의 아이 답이 남지 않게). 보호자 요청 · 동의는 서버가 지운다(booking.changeTarget)
 */
export function forTarget(a: CheckAnswers, target: CheckTarget): CheckAnswers {
  const sex = target === "self" ? a.sex : null;
  const goal = target === "kid" ? "아이" : a.goal && goalsFor(ADULT_MEDIAN_AGE, sex).includes(a.goal) ? a.goal : null;
  const { under14: _u, ...rest } = a;
  return { ...rest, target, birth: "", sex, height: null, weight: null, goal };
}
