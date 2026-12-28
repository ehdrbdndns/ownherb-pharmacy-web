// 2단계 알림톡 링크 → 앱 시작 → 이름 · 번호 → 동의 (이슈 #120 → #123 → #126 → #127): 앱을 처음 연 사람(앱 연결 전)이 지나는 화면. 탭 없음.
//   /r/:code        예약 확정 알림톡의 링크 — 예약코드를 기억하고 처음 화면으로 (LinkOpenPage)
//   /start          앱 시작 — 작은 OWNHERB(로고 링크, 머리 로고 줄 없음) · '상담 예약부터 복용 경과까지 한곳에서' · '예약하신 이름과 전화번호로 시작해요.'
//                   · [아직 예약 전이에요 · 네이버 예약] → 네이버 예약(새 탭 · ADR 0003) · [이름 · 전화번호로 시작] → 이름 · 번호
//   /start/link     앱 연결 — 이름 · 휴대폰 번호 → [확인하고 시작]. 인증번호 없음. 링크의 예약과 맞아야 이어진다(링크 없이 · 링크의 예약이 그새 취소 · 지났으면 다시 오는 고객 또는 열 수 있는 네이버 예약과 같은 이름 · 번호 — 사용자 결정 2026-12-18).
//                   맞지 않으면 토스트로 알린다(원문 안내 카드 · 안내 문단은 뺌 — 사용자 결정 2026-12-18). 동의를 안 했으면 /start/consent, 했으면 홈
//   /start/consent  앱 동의 — 필수 3 · 선택 5, 여기서 한 번만 (GLOSSARY 앱 동의). '만 14세 이상입니다'도 필수.
//   동의 뒤 홈: 확정된 예약이 있으면 2단계 홈('상담까지 n일'), 없으면 예약 없는 홈 — 탭 넷 (HomePage · #124)
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18590~18592 (ap73 시작 화면 글 · 단추 둘) · :18593~18601 (이름 · 번호로 앱 연결) · :18602~18610 (동의)
//   단추 둘의 차례: 원문 :32208 '.ph-foot:has(> .ap73-sub) column-reverse' — 보조 단추가 위, 큰 단추가 아래.
// 원문과 다른 점: '예약 정보로 채우기 (시험)' 단추(:18599)는 시험용이라 넣지 않는다(#125) — 같은 일은 알림톡 링크가 한다.
//   번호 칸의 '-' 자동 넣기(fmtPh :18575)는 #129.
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useApi, useApiData } from "../../api/context";
import { ApiError, errorMessage } from "../../api/errors";
import type { AppConsentInput } from "../../api/types";
import { emptyConsent, reqDone, reqMissText } from "../../rules/check/consent";
import { formatPhoneApp } from "../../rules/phone";
import { CONNECT_HELP, connectReady, maskName } from "../../rules/link";
import { Button, SkeletonScreen, TextField, usePhoneInput } from "../../ui";
import { StartConsent } from "./StartConsent";
import { Logo } from "../Logo";
import { NaverLink } from "../NaverLink";
import { forgetLinkCode, linkCode } from "./linkCode";
import "../check/check.css";
import "./onboarding.css";

export const START_PATH = "/start";
export const START_LINK_PATH = "/start/link";
export const START_CONSENT_PATH = "/start/consent";

/**
 * 앱 시작 화면 아래 안내 (원문 :18591). 홈의 SAFETY_NOTE(원문 :18625, 119 문장은 2026-12-18 사용자 결정으로 뺌)와
 * 일부러 다르다 — 원문이 화면마다 다른 문장을 쓴다 (#127에서 원문대로 되돌림)
 */
export const START_NOTE = "진단이 아닌 상담 참고용이에요. 불편하면 의료기관을 찾아 주세요.";

/** /start — 이미 연결했거나 복약 중이면 홈으로 */
export function StartPage() {
  // 연결했어도 앱 동의를 저장하기 전이면 앱 시작을 그대로 보인다 — 연결 · 로그인의 뒤로가 동의 설정으로 되돌아가지 않게 (사용자 결정 2026-12-18)
  const { data } = useApiData(async (api) => {
    const [link, consent, course] = await Promise.all([api.link.status(), api.link.consent(), api.course.info()]);
    return (link.linked && reqDone(consent)) || !!course;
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
 */
function OnbBar({ title, back }: { title: string; back: string }) {
  return (
    <div className="onb-bar" data-testid="onb-bar">
      <Link to={back} className="onb-bar-back" aria-label="뒤로">
        <span aria-hidden="true">‹</span>
      </Link>
      <span className="onb-bar-title">{title}</span>
    </div>
  );
}

/**
 * /start/link — 동의까지 마쳤거나 복약 중이면 다시 열지 않고 홈으로 (/start와 같다).
 * 연결만 하고 동의를 저장하기 전이면 늘 이름 · 번호 화면 — 동의 화면의 뒤로(원문 :18603 back → login)도, 첫 화면에서 다시 시작해도 (사용자 결정 2026-12-18)
 */
export function StartLinkPage() {
  const { data } = useApiData(async (a) => {
    const [link, consent, course] = await Promise.all([a.link.status(), a.link.consent(), a.course.info()]);
    return { linked: link.linked, done: reqDone(consent) || !!course };
  });
  if (data === undefined) return <SkeletonScreen label="앱을 여는 중" />;
  // 동의 저장 전이면 연결했어도 늘 빈 이름 · 번호 화면부터 — 첫 화면에서 다시 시작해도 동의로 건너뛰지 않는다 (사용자 결정 2026-12-18)
  if (data.linked && data.done) return <Navigate to="/" replace />;
  return <ConnectScreen />;
}

/** 이름 · 번호로 앱 연결 화면 (원문 :18593~18601). 처음 연결이든 다시 오는 고객이든 방법은 같다 */
function ConnectScreen() {
  const api = useApi();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  /** 맞지 않음을 알린 횟수 — 0이 아니면 토스트를 띄운다. 다시 틀리면 토스트를 새로 그려 읽기 프로그램이 다시 읽게 한다 */
  const [missed, setMissed] = useState(0);
  const [toast, setToast] = useState(false);
  const [error, setError] = useState("");
  /** 번호는 숫자만 든다. 칸에는 '-'를 넣어 보인다 (#129) */
  const phoneInput = usePhoneInput(phone, setPhone, formatPhoneApp);
  const ok = connectReady(name, phone);
  // 토스트는 4초 뒤 사라진다 (글 두 문장을 읽을 시간 · 체크 화면 토스트와 같은 모양)
  useEffect(() => {
    if (!missed) return;
    setToast(true);
    const t = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(t);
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
    <section className="start start--form start--link glow-host">
      {/* 원문 :18594 title '연결 · 로그인' · back → start (화면 글 그대로) */}
      <OnbBar title="연결 · 로그인" back={START_PATH} />
      <h1 className="glow">
        예약하신 이름과 <br />
        전화번호를 넣어 주세요
      </h1>
      {/* 원문 안내 문단(:18596)은 뺀다 (사용자 결정 2026-12-18) */}
      <form className="start-connect ui-stack" onSubmit={submit} noValidate>
        <TextField label="이름" autoComplete="name" placeholder="예) 김민지" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="휴대폰 번호" type="tel" inputMode="tel" autoComplete="tel" placeholder="010-1234-5678" {...phoneInput} />
        {/* 원문 안내 카드 '연결이 안 되면'(:18600)은 뺀다 — 맞지 않으면 [확인하고 시작] 뒤 토스트로 알린다 (사용자 결정 2026-12-18) */}
        {toast && (
          <p key={missed} className="check-status" role="alert" data-testid="connect-toast">
            {CONNECT_HELP}
          </p>
        )}
        {error && (
          <p className="booking-error" role="alert">
            {error}
          </p>
        )}
        <div className="start-actions">
          <Button type="submit" block className="start-cta" disabled={!ok || busy}>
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
    <section className="start start--form glow-host">
      {/* 원문 :18603 title '동의 설정' · back → 필수 셋을 켰으면 home, 아니면 login */}
      {/* [동의하고 시작]으로 저장하기 전에는 뒤로 = 이름 · 번호 화면. 체크만 켜고 뒤로 가서 동의 없이 홈에 들어가던 버그 (2026-12-18 사용자 발견) */}
      <OnbBar title="동의 설정" back={START_LINK_PATH} />
      {/* 원문 :18604 — 가린 이름(maskName) · '님,' 뒤에서 줄 바꿈 */}
      <h1 className="glow">
        {maskName(data.link.name)} 님, <br />
        동의 설정을 해 주세요
      </h1>
      <StartConsent value={value} onChange={setValue} />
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
      {/* 사용자 결정(2026-12-18): 본문이 길어 스크롤돼도 [동의하고 시작]은 화면 아래에 붙어 있다 */}
      <div className="start-actions start-actions--sticky">
        <Button block className="start-cta" disabled={!ok || busy} aria-describedby={ok ? undefined : "start-consent-hint"} onClick={save}>
          동의하고 시작
        </Button>
      </div>
    </section>
  );
}
