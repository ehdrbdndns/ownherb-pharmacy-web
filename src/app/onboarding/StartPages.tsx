// 2단계 앱 시작 → 연결 → 동의 (이슈 #120 → #123): 앱을 처음 연 사람(앱 연결 전)이 지나는 화면. 탭 없음.
//   /start          앱 시작 — 작은 OWNHERB(로고 링크, 머리 로고 줄 없음) · '상담 예약부터 복용 경과까지 한곳에서'
//                   · [아직 예약 전이에요 · 상담 예약하기] → 바로 날짜 · 시간 고르기(/book) · [이름 · 전화번호로 시작] → 연결
//   /start/link     앱 연결 — 이름 · 휴대폰 · 인증번호 (LinkForm). 동의를 안 했으면 /start/consent, 했으면 홈
//   /start/consent  앱 동의 — 필수 3 · 선택 5, 여기서 한 번만 (GLOSSARY 앱 동의). '만 14세 이상입니다'도 필수.
//   동의 뒤 홈: 진행 중인 예약이 있으면 2단계 홈, 없으면 예약 없는 홈 — 탭 넷 · '상담 예약하기' 칸 (HomePage · #124)
// 예약 단추로 온 사람은 /book → /book/link → /book/consent → /book/confirm (같은 연결 · 동의 화면, 고른 시각은 주소에 남음 · booking/flow.ts)
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18590~18592 (ap73 시작 화면 글 · 단추 둘) · :18593~18610 (연결 · 동의 글)
// 원문과 다른 점: '아직 예약 전이에요 · 네이버 예약' → '아직 예약 전이에요 · 상담 예약하기'(이 앱의 날짜 · 시간 고르기). '네이버 예약 때 쓰신 그대로요'와 단추와 같은 말인 '예약하신 이름과 전화번호로 시작해요'(#124 C13)는 뺐다.
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useApi, useApiData } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppConsentInput } from "../../api/types";
import { emptyConsent, reqDone, reqMissText } from "../../rules/check/consent";
import { Button, SkeletonScreen } from "../../ui";
import { bookPath } from "../booking/flow";
import { LinkForm } from "../booking/LinkForm";
import { ConsentScreen } from "../check/screens";
import { Logo } from "../Logo";
import { SAFETY_NOTE } from "./StageHome";
import "../check/check.css";
import "./onboarding.css";

export const START_PATH = "/start";
export const START_LINK_PATH = "/start/link";
export const START_CONSENT_PATH = "/start/consent";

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

/** 앱 시작 화면. 홈(/)이 앱 연결 전이면 이것을 그대로 그린다. 로고는 화면 안 작은 OWNHERB 하나 (틀 머리 없음 · Frame) */
export function StartScreen() {
  return (
    <section className="start start--home" data-testid="start">
      <header className="start-hero glow-host">
        <Logo short className="stage-wm" />
        <p className="start-eyebrow">한약국 · 현대백화점 판교점</p>
        <h1 className="start-title glow">상담 예약부터 복용 경과까지 한곳에서</h1>
      </header>
      {/* 홈과 같은 안내 한 줄 (StageHome SAFETY_NOTE) */}
      <p className="stage-note start-note">{SAFETY_NOTE}</p>
      <div className="start-foot">
        <Link to={bookPath()} className="ui-btn ui-btn--quiet ui-btn--block start-sub">
          아직 예약 전이에요 · 상담 예약하기
        </Link>
        <Link to={START_LINK_PATH} className="ui-btn ui-btn--primary ui-btn--block start-cta">
          이름 · 전화번호로 시작
        </Link>
      </div>
    </section>
  );
}

/** /start/link — 이미 연결했으면 다시 열지 않는다: 동의를 안 했으면 동의로, 했거나 복약 중이면 홈으로 (/start와 같다) */
export function StartLinkPage() {
  const api = useApi();
  const navigate = useNavigate();
  const { data } = useApiData(async (a) => {
    const [link, consent, course] = await Promise.all([a.link.status(), a.link.consent(), a.course.current()]);
    return { linked: link.linked, done: reqDone(consent) || !!course };
  });
  if (data === undefined) return <SkeletonScreen label="앱을 여는 중" />;
  if (data.linked) return <Navigate to={data.done ? "/" : START_CONSENT_PATH} replace />;
  return (
    <section className="start start--form">
      <p>
        <Link to={START_PATH} className="ui-btn ui-btn--quiet">
          ‹ 이전
        </Link>
      </p>
      <h1>앱 연결</h1>
      <p className="stage-lead">이름과 휴대폰 번호를 넣고, 문자로 받은 인증번호로 연결해 주세요.</p>
      <LinkForm
        onLinked={async () => {
          const consent = await api.link.consent();
          navigate(reqDone(consent) ? "/" : START_CONSENT_PATH, { replace: true });
        }}
      />
      <p className="stage-note">연결이 안 되면 이름 · 휴대폰 번호를 다시 확인해 주세요. 그래도 안 되면 약국에 말씀해 주세요.</p>
    </section>
  );
}

export function StartConsentPage() {
  return <ConsentStep next="/" />;
}

/**
 * 앱 동의 화면 (앱 시작 · 예약 단추 두 길이 같이 쓴다). 저장하면 next로.
 * 연결 전이면 linkPath로, 이미 동의했으면 바로 next로.
 */
export function ConsentStep({ next, linkPath = START_LINK_PATH }: { next: string; linkPath?: string }) {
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
  if (!data.link.linked) return <Navigate to={linkPath} replace />;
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
      <h1>{data.link.name} 님, 동의 설정을 해 주세요</h1>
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
