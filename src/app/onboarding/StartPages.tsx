// 2단계 앱 시작 → 연결 → 동의 (이슈 #120): 앱을 처음 연 사람(앱 연결 전)이 지나는 화면. 탭 없음.
//   /start          앱 시작 — '상담 예약부터 복용 경과까지 한곳에서' · [이름 · 전화번호로 시작]
//   /start/link     앱 연결 — 이름 · 휴대폰 · 인증번호 (LinkForm). 연결되면 동의를 안 했을 때만 /start/consent, 했으면 홈
//   /start/consent  앱 동의 — 필수 3 · 선택 5, 여기서 한 번만 (GLOSSARY 앱 동의). 만 14세 미만 본인은 체크에서 보호자 동의와 함께 받는다
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18601 (ap73 시작 · 연결 · 로그인 · 동의 설정 글)
// 원문과 다른 점: '아직 예약 전이에요 · 네이버 예약' 단추와 '네이버 예약 때 쓰신 그대로요'는 뺐다 (예약은 연결 뒤 이 앱에서 한다).
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useApi, useApiData } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppConsentInput } from "../../api/types";
import { emptyConsent, reqDone, reqMissText } from "../../rules/check/consent";
import { Button, SkeletonScreen } from "../../ui";
import { LinkForm } from "../booking/LinkForm";
import { ConsentScreen } from "../check/screens";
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

/** 앱 시작 화면. 홈(/)이 앱 연결 전이면 이것을 그대로 그린다 */
export function StartScreen() {
  return (
    <section className="start" data-testid="start">
      <header className="start-hero">
        <p className="intro-eyebrow">한약국 · 현대백화점 판교점</p>
        <p className="intro-wm" lang="en" aria-hidden="true">
          OWNHERB PHARMACY
        </p>
        <h1 className="start-title">상담 예약부터 복용 경과까지 한곳에서</h1>
        <p className="stage-lead">예약하실 분의 이름과 전화번호로 시작해요.</p>
      </header>
      <p className="stage-note">진단이 아닌 상담 참고용이에요. 불편하면 의료기관을 찾아 주세요.</p>
      <Link to={START_LINK_PATH} className="ui-btn ui-btn--primary ui-btn--block">
        이름 · 전화번호로 시작
      </Link>
    </section>
  );
}

export function StartLinkPage() {
  const api = useApi();
  const navigate = useNavigate();
  return (
    <section className="start start--form">
      <p>
        <Link to={START_PATH} className="ui-btn ui-btn--quiet">
          ‹ 이전
        </Link>
      </p>
      <h1>앱 연결</h1>
      <p className="stage-lead">이름과 휴대폰 번호를 넣고, 문자로 받은 인증번호로 연결해 주세요. 처음이면 연결, 다시 오셨으면 로그인이에요. 방법은 같아요.</p>
      <LinkForm
        onLinked={async () => {
          const consent = await api.link.consent();
          navigate(reqDone(consent) ? "/" : START_CONSENT_PATH, { replace: true });
        }}
      />
      <p className="stage-note">연결이 안 되면 이름 · 번호를 다시 확인해 주세요. 그래도 안 되면 약국에 말씀해 주세요.</p>
    </section>
  );
}

export function StartConsentPage() {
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
  if (reqDone(data.consent)) return <Navigate to="/" replace />;

  const ok = reqDone(value);
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.link.saveConsent(value);
      navigate("/", { replace: true });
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
        {/* 만 14세 미만 본인: '만 14세 이상' 대신 보호자 동의를 근거로 — 생년월일을 받는 상담 전 체크에서 보호자 동의와 함께 받는다 (rules/check/consent reqDone) */}
        <Link to="/" className="ui-btn ui-btn--quiet ui-btn--block">
          만 14세 미만이에요 · 상담 전 체크에서 보호자와 함께 할게요
        </Link>
      </div>
    </section>
  );
}
