// 아이 체크 · 보호자 동의 (티켓 #112 → #135 동의 화면 안으로 합침, 원문 :28270-28274). 동의 화면(ConsentScreen)이 두 조각을 끼운다:
//   '전체 동의' 아래 보호자 동의 칸(GuardianBlock) · 필수 목록 안 [필수] 보호자(법정대리인) 동의(GuardianItem).
// 원문: '만 14세 미만인가요?'는 대상 화면 안 (#130, WhoScreen) · [필수] 보호자 동의 N:28164.
// 사용자 결정(2026-12-21): 원문의 보호자 동의 방법 2가지 중 '보호자 없이 왔어요 → 보호자 휴대폰으로 동의 요청'(요청 · 기다림 · 다시 보내기 · 번호 바꾸기 · 거절,
//   N:28186-28230)은 뺐다 — 문자는 서버가 보내야 해서 API가 늘어난다. 보호자가 곁에서 직접 누른다.
import { useState } from "react";
import { errorMessage } from "../../api/errors";
import type { GuardianConsent } from "../../api/types";
import { Checkbox } from "../../ui";
import type { ScreenProps } from "./screens";
import "./guardian.css";

/** 보호자 동의 저장 — 누르는 동안 막고, 끝나면 다시 불러온다 */
export function useGuardianRun(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (f: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await f();
      after?.();
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
export type GuardianRun = ReturnType<typeof useGuardianRun>;

/**
 * [필수] 보호자(법정대리인) 동의 — 동의 화면 필수 목록 안 한 줄 (원문 동의 항목 guard :28164, #135 보호자 동의를 동의 화면 안으로 :28274).
 * 보호자가 함께 있으면 보호자가 직접 누른다
 */
export function GuardianItem({
  guardian,
  guardianRun,
  checked,
  onToggle,
}: {
  guardian: GuardianConsent;
  guardianRun: GuardianRun;
  /** 화면에서 켰나 (저장 전 포함) */
  checked: boolean;
  /** 사용자 결정(2026-12-21): 누를 때는 화면에서만 켜고 끈다 — 서버 저장은 [다음]에서 (원문 ikCs :3139도 켰다 껐다) */
  onToggle: (on: boolean) => void;
}) {
  const agreed = guardian.state === "agreed";
  return (
    <li className="check-consent-item guardian-item">
      <Checkbox
        label={GUARD_ITEM.t}
        description={GUARD_ITEM.d}
        checked={checked}
        disabled={guardianRun.busy || agreed}
        onChange={() => {
          onToggle(!checked);
        }}
      />
      {/* 원문은 [보기]로 여는 내용 (:3115 ikView) — 동의 화면의 '자세히 보기'와 같은 모양 */}
      <details className="check-detail">
        <summary>자세히 보기 · {GUARD_ITEM.t}</summary>
        <ul className="guardian-terms">
          {GUARD_ITEM.body.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/**
 * 보호자 동의 칸 (원문 guardHTML :28186-28216 자리) — 동의 화면 '전체 동의' 아래 (원문 ikMain :28270-28274).
 * 원문의 방법 고르기는 '보호자가 함께 있어요' 하나만 남아 고르지 않고 안내만 한다 (사용자 결정 2026-12-21)
 */
export function GuardianBlock({ facts, guardianRun }: Pick<ScreenProps, "facts"> & { guardianRun: GuardianRun }) {
  return (
    <div className="guardian">
      <div className="check-q guardian-how">
        <p className="check-q-legend">
          보호자 동의 <small>{facts.age != null ? `만 ${facts.age}세 · 만 14세 미만` : "만 14세 미만"}</small>
        </p>
        <p className="check-note">
          위 <b>{GUARD_ITEM.t}</b>를 보호자가 직접 눌러 주세요. 보호자 없이 왔다면 보호자와 함께 다시 해 주세요.
        </p>
      </div>
      {guardianRun.error && (
        <p className="booking-error" role="alert">
          {guardianRun.error}
        </p>
      )}
    </div>
  );
}

/** 원문 동의 항목 guard (v12.84 덮어쓰기 :28164) */
const GUARD_ITEM = {
  t: "[필수] 보호자(법정대리인) 동의",
  d: "만 14세 미만 · 보호자가 동의해야 상담을 이어 가요",
  body: [
    "만 14세 미만 아동의 개인정보는 법정대리인(보호자) 동의가 필요해요 (개인정보 보호법 제22조의2).",
    "보호자가 곁에서 여기서 직접 체크해요.",
    "생년월일은 나이 확인에만 써요.",
  ],
};
