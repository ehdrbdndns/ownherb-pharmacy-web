// 보호자 등록 · 바꾸기 · 지우기. 사용자 결정(2026-12-28): 이름 · 관계 · 휴대폰 번호와 손님의 동의를 받는다 (원문은 묻지 않고 '보호자 (등록)'으로 둔다). 문자 인증은 없다.
// 등록한 번호는 다시 보여 주지 않는다 — 바꿀 때 번호 칸을 비워 두면 앞 번호 그대로.
import { useState } from "react";
import type { AlarmGuardian } from "../../../api/stage6";
import { formatPhoneGuardian } from "../../../rules/phone";
import { guardianErrors, type GuardianDraft } from "../../../rules/stage6/alarm";
import { usePhoneInput } from "../../../ui";
import { S6Card, S6Field } from "..";

export function GuardianForm({ guardian, now, onSave, onCancel, onDelete }: { guardian: AlarmGuardian | null; now: Date; onSave: (g: AlarmGuardian) => void; onCancel: () => void; onDelete: () => void }) {
  const [draft, setDraft] = useState<GuardianDraft>({ name: guardian?.name ?? "", relation: guardian?.relation ?? "", phone: "", agree: false });
  const [tried, setTried] = useState(false);
  const set = (d: Partial<GuardianDraft>) => setDraft((old) => ({ ...old, ...d }));
  const phone = usePhoneInput(draft.phone, (digits) => set({ phone: digits }), formatPhoneGuardian);
  const errors = guardianErrors(draft, !!guardian);
  const shown = tried ? errors : {};

  return (
    <S6Card>
      <form
        className="s6-guardian"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (Object.keys(errors).length) return e.currentTarget.querySelectorAll<HTMLElement>("input, [role=checkbox]")[(["name", "relation", "phone", "agree"] as const).findIndex((k) => errors[k])].focus();
          onSave({ name: draft.name.trim(), relation: draft.relation.trim(), phone: draft.phone || guardian!.phone, agreedAt: now.toISOString() });
        }}
      >
        <h2 className="s6-label">{guardian ? "보호자 바꾸기" : "보호자 등록"}</h2>
        <S6Field label="이름" value={draft.name} maxLength={20} autoComplete="off" error={shown.name} onChange={(e) => set({ name: e.target.value })} />
        <S6Field label="관계" placeholder="예: 딸" value={draft.relation} maxLength={10} autoComplete="off" error={shown.relation} onChange={(e) => set({ relation: e.target.value })} />
        <S6Field label="휴대폰 번호" placeholder={guardian ? "바꿀 때만 넣어 주세요" : "010-0000-0000"} type="tel" inputMode="numeric" autoComplete="off" error={shown.phone} {...phone} />
        <div>
          <button type="button" role="checkbox" aria-checked={draft.agree} className="s6-guardian-agree" onClick={() => set({ agree: !draft.agree })}>
            <span className="s6-guardian-box" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5 9-10" />
              </svg>
            </span>
            <span>보호자께 제 복용 시간을 알리는 데 동의해요</span>
          </button>
          {shown.agree && (
            <p className="s6-guardian-error" role="alert">
              {shown.agree}
            </p>
          )}
        </div>
        <button type="submit" className="s6-alarm-done">
          {guardian ? "바꾸기" : "등록하기"}
        </button>
        <div className="s6-guardian-more">
          {guardian && (
            <button type="button" onClick={onDelete}>
              보호자 지우기
            </button>
          )}
          <button type="button" onClick={onCancel}>
            취소
          </button>
        </div>
      </form>
    </S6Card>
  );
}
