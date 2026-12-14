// 아이 체크 · 보호자 동의 규칙 (티켓 #112) — 화면 · 가짜 구현이 같이 쓰는 순수 함수. 시각은 늘 인자로 받는다.
// 근거(새 기준 N:): 만 14세 미만이면 들어온 경로와 상관없이 보호자 동의 필수 · 링크 10분 · 최대 3번(제안값) N:1855(v12.84),
//                  요청 · 기다림 · 다시 보내기 · 번호 바꾸기 화면 N:28186-28230, 아이 길 '만 14세 미만인가요?' → 동의 → 생년월일 N:56973-56990
//                  · 근거 법 개인정보 보호법 제22조의2.
import type { CheckAnswers, CheckTarget } from "../../api/check";
import type { GuardianConsent } from "../../api/guardian";
import { ageOf } from "./basic";

/** 보호자 동의가 필요한 나이 (이 나이 미만) */
export const GUARDIAN_AGE = 14;
/** 동의 링크가 열려 있는 시간 (분) */
export const GUARDIAN_LINK_MIN = 10;
/** 요청 문자를 보낼 수 있는 횟수 (처음 1번 + 다시 보내기 2번) */
export const GUARDIAN_MAX_SEND = 3;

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

/** 보호자 이름 · 휴대폰 검사 (요청 보내기 전). 통과면 null */
export function guardianInputError(name: string, phone: string): string | null {
  if (name.trim().length < 2) return "보호자 이름을 2자 이상 넣어 주세요";
  if (!/^01\d{8,9}$/.test(phone.replace(/\D/g, ""))) return "보호자 휴대폰 번호를 다시 확인해 주세요";
  return null;
}

/** 휴대폰 표시 010-1234-5678 (넣는 중에도 같은 꼴 — 원문 phFmt N:28189) */
export const phoneText = (p: string) => {
  const d = p.replace(/\D/g, "").slice(0, 11);
  return d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
};

/** ISO 시각 → 한국 시각 'HH:MM' */
export const kstTime = (iso: string) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(11, 16);

/** 다시 보낼 수 있나 */
export const canResend = (g: GuardianConsent) => (g.state === "waiting" || g.state === "expired") && g.sentCount < GUARDIAN_MAX_SEND;
