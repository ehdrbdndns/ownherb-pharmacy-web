// 아이 체크 · 보호자 동의 규칙 (티켓 #112) — 화면 · 가짜 구현이 같이 쓰는 순수 함수. 시각은 늘 인자로 받는다.
// 근거(새 기준 N:): 만 14세 미만이면 들어온 경로와 상관없이 보호자 동의 필수 N:1855(v12.84),
// 사용자 결정(2026-12-21): 보호자 휴대폰 문자 동의(링크 10분 · 최대 3번 · 요청 · 기다림 · 거절 N:28186-28230)는 뺐다 — 보호자가 곁에서 동의한다.
//                  아이 길 '만 14세 미만인가요?' → 동의 → 생년월일 N:56973-56990
//                  · 근거 법 개인정보 보호법 제22조의2.
import type { CheckAnswers, CheckTarget } from "../../api/check";
import { ageOf } from "./basic";

/** 보호자 동의가 필요한 나이 (이 나이 미만) */
export const GUARDIAN_AGE = 14;
/**
 * 보호자 동의가 필요한가. 생년월일이 있으면 만 나이로 정하고(생일 당일부터 한 살 더),
 * 아직 없으면 아이 길의 '만 14세 미만인가요?' 답으로 정한다.
 */
export function needsGuardian(a: Pick<CheckAnswers, "birth" | "target" | "under14">, today: string): boolean {
  const age = ageOf(a.birth, today);
  if (age != null) return age < GUARDIAN_AGE;
  return a.target === "kid" && a.under14 === true;
}

/** 아이 길에서 보호자 동의를 생년월일보다 먼저 받나 ('만 14세 미만이에요'라고 답함) */
export const guardianFirst = (a: Pick<CheckAnswers, "target" | "under14">, target: CheckTarget = a.target) => target === "kid" && a.under14 === true;
