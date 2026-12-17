// 아이 체크 · 보호자 동의 화면 (티켓 #112). 틀(제목 · 진행 · 이전 / 다음)은 CheckPage가 그린다.
// 원문: '만 14세 미만인가요?' N:56973 · 보호자 동의 방법 2가지 · 요청 → 기다림 → 완료 · 다시 보내기 · 번호 바꾸기 N:28186-28230.
// 실제 문자 발송 · 보호자 링크 페이지는 서버 몫 — 여기는 요청 · 기다림 · 완료만. 시연에서는 시연 페이지 '보호자 동의함'이 보호자 대신 누른다.
import { useEffect, useState } from "react";
import { useApi } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { GuardianConsent, GuardianHow } from "../../api/types";
import { GUARDIAN_LINK_MIN, GUARDIAN_MAX_SEND, canResend, guardianInputError } from "../../rules/check/guardian";
import { formatPhoneGuardian, phoneDigits } from "../../rules/phone";
import { kstTime } from "../../rules/date";
import { Button, Notice, TextField, usePhoneInput } from "../../ui";
import { Choice, type ScreenProps } from "./screens";
import "./guardian.css";

/** '아이가 만 14세 미만인가요?' (아이 대상만) */
export function KidAgeScreen({ answers, onChange }: ScreenProps) {
  return (
    <div className="check-body check-rows">
      <Choice selected={answers.under14 === true} onPick={() => onChange({ ...answers, under14: true })} title="예 · 만 14세 미만" desc="다음 화면에서 보호자 동의를 받아요" />
      <Choice selected={answers.under14 === false} onPick={() => onChange({ ...answers, under14: false })} title="아니요 · 만 14세 이상" />
    </div>
  );
}

/** 기다리는 동안 몇 초마다 다시 불러온다 (보호자가 휴대폰에서 동의하면 저절로 '완료'로) */
const POLL_MS = 5000;

export function GuardianScreen({ facts, guardian, reload }: Pick<ScreenProps, "facts"> & { guardian: GuardianConsent; reload: () => Promise<void> }) {
  const api = useApi();
  const [how, setHow] = useState<GuardianHow | null>(guardian.how ?? (facts.target === "kid" ? "here" : null));
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(guardian.name ?? "");
  /** 번호는 숫자만 든다. 칸에는 '-'를 넣어 보인다 (#129) */
  const [phone, setPhone] = useState(phoneDigits(guardian.phone));
  const phoneInput = usePhoneInput(phone, setPhone, formatPhoneGuardian);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const waiting = guardian.state === "waiting";

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(t);
  }, [waiting, reload]);

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await f();
      setEditing(false);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (guardian.state === "agreed")
    return (
      <div className="check-body">
        <Notice tone="ok" title="보호자 동의 완료">
          <p>
            {guardian.how === "phone"
              ? `${guardian.name} 님 휴대폰 · ${kstTime(guardian.agreedAt!)} · 보호자에게 완료 문자를 보냈어요`
              : `보호자가 함께 동의 · ${kstTime(guardian.agreedAt!)}`}
          </p>
        </Notice>
      </div>
    );

  const sent = (guardian.state === "waiting" || guardian.state === "expired") && how === "phone" && !editing;
  const inputErr = guardianInputError(name, phone);

  return (
    <div className="check-body guardian">
      <fieldset className="check-q">
        <legend className="check-q-legend">보호자 동의 방법</legend>
        <div className="check-rows">
          <Choice selected={how === "here"} onPick={() => setHow("here")} title="보호자가 함께 있어요" desc="보호자가 이 화면에서 직접 동의" />
          <Choice selected={how === "phone"} onPick={() => setHow("phone")} title="보호자 없이 하고 있어요" desc="보호자 휴대폰으로 동의 요청" />
        </div>
      </fieldset>

      {how === "here" && (
        <div className="guardian-here">
          <p className="check-note">아래 내용을 보호자가 읽고 직접 눌러 주세요.</p>
          <GuardianTerms />
          <Button variant="secondary" block disabled={busy} onClick={() => run(() => api.check.agreeGuardianHere())}>
            보호자로서 동의해요
          </Button>
        </div>
      )}

      {how === "phone" && !sent && (
        <div className="guardian-form ui-stack">
          <TextField label="보호자 이름" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField
            label="보호자 휴대폰 번호"
            hint="예: 010-1234-5678"
            inputMode="numeric"
            autoComplete="off"
            {...phoneInput}
          />
          <p className="check-note">동의 전에는 보호자 이름 · 휴대폰 번호만 받아요. 링크는 {GUARDIAN_LINK_MIN}분 동안 열려요.</p>
          <Button variant="secondary" block disabled={busy || !!inputErr} onClick={() => run(() => api.check.requestGuardian({ name, phone }))}>
            보호자 휴대폰으로 동의 요청 보내기
          </Button>
        </div>
      )}

      {sent && (
        <div className="guardian-wait ui-stack">
          {guardian.state === "waiting" ? (
            <Notice tone="info" title="보호자 동의를 기다리는 중이에요">
              <p>
                {guardian.name} 님 · {formatPhoneGuardian(guardian.phone)}
              </p>
              <p>
                {kstTime(guardian.sentAt!)} 보냄 · {kstTime(guardian.expiresAt!)}까지 · {GUARDIAN_MAX_SEND}번 중 {guardian.sentCount}번
              </p>
              <p>보호자가 동의하면 여기서 이어서 해요.</p>
            </Notice>
          ) : (
            <Notice tone="warn" title={`링크가 닫혔어요 (${GUARDIAN_LINK_MIN}분이 지났어요)`}>
              <p>
                {guardian.name} 님 · {formatPhoneGuardian(guardian.phone)} · {GUARDIAN_MAX_SEND}번 중 {guardian.sentCount}번
              </p>
              <p>다시 보내면 새 링크가 {GUARDIAN_LINK_MIN}분 동안 열려요.</p>
            </Notice>
          )}
          <div className="ui-row guardian-actions">
            <Button variant="secondary" disabled={busy || !canResend(guardian)} onClick={() => run(() => api.check.resendGuardian())}>
              다시 보내기
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setEditing(true)}>
              번호 바꾸기
            </Button>
          </div>
          {guardian.sentCount >= GUARDIAN_MAX_SEND && (
            <p className="check-note" role="status">
              {GUARDIAN_MAX_SEND}번 보냈어요 · 그래도 답이 없으면 보호자와 함께 다시 해 주세요
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="booking-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** 보호자에게 보이는 동의 내용 (원문 보호자 링크 페이지 N:28212 그대로) */
function GuardianTerms() {
  return (
    <ul className="guardian-terms">
      <li>개인정보: 이름 · 휴대폰 번호 · 생년월일 · 성별</li>
      <li>건강정보(민감정보): 증상 · 생활습관 · 복용 약 · 질환 · 알레르기</li>
      <li>목적: 한약 상담 · 조제 안전 확인 · 복약 안내</li>
      <li>보관: 마지막 방문 후 5년</li>
      <li>동의하지 않으면 상담 · 조제를 할 수 없어요.</li>
    </ul>
  );
}
