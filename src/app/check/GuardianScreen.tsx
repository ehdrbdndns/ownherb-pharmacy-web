// 아이 체크 · 보호자 동의 (티켓 #112 → #135 동의 화면 안으로 합침, 원문 :28270-28274). 동의 화면(ConsentScreen)이 두 조각을 끼운다:
//   '전체 동의' 아래 보호자 동의 방법 칸(GuardianHowBlock) · 필수 목록 안 [필수] 보호자(법정대리인) 동의(GuardianItem).
// 원문: '만 14세 미만인가요?'는 대상 화면 안 (#130, WhoScreen) · [필수] 보호자 동의 N:28164 · 보호자 동의 방법 2가지 · 요청 → 기다림 → 완료 · 다시 보내기 · 번호 바꾸기 N:28186-28230.
// 실제 문자 발송 · 보호자 링크 페이지는 서버 몫 — 여기는 요청 · 기다림 · 완료만. 시연에서는 시연 페이지 '보호자 동의함'이 보호자 대신 누른다.
import { useEffect, useState } from "react";
import { useApi } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { GuardianConsent, GuardianHow } from "../../api/types";
import {
  GUARDIAN_LINK_MIN,
  GUARDIAN_MAX_SEND,
  GUARDIAN_SAME_PHONE,
  canResend,
  guardianInputError,
} from "../../rules/check/guardian";
import { formatPhoneGuardian, phoneDigits } from "../../rules/phone";
import { kstTime } from "../../rules/date";
import { Button, Checkbox, Notice, TextField, usePhoneInput } from "../../ui";
import { Choice, type ScreenProps } from "./screens";
import "./guardian.css";

/** 기다리는 동안 몇 초마다 다시 불러온다 (보호자가 휴대폰에서 동의하면 저절로 '완료'로) */
const POLL_MS = 5000;

/** 보호자 동의 요청 · 다시 보내기 등 — 누르는 동안 막고, 끝나면 다시 불러온다 */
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
  setHow,
  guardianRun,
  checked,
  onToggle,
}: {
  guardian: GuardianConsent;
  setHow: (h: GuardianHow) => void;
  guardianRun: GuardianRun;
  /** 화면에서 켰나 (저장 전 포함) */
  checked: boolean;
  /** 사용자 결정(2026-12-21): 누를 때는 화면에서만 켜고 끈다 — 서버 저장은 [다음]에서 (원문 ikCs :3139도 켰다 껐다) */
  onToggle: (on: boolean) => void;
}) {
  const agreed = guardian.state === "agreed";
  const refused = guardian.state === "refused";
  return (
    <li className="check-consent-item guardian-item">
      <Checkbox
        label={GUARD_ITEM.t}
        description={GUARD_ITEM.d}
        checked={checked}
        disabled={guardianRun.busy || agreed || refused}
        onChange={() => {
          setHow("here");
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
 * 보호자 동의 방법 칸 (원문 guardHTML :28186-28216) — 동의 화면 '전체 동의' 아래 (원문 ikMain :28270-28274).
 * own = 연결한 휴대폰 — 보호자 번호가 같으면 막는다 (#130)
 */
export function GuardianHowBlock({
  facts,
  guardian,
  reload,
  own,
  how,
  setHow,
  guardianRun,
  onRestart,
}: Pick<ScreenProps, "facts"> & {
  guardian: GuardianConsent;
  reload: () => Promise<void>;
  own?: string;
  how: GuardianHow | null;
  setHow: (h: GuardianHow) => void;
  guardianRun: GuardianRun;
  /** 보호자가 동의하지 않은 뒤 [처음 화면으로] (원문 ikReset :28205) */
  onRestart: () => void;
}) {
  const api = useApi();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(guardian.name ?? "");
  /** 번호는 숫자만 든다. 칸에는 '-'를 넣어 보인다 (#129) */
  const [phone, setPhone] = useState(phoneDigits(guardian.phone));
  const phoneInput = usePhoneInput(phone, setPhone, formatPhoneGuardian);
  const waiting = guardian.state === "waiting";

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(t);
  }, [waiting, reload]);

  const run = (f: () => Promise<unknown>) =>
    guardianRun.run(f, () => setEditing(false));
  const agreed = guardian.state === "agreed";
  const refused = guardian.state === "refused";
  const sent =
    (guardian.state === "waiting" || guardian.state === "expired") &&
    how === "phone" &&
    !editing;
  const inputErr = guardianInputError(name, phone, own);
  const sendLine = () =>
    `${guardian.name} 님 · ${formatPhoneGuardian(guardian.phone)} · ${kstTime(guardian.sentAt!)} 보냄`;
  const nth = `${guardian.sentCount}/${GUARDIAN_MAX_SEND}번째`;

  return (
    <div className="guardian">
      {/* 거절 뒤에는 방법을 바꿔 다시 동의할 수 없다 — 처음 화면으로만 (원문 g184 'no' :28205). 나이 표시와 함께 숨김 (버그 고침, 원문은 남음) */}
      {!refused && (
        <fieldset className="check-q guardian-how">
          <legend className="check-q-legend">
            보호자 동의 방법{" "}
            <small>
              {facts.age != null
                ? `만 ${facts.age}세 · 만 14세 미만`
                : "만 14세 미만"}
            </small>
          </legend>
          <div className="check-rows">
            <Choice
              selected={how === "here"}
              onPick={() => setHow("here")}
              title="보호자가 함께 있어요"
              desc="보호자가 여기서 직접 체크"
            />
            <Choice
              selected={how === "phone"}
              onPick={() => setHow("phone")}
              title="보호자 없이 왔어요"
              desc="보호자 휴대폰으로 동의 요청"
            />
          </div>
        </fieldset>
      )}

      {refused && (
        // 원문 g184-w no (:28205) — 문진을 멈춘다
        <div className="guardian-wait ui-stack">
          <Notice tone="warn" title="보호자가 동의하지 않았어요">
            <p>
              문진을 여기서 마쳐요 · 입력한 생년월일 · 보호자 연락처는 지웠어요
            </p>
          </Notice>
          <Button
            variant="secondary"
            block
            disabled={guardianRun.busy}
            onClick={onRestart}
          >
            처음 화면으로
          </Button>
        </div>
      )}

      {!refused && how === "here" && (
        <p className="check-note">
          위 <b>{GUARD_ITEM.t}</b>를 보호자가 직접 눌러 주세요.
        </p>
      )}

      {how === "phone" && agreed && guardian.how === "phone" && (
        <Notice tone="ok" title="✓ 보호자 동의 완료">
          <p>
            {guardian.name} 님 휴대폰 · {kstTime(guardian.agreedAt!)} · 완료
            문자를 보냈어요
          </p>
        </Notice>
      )}

      {how === "phone" && !agreed && !refused && !sent && (
        <div className="guardian-form ui-stack">
          <TextField
            label="보호자 이름"
            placeholder="예: 김보호"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="보호자 휴대폰 번호"
            placeholder="010-1234-5678"
            inputMode="numeric"
            autoComplete="off"
            error={inputErr === GUARDIAN_SAME_PHONE ? inputErr : undefined}
            {...phoneInput}
          />
          <p className="check-note">
            동의 전에는 보호자 이름 · 휴대폰 번호만 받아요. 링크는{" "}
            {GUARDIAN_LINK_MIN}분 동안 열려요.
          </p>
          <Button
            variant="secondary"
            block
            disabled={guardianRun.busy || !!inputErr}
            onClick={() =>
              run(() => api.check.requestGuardian({ name, phone }))
            }
          >
            보호자 휴대폰으로 동의 요청 보내기
          </Button>
        </div>
      )}

      {sent && (
        <div className="guardian-wait ui-stack">
          {guardian.state === "waiting" ? (
            <Notice tone="info" title="보호자 동의를 기다리는 중이에요">
              <p>
                {sendLine()} · {GUARDIAN_LINK_MIN}분 유효 · {nth}
              </p>
            </Notice>
          ) : (
            // 원문에 없는 상태 — 링크 10분이 지나 서버가 닫음 (#112)
            <Notice
              tone="warn"
              title={`링크가 닫혔어요 (${GUARDIAN_LINK_MIN}분이 지났어요)`}
            >
              <p>
                {sendLine()} · {nth}
              </p>
              <p>다시 보내면 새 링크가 {GUARDIAN_LINK_MIN}분 동안 열려요.</p>
            </Notice>
          )}
          <div className="ui-row guardian-actions">
            <Button
              variant="secondary"
              disabled={guardianRun.busy || !canResend(guardian)}
              onClick={() => run(() => api.check.resendGuardian())}
            >
              다시 보내기
            </Button>
            <Button
              variant="secondary"
              disabled={guardianRun.busy}
              onClick={() => setEditing(true)}
            >
              번호 바꾸기
            </Button>
          </div>
          {guardian.sentCount >= GUARDIAN_MAX_SEND && (
            <p className="check-note" role="status">
              {GUARDIAN_MAX_SEND}번 보냈어요 · 그래도 답이 없으면 “보호자와 함께
              다시 와 주세요”
            </p>
          )}
        </div>
      )}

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
    "보호자가 함께 있으면 여기서 체크하고, 없으면 보호자 휴대폰으로 동의 요청을 보내요.",
    "동의 전에는 보호자 이름 · 휴대폰 번호만 받아요. 생년월일은 나이 확인에만 써요.",
  ],
};
