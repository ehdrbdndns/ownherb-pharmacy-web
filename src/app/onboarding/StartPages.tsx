// 2단계 알림톡 링크 → 앱 시작 → 이름 · 번호 → 동의 (이슈 #120 → #123 → #126 → #127): 앱을 처음 연 사람(앱 연결 전)이 지나는 화면. 탭 없음.
//   /r/:code        예약 확정 알림톡의 링크 — 예약코드를 기억하고 처음 화면으로 (LinkOpenPage)
//   /start          앱 시작 — 작은 OWNHERB(로고 링크, 머리 로고 줄 없음) · '상담 예약부터 복용 경과까지 한곳에서' · '예약하신 이름과 전화번호로 시작해요.'
//                   · [아직 예약 전이에요 · 네이버 예약] → 네이버 예약(새 탭 · ADR 0003) · [이름 · 전화번호로 시작] → 이름 · 번호
//   /start/link     앱 연결 — 이름 · 휴대폰 번호 → [확인하고 시작]. 인증번호 없음. 링크의 예약과 맞아야 이어진다(링크 없이 · 링크의 예약이 그새 취소 · 지났으면 다시 오는 고객만).
//                   맞지 않으면 원문 안내 카드('연결이 안 되면')를 알린다. 동의를 안 했으면 /start/consent, 했으면 홈
//   /start/consent  앱 동의 — 필수 3 · 선택 5, 여기서 한 번만 (GLOSSARY 앱 동의). '만 14세 이상입니다'도 필수.
//   동의 뒤 홈: 확정된 예약이 있으면 2단계 홈('상담까지 n일'), 없으면 예약 없는 홈 — 탭 넷 (HomePage · #124)
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18590~18592 (ap73 시작 화면 글 · 단추 둘) · :18593~18601 (이름 · 번호로 앱 연결) · :18602~18610 (동의)
//   단추 둘의 차례: 원문 :32208 '.ph-foot:has(> .ap73-sub) column-reverse' — 보조 단추가 위, 큰 단추가 아래.
// 원문과 다른 점: '예약 정보로 채우기 (시험)' 단추(:18599)는 시험용이라 넣지 않는다(#125) — 같은 일은 알림톡 링크가 한다.
//   번호 칸의 '-' 자동 넣기(fmtPh :18575)는 #129.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useApi, useApiData } from "../../api/context";
import { ApiError, errorMessage } from "../../api/errors";
import type { AppConsentInput } from "../../api/types";
import { emptyConsent, reqDone, reqMissText } from "../../rules/check/consent";
import { formatPhoneApp } from "../../rules/phone";
import { CONNECT_HELP, CONNECT_HELP_TITLE, connectReady, maskName } from "../../rules/link";
import { Button, SkeletonScreen, TextField, usePhoneInput } from "../../ui";
import { ConsentScreen } from "../check/screens";
import { Logo } from "../Logo";
import { NaverLink } from "../NaverLink";
import { forgetLinkCode, linkCode } from "./linkCode";
import "../check/check.css";
import "./onboarding.css";

export const START_PATH = "/start";
export const START_LINK_PATH = "/start/link";
export const START_CONSENT_PATH = "/start/consent";

/**
 * 앱 시작 화면 아래 안내 (원문 :18591). 홈의 SAFETY_NOTE('…숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요', 원문 :18625)와
 * 일부러 다르다 — 원문이 화면마다 다른 문장을 쓴다 (#127에서 원문대로 되돌림)
 */
export const START_NOTE = "진단이 아닌 상담 참고용이에요. 불편하면 의료기관을 찾아 주세요.";

/** /start — 이미 연결했거나 복약 중이면 홈으로 */
export function StartPage() {
  const { data } = useApiData(async (api) => {
    const [link, course] = await Promise.all([api.link.status(), api.course.current()]);
    return link.linked || !!course;
  });
  if (data === undefined) return <SkeletonScreen label="앱을 여는 중" />;
  if (data) return <Navigate to="/" replace />;
  return <StartScreen />;
}

/** 앱 시작 화면 (원문 :18590~18592). 홈(/)이 앱 연결 전이면 이것을 그대로 그린다. 로고는 화면 안 작은 OWNHERB 하나 (틀 머리 없음 · Frame) */
export function StartScreen() {
  return (
    <section className="start start--home" data-testid="start">
      <header className="start-hero glow-host">
        {/* 차례: OWNHERB → 작은 글 → 제목(세 줄, 줄은 <br>로) — 원문 :18590 마크업은 작은 글이 먼저지만 화면에 그려지는 모습은 OWNHERB가 위 (실행 화면 a01, #135) */}
        <Logo short className="stage-wm" />
        <p className="start-eyebrow">한약국 · 현대백화점 판교점</p>
        <h1 className="start-title glow">
          상담 예약부터 <br />
          복용 경과까지 <br />
          한곳에서
        </h1>
        <p className="start-lead">예약하신 이름과 전화번호로 시작해요.</p>
      </header>
      <p className="stage-note start-note">{START_NOTE}</p>
      <div className="start-foot">
        <NaverLink className="ui-btn ui-btn--quiet ui-btn--block start-sub">아직 예약 전이에요 · 네이버 예약</NaverLink>
        <Link to={START_LINK_PATH} className="ui-btn ui-btn--primary ui-btn--block start-cta">
          이름 · 전화번호로 시작
        </Link>
      </div>
    </section>
  );
}

/**
 * 원문 머리 띠 (.ph-bar): 뒤로(‹) · 제목. 뒤로는 aria-label '뒤로' · 누르는 곳 44.
 * againState를 넘기면 이미 연결한 사람도 이름 · 번호 화면을 다시 본다 (동의 화면의 뒤로)
 */
function OnbBar({ title, back, againState }: { title: string; back: string; againState?: boolean }) {
  return (
    <div className="onb-bar" data-testid="onb-bar">
      <Link to={back} state={againState ? { again: true } : undefined} className="onb-bar-back" aria-label="뒤로">
        <span aria-hidden="true">‹</span>
      </Link>
      <span className="onb-bar-title">{title}</span>
    </div>
  );
}

/**
 * /start/link — 이미 연결했으면 다시 열지 않는다: 동의를 안 했으면 동의로, 했거나 복약 중이면 홈으로 (/start와 같다).
 * 다만 동의 화면의 뒤로(원문 :18603 back → login)로 왔으면 동의 전인 사람에게 이름 · 번호 화면을 다시 보인다
 */
export function StartLinkPage() {
  const again = !!(useLocation().state as { again?: boolean } | null)?.again;
  const { data } = useApiData(async (a) => {
    const [link, consent, course] = await Promise.all([a.link.status(), a.link.consent(), a.course.current()]);
    return { linked: link.linked, done: reqDone(consent) || !!course };
  });
  if (data === undefined) return <SkeletonScreen label="앱을 여는 중" />;
  if (data.linked && (data.done || !again)) return <Navigate to={data.done ? "/" : START_CONSENT_PATH} replace />;
  return <ConnectScreen />;
}

/** 이름 · 번호로 앱 연결 화면 (원문 :18593~18601). 처음 연결이든 다시 오는 고객이든 방법은 같다 */
function ConnectScreen() {
  const api = useApi();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  /** 맞지 않음을 알린 횟수 — 안내 카드를 다시 그려 읽기 프로그램이 다시 읽게 한다 */
  const [missed, setMissed] = useState(0);
  const [error, setError] = useState("");
  const helpRef = useRef<HTMLDivElement>(null);
  /** 번호는 숫자만 든다. 칸에는 '-'를 넣어 보인다 (#129) */
  const phoneInput = usePhoneInput(phone, setPhone, formatPhoneApp);
  const ok = connectReady(name, phone);
  useEffect(() => {
    if (missed) helpRef.current?.focus();
  }, [missed]);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.link.connect({ linkCode: linkCode(), name, phone });
      forgetLinkCode();
      const consent = await api.link.consent();
      navigate(reqDone(consent) ? "/" : START_CONSENT_PATH, { replace: true });
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.code === "no-match") {
        setMissed((n) => n + 1);
      } else setError(errorMessage(e));
    }
  };

  return (
    <section className="start start--form">
      {/* 원문 :18594 title '연결 · 로그인' · back → start (화면 글 그대로) */}
      <OnbBar title="연결 · 로그인" back={START_PATH} />
      <h1>
        예약하신 이름과 <br />
        전화번호를 넣어 주세요
      </h1>
      <p className="stage-lead">네이버 예약 때 쓰신 그대로요. 처음이면 연결, 다시 오셨으면 로그인이에요. 방법은 같아요.</p>
      <form className="start-connect ui-stack" onSubmit={submit} noValidate>
        <TextField label="이름" autoComplete="name" placeholder="예) 김민지" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="휴대폰 번호" type="tel" inputMode="tel" autoComplete="tel" placeholder="010-1234-5678" {...phoneInput} />
        {/* 원문 안내 카드 — 늘 보인다. 맞지 않으면 같은 카드를 알림(role=alert)으로 다시 그리고 초점을 옮긴다 (모양은 그대로, 2026-12-17 사용자) */}
        <div key={missed} ref={helpRef} className="start-help" role={missed ? "alert" : undefined} tabIndex={missed ? -1 : undefined} data-testid="start-help">
          <b>{CONNECT_HELP_TITLE}</b>
          <span>{CONNECT_HELP}</span>
        </div>
        {error && (
          <p className="booking-error" role="alert">
            {error}
          </p>
        )}
        <div className="start-actions">
          <Button type="submit" block disabled={!ok || busy}>
            확인하고 시작
          </Button>
        </div>
      </form>
    </section>
  );
}

export function StartConsentPage() {
  return <ConsentStep next="/" />;
}

/**
 * 앱 동의 화면. 저장하면 next로.
 * 연결 전이면 앱 연결로, 이미 동의했으면 바로 next로.
 */
export function ConsentStep({ next }: { next: string }) {
  const api = useApi();
  const navigate = useNavigate();
  const { data } = useApiData(async (a) => {
    const [link, consent] = await Promise.all([a.link.status(), a.link.consent()]);
    return { link, consent };
  });
  const [value, setValue] = useState<AppConsentInput>(emptyConsent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!data) return <SkeletonScreen label="동의 설정을 불러오는 중" />;
  if (!data.link.linked) return <Navigate to={START_LINK_PATH} replace />;
  if (reqDone(data.consent)) return <Navigate to={next} replace />;

  const ok = reqDone(value);
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.link.saveConsent(value);
      navigate(next, { replace: true });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <section className="start start--form">
      {/* 원문 :18603 title '동의 설정' · back → 필수 셋을 켰으면 home, 아니면 login */}
      <OnbBar title="동의 설정" back={ok ? next : START_LINK_PATH} againState={!ok} />
      {/* 원문 :18604 — 가린 이름(maskName) · '님,' 뒤에서 줄 바꿈 */}
      <h1>
        {maskName(data.link.name)} 님, <br />
        동의 설정을 해 주세요
      </h1>
      <p className="stage-lead">여기서 한 번만 받아요 · 상담 전 체크에서는 다시 묻지 않아요. 필수 세 가지에 동의하면 시작할 수 있고, 선택은 나중에 '내 정보'에서 바꿀 수 있어요.</p>
      <ConsentScreen value={value} onChange={setValue} />
      {!ok && (
        <p className="stage-note" id="start-consent-hint">
          {reqMissText(false)}
        </p>
      )}
      {error && (
        <p className="booking-error" role="alert">
          {error}
        </p>
      )}
      <div className="start-actions">
        <Button block disabled={!ok || busy} aria-describedby={ok ? undefined : "start-consent-hint"} onClick={save}>
          동의하고 시작
        </Button>
      </div>
    </section>
  );
}
