// /check — 상담 전 체크. 한 화면 한 질문 + 진행 표시 + 이전 / 다음 (시안 선택 ①-A). 휴대폰 · PC 모두 가운데 한 칸.
// 어떤 화면이 어떤 순서로 보이는지는 규칙 모듈(src/rules/check/order.ts)이 정한다. 이 파일은 그리기 · 저장 · 옮기기만 한다.
// 저장: 앱 동의를 한 뒤부터 답이 바뀔 때마다 이어서 하기 저장(api.check.saveDraft). 동의 전에는 생년월일을 저장하지 않는다(N:28116).
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApi, useApiData, useNow } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppConsentInput, CheckAnswers, CheckTarget, GuardianConsent } from "../../api/types";
import { Button, Card, SkeletonScreen } from "../../ui";
import { kstToday } from "../../rules/check/basic";
import { emptyConsent, reqDone } from "../../rules/check/consent";
import { needsGuardian } from "../../rules/check/guardian";
import { canNext, checkScreens, factsOf, firstIncomplete, newAnswers, nextScreen, prevScreen, resumeAt, type CheckContext } from "../../rules/check/order";
import {
  BirthScreen,
  BodyScreen,
  ConsentScreen,
  ExtraScreen,
  GoalCheckScreen,
  GoalScreen,
  MensScreen,
  PregScreen,
  PriScreen,
  RegionScreen,
  ReviewScreen,
  SexScreen,
  SizeScreen,
  StartScreen,
  SymptomScreen,
  isSymptomStep,
  type ScreenProps,
} from "./screens";
import { ClockScreen, DxScreen, LifeScreen, SafetyScreen } from "./screensLife";
import { GuardianScreen, KidAgeScreen } from "./GuardianScreen";
import "./check.css";

export function CheckPage() {
  const { data, reload } = useApiData(async (api) => {
    const [status, consent, draft] = await Promise.all([api.check.status(), api.link.consent(), api.check.draft()]);
    // #112 보호자 동의 상태 (체크할 예약이 있을 때만)
    const guardian = status.state === "ready" || status.state === "in-progress" ? await api.check.guardian() : null;
    return { status, consent, draft, guardian };
  });
  if (!data) return <SkeletonScreen label="상담 전 체크를 불러오는 중" />;
  if (data.status.state === "no-booking" || data.status.state === "sent")
    return (
      <section className="check">
        <h1>상담 전 체크</h1>
        <Card>
          <p>
            {data.status.state === "sent"
              ? "체크를 보냈어요. 한약사가 상담 전에 미리 살펴봐요."
              : "예약이 확정되면 상담 전 체크를 할 수 있어요."}
          </p>
          <Link to="/" className="ui-btn ui-btn--secondary ui-btn--block">
            홈으로
          </Link>
        </Card>
      </section>
    );
  return (
    <CheckFlow
      key={data.status.bookingId}
      initial={data.draft}
      consented={reqDone(data.consent)}
      target={data.status.target}
      guardian={data.guardian ?? { state: "none", sentCount: 0 }}
      reload={reload}
    />
  );
}

function CheckFlow({
  initial,
  consented: consentedAtStart,
  target,
  guardian,
  reload,
}: {
  initial: CheckAnswers | null;
  consented: boolean;
  /** 예약 대상 → 체크 대상 (#112) */
  target: CheckTarget;
  guardian: GuardianConsent;
  reload: () => Promise<void>;
}) {
  const api = useApi();
  const navigate = useNavigate();
  const today = kstToday(useNow());
  const [answers, setAnswers] = useState<CheckAnswers>(() => ({ ...(initial ?? newAnswers()), target }));
  const [consented, setConsented] = useState(consentedAtStart);
  const [consentInput, setConsentInput] = useState<AppConsentInput>(emptyConsent);
  const guardianOk = guardian.state === "agreed";
  const ctx: CheckContext = { answers, consented, today, guardianOk };
  const [at, setAt] = useState(() => (initial ? resumeAt(ctx) : checkScreens(ctx)[0].id));
  const [fromReview, setFromReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const screens = checkScreens(ctx);
  // 답을 고쳐 지금 화면이 없어졌으면(예: '불편한 곳 없어요' 뒤 부위 화면) 덜 된 첫 화면으로
  let index = screens.findIndex((s) => s.id === at);
  if (index < 0) index = Math.max(0, screens.findIndex((s) => s.id === firstIncomplete(ctx)));
  const screen = screens[index];
  const verdict = screen.step === "consent" ? (reqDone(consentInput) ? { ok: true as const } : { ok: false as const, reason: "필수 동의 세 가지를 해 주세요" }) : canNext(ctx, screen.id);
  const prev = fromReview ? "review" : prevScreen(ctx, screen.id);

  // 지금 화면이 목록에서 빠졌으면 고른 대신 화면에 자리를 고정한다 (답이 바뀌어도 화면이 저절로 옮겨 가지 않게)
  useEffect(() => {
    if (at !== screen.id) setAt(screen.id);
  }, [at, screen.id]);

  // 이어서 하기 저장 — 앱 동의 뒤부터. 만 14세 미만이면 보호자 동의 뒤부터 (#112, 서버도 거절)
  const holdForGuardian = needsGuardian(answers, today) && !guardianOk;
  useEffect(() => {
    if (!consented || holdForGuardian) return;
    api.check.saveDraft({ ...answers, at: screen.id }).catch((e) => setError(errorMessage(e)));
  }, [api, answers, consented, holdForGuardian, screen.id]);

  // 화면이 바뀌면 제목으로 초점 · 맨 위로 (화면 읽기 프로그램이 새 질문을 읽는다)
  useEffect(() => {
    if (!moved.current) return;
    headingRef.current?.focus();
    window.scrollTo?.({ top: 0 });
  }, [screen.id]);

  const go = (id: string) => {
    moved.current = true;
    setError("");
    setAt(id);
  };

  const onNext = async () => {
    if (!verdict.ok || busy) return;
    setBusy(true);
    setError("");
    try {
      let c = ctx;
      if (screen.step === "consent") {
        await api.link.saveConsent(consentInput);
        setConsented(true);
        c = { ...ctx, consented: true };
      }
      if (screen.step === "review") {
        await api.check.submit(answers);
        navigate("/", { replace: true });
        return;
      }
      // 다음 화면은 지금 목록에서 고른다 (동의 화면은 동의하면 목록에서 빠지므로)
      const to = fromReview ? firstIncomplete(c) : nextScreen(ctx, screen.id);
      if (to) go(to);
      if (to === "review") setFromReview(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const props: ScreenProps = { screen, facts: factsOf(ctx), answers, onChange: setAnswers };
  const body = (() => {
    switch (screen.step) {
      case "kid-age":
        return <KidAgeScreen {...props} />;
      case "guardian":
        return <GuardianScreen facts={props.facts} guardian={guardian} reload={reload} />;
      case "birth":
        return <BirthScreen {...props} />;
      case "consent":
        return <ConsentScreen value={consentInput} onChange={setConsentInput} />;
      case "sex":
        return <SexScreen {...props} />;
      case "size":
        return <SizeScreen {...props} />;
      case "start":
        return <StartScreen {...props} />;
      case "goal":
        return <GoalScreen {...props} />;
      case "goal-check":
        return <GoalCheckScreen {...props} />;
      case "body":
        return <BodyScreen {...props} />;
      case "region":
        return <RegionScreen {...props} />;
      case "pri":
        return <PriScreen {...props} />;
      case "clock":
        return <ClockScreen {...props} />;
      case "life":
        return <LifeScreen {...props} onGo={go} />;
      case "dx":
        return <DxScreen {...props} />;
      case "safety":
        return <SafetyScreen {...props} />;
      case "extra":
        return <ExtraScreen {...props} />;
      case "mens":
        return <MensScreen {...props} />;
      case "preg":
        return <PregScreen {...props} />;
      case "review":
        return (
          <ReviewScreen
            screen={screen}
            facts={props.facts}
            answers={answers}
            onEdit={(id) => {
              setFromReview(true);
              go(id);
            }}
          />
        );
      default:
        return isSymptomStep(screen.step) ? <SymptomScreen {...props} /> : null;
    }
  })();

  const label = screen.step === "consent" ? "동의하고 다음" : screen.step === "review" ? "보내기" : fromReview ? "다음 · 확인으로" : "다음";
  const progress = Math.round(((index + 1) / screens.length) * 100);

  return (
    <section className="check" aria-labelledby="check-title">
      <header className="check-head">
        <div className="check-bar">
          {prev ? (
            <Button variant="quiet" onClick={() => go(prev)}>
              ‹ 이전
            </Button>
          ) : (
            <Link to="/" className="ui-btn ui-btn--quiet">
              ‹ 홈
            </Link>
          )}
          <span className="check-count">
            질문 {index + 1} / {screens.length}
          </span>
        </div>
        <div className="check-track" aria-hidden="true">
          <div className="check-fill" style={{ width: `${progress}%` }} />
        </div>
        {screen.eyebrow && <p className="check-eyebrow">{screen.eyebrow}</p>}
        <h1 id="check-title" ref={headingRef} tabIndex={-1} className={isSymptomStep(screen.step) ? "check-title check-title--display" : "check-title"}>
          {screen.title}
        </h1>
        {screen.lead && <p className="check-lead">{screen.lead}</p>}
      </header>
      {body}
      <footer className="check-foot">
        {!verdict.ok && (
          <p className="check-hint" id="check-hint">
            {verdict.reason}
          </p>
        )}
        {error && (
          <p className="booking-error" role="alert">
            {error}
          </p>
        )}
        <Button block disabled={!verdict.ok || busy} aria-describedby={!verdict.ok ? "check-hint" : undefined} onClick={onNext}>
          {label}
        </Button>
      </footer>
    </section>
  );
}
