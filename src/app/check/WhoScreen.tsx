// 체크 맨 앞 '누가 상담받으세요?' (#130). 틀(제목 · 진행 · 이전 / 다음)은 CheckPage가 그린다.
// 원문 고객 앱 마지막 모양(규칙 · 문구 근거는 src/rules/check/target.ts 머리 주석):
//   카드 셋(아이콘 · 제목 · 설명), 고른 카드 바로 아래 입력 칸, 칸 안 단추는 아래 [다음] 자리로 합침(이 파일의 useWho가 [다음]을 바꾼다),
//   아이 확정 줄 + [취소] · '아이가 만 14세 미만인가요?', 다른 분에게 보낸 뒤 화면.
// 고른 대상은 예약에 올린다 — booking.changeTarget (본인 · 아이 · 다른 분). 대상이 바뀌면 답을 새로 시작한다(forTarget).
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useApi } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { Booking, CheckAnswers, CheckTarget } from "../../api/types";
import { maskName } from "../../rules/link";
import { formatPhoneOther, maskPhone } from "../../rules/phone";
import { askU14, type Facts } from "../../rules/check/order";
import { KID_START, OTHER_SEND, U14, WHO_CARDS, forTarget, kidNameError, otherInputError } from "../../rules/check/target";
import { Chip, TextField, usePhoneInput } from "../../ui";
import "./who.css";

/** 연결한 이름 · 휴대폰 (아이 대상이면 보호자) */
export type Me = { name: string; phone: string };

/** 지금 예약 (대상 · 이름 · 보호자 · 시각) */
export type WhoBooking = Pick<Booking, "id" | "time" | "name" | "phone" | "guardianName" | "target"> & { date?: string };

/** 원문 아이콘 (G-ik2 :35017-35022, 선 1.8 · 28px) */
const ICON: Record<CheckTarget, ReactNode> = {
  self: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" />
    </>
  ),
  kid: (
    <>
      <circle cx="8.5" cy="7.5" r="3" />
      <path d="M2.5 19.5c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="18" cy="12.5" r="2.2" />
      <path d="M15 20c0-2.3 1.3-4.2 3-4.2s3 1.9 3 4.2" />
    </>
  ),
  other: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6 1.4 0 2.6.4 3.6 1.1" />
      <path d="M14.5 17.5h7M18.5 13.5l4 4-4 4" />
    </>
  ),
};

/** 아래 [다음] 자리를 칸 안 단추로 바꿀 때 (G-ik2 :35040-35053) */
export interface WhoFoot {
  label: string;
  disabled: boolean;
  hint: string | null;
  onNext: () => void;
}

interface Args {
  facts: Facts;
  answers: CheckAnswers;
  setAnswers: (a: CheckAnswers) => void;
  booking: WhoBooking;
  me: Me;
  /** 예약 · 보호자 동의를 다시 불러온다 */
  reload: () => Promise<void>;
  /** 다른 분에게 보냈다 — 예약이 '다른 분'으로 바뀐 뒤 (다시 불러오면 보낸 뒤 화면) */
  onHandoff: () => Promise<void>;
  setError: (e: string) => void;
  /** 잠깐 보이는 알림 (원문 toast) */
  notify: (msg: string) => void;
}

/** 대상 화면의 상태 · 동작. body = 본문, foot = 아래 [다음] 자리 바꾸기(칸이 열렸을 때만) */
export function useWho({ facts, answers, setAnswers, booking, me, reload, onHandoff, setError, notify }: Args): {
  body: ReactNode;
  foot: WhoFoot | null;
  /** 분야 화면 '아이 성장 상담이 필요하신가요?'에서 왔다 — 아이 이름 칸을 열고, 바꾼 뒤 원문 알림 :3151 */
  openKidFromGrowth: () => void;
} {
  const api = useApi();
  /** 열린 칸: 아이 이름 · 다른 분 이름 · 번호 (원문 kidOpen118 · other117) */
  const [open, setOpen] = useState<"kid" | "other" | null>(null);
  const [kidName, setKidName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [otherPhone, setOtherPhone] = useState("");
  const phoneInput = usePhoneInput(otherPhone, setOtherPhone, formatPhoneOther);
  const [busy, setBusy] = useState(false);
  const [fromGrowth, setFromGrowth] = useState(false);
  const target = answers.target;

  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  /** 예약 대상을 바꾸고 답을 새로 (아이 · 본인). 다른 분은 handoff */
  const toTarget = (t: "self" | "kid", name = "") =>
    run(async () => {
      const b = await api.booking.changeTarget(booking.id, t === "kid" ? { kind: "아이", name: name.trim() } : { kind: "본인" });
      setAnswers(forTarget(answers, t));
      setOpen(null);
      // 원문 :24134 · 분야 화면 아이 성장 줄에서 왔으면 ikToChildOk 알림 :3151
      if (t === "kid") notify(fromGrowth ? "자녀 상담으로 바꿨어요 · 보호자 동의부터 다시 받을게요" : `${maskName(b.name)} 님 상담으로 진행해요`);
      setFromGrowth(false);
      await reload();
    });

  // 본인: 아이였으면 되돌림 (원문 ikRel → undoKid :24119). 열린 칸은 닫는다
  const pickSelf = () => (target === "self" ? setOpen(null) : void toTarget("self"));
  // 아이: 이미 아이면 그대로, 아니면 이름 칸 (원문 who118KidO :24122)
  const pickKid = () => setOpen(target === "kid" ? null : "kid");
  const pickOther = () => {
    setFromGrowth(false);
    setOpen("other");
  };
  const pick: Record<CheckTarget, () => void> = { self: pickSelf, kid: pickKid, other: pickOther };
  const pressed: CheckTarget = open ?? target;

  const kidErr = kidNameError(kidName);
  const otherErr = otherInputError(otherName, otherPhone);
  const foot: WhoFoot | null =
    open === "kid"
      ? { label: KID_START, disabled: busy || !!kidErr, hint: kidErr, onNext: () => void toTarget("kid", kidName) }
      : open === "other"
        ? {
            label: OTHER_SEND,
            disabled: busy || !!otherErr,
            hint: otherErr,
            onNext: () =>
              void run(async () => {
                const b = await api.booking.changeTarget(booking.id, { kind: "다른 분", name: otherName.trim(), phone: otherPhone });
                // 원문 :23998 ('(시험)'은 시연 표시라 뺀다)
                notify(`${maskName(b.name)} 님께 사전 체크를 보냈어요`);
                await onHandoff();
              }),
          }
        : null;

  const form =
    open === "kid" ? (
      <div className="who-form">
        <TextField label="아이 이름" placeholder="예: 김하준" autoComplete="off" autoFocus value={kidName} onChange={(e) => setKidName(e.target.value)} />
        <p>
          휴대폰은 보호자 번호({maskPhone(me.phone) || "이 휴대폰"}) 그대로 써요 · 따로 보내지 않아요 · <b>아이 입장에서</b> 답해 주세요 · 만 14세 미만이면 다음 화면에서 보호자
          동의를 받아요
        </p>
      </div>
    ) : open === "other" ? (
      <div className="who-form">
        <TextField label="방문하실 분 이름" placeholder="예: 이민수" autoComplete="off" autoFocus value={otherName} onChange={(e) => setOtherName(e.target.value)} />
        <TextField label="방문하실 분 휴대폰 번호" placeholder="010-0000-0000" inputMode="numeric" autoComplete="off" {...phoneInput} />
        <p>이 번호로 카카오 알림톡(안 되면 문자)으로 상담 전 체크 주소를 보내요 · 보내면 예약자 정보가 이분으로 바뀌어요 · 예약 시간은 그대로예요</p>
      </div>
    ) : null;

  const body = (
    <div className="check-body who">
      <div className="who-cards">
        {WHO_CARDS.map((c) => (
          <div key={c.key} className="who-slot">
            <Chip selected={pressed === c.key} onChange={pick[c.key]} disabled={busy} className="check-choice who-card">
              <span className="who-ic" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  {ICON[c.key]}
                </svg>
              </span>
              <span className="check-choice-text">
                <span className="check-choice-title">{c.title}</span>
                <span className="check-choice-desc">{c.desc}</span>
              </span>
            </Chip>
            {pressed === c.key && form}
          </div>
        ))}
      </div>
      {target === "kid" && (
        <p className="who-note">
          ✓ <b>{maskName(booking.name)}</b> 님 상담으로 진행해요 · 보호자 {maskName(booking.guardianName ?? me.name)} 님 휴대폰 · 아이 입장에서 답해 주세요{" "}
          <button type="button" className="who-x" disabled={busy} onClick={() => void toTarget("self")}>
            취소
          </button>
        </p>
      )}
      {target === "kid" && askU14(facts) && (
        <fieldset className="who-u14">
          <legend className="who-u14-q">{U14.q}</legend>
          <p className="who-u14-sub">{U14.sub}</p>
          <div className="who-u14-b">
            <Chip selected={answers.under14 === true} onChange={() => setAnswers({ ...answers, under14: true })}>
              {U14.yes}
            </Chip>
            <Chip selected={answers.under14 === false} onChange={() => setAnswers({ ...answers, under14: false })}>
              {U14.no}
            </Chip>
          </div>
        </fieldset>
      )}
    </div>
  );
  const openKidFromGrowth = () => {
    setFromGrowth(true);
    setOpen("kid");
  };
  return { body, foot, openKidFromGrowth };
}

/** 다른 분에게 보낸 뒤 (원문 :23952-23957). 이 휴대폰에서는 더 할 일이 없다 */
export function HandoffBody({ booking }: { booking: WhoBooking }) {
  const nm = maskName(booking.name);
  return (
    <div className="check-body who-sent" role="status">
      <p className="who-sent-h">✓ 사전 체크를 보냈어요</p>
      <p>
        <em>{nm}</em> 님({maskPhone(booking.phone)})께 카카오 알림톡으로 상담 전 체크 주소를 보냈어요. 알림톡을 못 받는 번호면 문자로 보내요.
      </p>
      <p>
        예약자 정보도 <em>{nm}</em> 님으로 바꿨어요 · {booking.time} 예약 · 매장에서는 {nm} 님 휴대폰 번호로 방문 등록해요.
      </p>
      <p className="who-sent-s">{nm} 님이 체크를 마치면 한약사가 상담 전에 봐요 · 이 휴대폰에서는 더 할 일이 없어요</p>
      <Link to="/" className="ui-btn ui-btn--secondary ui-btn--block">
        앱 홈으로
      </Link>
    </div>
  );
}

/** 보낸 뒤 아래 [다음]의 안내 (원문 :23970) */
export const HANDOFF_HINT = "보냈어요 · ‘앱 홈으로’를 눌러 주세요";
