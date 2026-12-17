// /check — 상담 전 체크. 한 화면 한 질문 + 진행 표시 + 이전 / 다음 (시안 선택 ①-A). 휴대폰 · PC 모두 가운데 한 칸.
// 어떤 화면이 어떤 순서로 보이는지는 규칙 모듈(src/rules/check/order.ts)이 정한다. 이 파일은 그리기 · 저장 · 옮기기만 한다.
// 저장: 앱 동의를 한 뒤부터 답이 바뀔 때마다 이어서 하기 저장(api.check.saveDraft). 동의 전에는 생년월일을 저장하지 않는다(N:28116).
// 맨 앞 '누가 상담받으세요?'(#130, WhoScreen)는 고른 대상을 예약에 올린다. '다른 분'에게 보내면 이 기기의 체크는 끝 — 보낸 뒤 화면을 그대로 둔다.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApi, useApiData, useNow } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppConsentInput, CheckAnswers, CheckTarget, GuardianConsent } from "../../api/types";
import { Card, SkeletonScreen } from "../../ui";
import { kstDate } from "../../rules/date";
import { emptyConsent, reqDone, reqMissText } from "../../rules/check/consent";
import { needsGuardian } from "../../rules/check/guardian";
import { moveBodySession, newBodySession } from "../../rules/check/bodySession";
import { doneOf, finishBody, markDone, toggleRegion, undoneRegions } from "../../rules/check/body";
import { canNext, checkScreens, factsOf, firstIncomplete, minorSelf, newAnswers, nextScreen, pickedIds, prevScreen, progressOf, resumeAt, type CheckContext } from "../../rules/check/order";
import {
  BasicScreen,
  BirthScreen,
  BodyScreen,
  ConsentScreen,
  ExtraScreen,
  GoalCheckScreen,
  GoalScreen,
  MapScreen,
  MensScreen,
  MoreScreen,
  PregScreen,
  PriScreen,
  RegionScreen,
  ReviewScreen,
  StartScreen,
  SymptomScreen,
  isSymptomStep,
  type ScreenProps,
} from "./screens";
import { ClockScreen, DxScreen, LifeScreen, SafetyScreen } from "./screensLife";
import { GuardianScreen } from "./GuardianScreen";
import { HANDOFF_HINT, HandoffBody, useWho, type Me, type WhoBooking } from "./WhoScreen";
import { QuestionFrame } from "./QuestionFrame";
import "./check.css";

export function CheckPage() {
  const { data, reload } = useApiData(async (api) => {
    const [status, consent, draft, link, bookings] = await Promise.all([api.check.status(), api.link.consent(), api.check.draft(), api.link.status(), api.booking.mine()]);
    // #112 보호자 동의 상태 (체크할 예약이 있을 때만)
    const guardian = status.state === "ready" || status.state === "in-progress" ? await api.check.guardian() : null;
    return { status, consent, draft, guardian, link, bookings };
  });
  if (!data) return <SkeletonScreen label="상담 전 체크를 불러오는 중" />;
  const { status } = data;
  // '다른 분'에게 보낸 예약은 보낸 뒤 화면을 그대로 보인다 (원문 :23952-23957 · 다시 열어도 같음)
  const sent = status.state === "elsewhere" ? data.bookings.find((x) => x.id === status.bookingId) : undefined;
  if (status.state === "no-booking" || status.state === "sent" || (status.state === "elsewhere" && !sent))
    return (
      <section className="check">
        <h1>상담 전 체크</h1>
        <Card>
          <p>{status.state === "sent" ? "체크를 보냈어요. 한약사가 상담 전에 미리 살펴봐요." : "예약이 확정되면 상담 전 체크를 할 수 있어요."}</p>
          <Link to="/" className="ui-btn ui-btn--secondary ui-btn--block">
            홈으로
          </Link>
        </Card>
      </section>
    );
  const { bookingId } = status;
  const b = sent ?? data.bookings.find((x) => x.id === bookingId);
  return (
    <CheckFlow
      key={bookingId}
      initial={data.draft}
      consented={reqDone(data.consent)}
      target={status.state === "elsewhere" ? "other" : status.target}
      guardian={data.guardian ?? { state: "none", sentCount: 0 }}
      booking={{ id: bookingId, time: b?.time ?? "", name: b?.name ?? "", phone: b?.phone ?? "", guardianName: b?.guardianName, target: b?.target ?? "본인" }}
      me={data.link.linked ? { name: data.link.name, phone: data.link.phone } : { name: "", phone: "" }}
      handoff={!!sent}
      reload={reload}
    />
  );
}

function CheckFlow({
  initial,
  consented: consentedAtStart,
  target,
  guardian,
  booking,
  me,
  reload,
  handoff,
}: {
  initial: CheckAnswers | null;
  consented: boolean;
  /** 예약 대상 → 체크 대상 (#112) */
  target: CheckTarget;
  guardian: GuardianConsent;
  /** 체크할 예약 (대상 고르기 #130) */
  booking: WhoBooking;
  /** 연결한 이름 · 휴대폰 — 보호자 번호와 견준다 (#130) */
  me: Me;
  reload: () => Promise<void>;
  /** '다른 분'에게 보낸 예약이면 보낸 뒤 화면 (대상 화면 자리) */
  handoff: boolean;
}) {
  const api = useApi();
  const navigate = useNavigate();
  const today = kstDate(useNow());
  const [answers, setAnswers] = useState<CheckAnswers>(() => ({ ...(initial ?? newAnswers()), target }));
  const [consented, setConsented] = useState(consentedAtStart);
  const [consentInput, setConsentInput] = useState<AppConsentInput>(emptyConsent);
  const guardianOk = guardian.state === "agreed";
  const ctx: CheckContext = { answers, consented, today, guardianOk };
  const [at, setAt] = useState(() => (handoff ? "who" : initial ? resumeAt(ctx) : checkScreens(ctx)[0].id));
  const [fromReview, setFromReview] = useState(false);
  /** 확인 화면에서 고민 분야를 고치러 들어갈 때의 분야 — 바뀌면 새 분야 체크 · 그 자세히를 거쳐 확인으로 (#134 버그: 바로 확인으로 건너뜀) */
  const [editGoal, setEditGoal] = useState<CheckAnswers["goal"]>(null);
  /** 몸 그림 화면 사이에 이어지는 찾는 글 · '많이 고른' 더하기 (#131, 저장 안 함) */
  const [bodySession, setBodySession] = useState(newBodySession);
  /** '다른 부위는 어떠세요?'에서 부위 화면으로 들어왔음 — 그 부위 화면의 ‹ 이전은 다시 그 화면으로 (#132) */
  const [viaMore, setViaMore] = useState(false);
  /** 몸 그림 확인 '이렇게 보낼게요'에서 부위를 고치러 들어왔음 — 그 부위의 ‹ 이전 · 마친 뒤는 다시 확인으로 (#134, 원문 b81Edit ret 'map' :22222 · b81Back :22213) */
  const [viaMap, setViaMap] = useState(false);
  /** 몸 그림 확인을 마쳤나 (원문 b.done) — 고치고 돌아오면 거짓: 아래 단추가 '확인했어요'(두 칸 다 눌러야, b81Done :22224) */
  const [mapConfirmed, setMapConfirmed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** 잠깐 보이는 알림 (원문 toast — 2.2초 뒤 · 화면이 바뀌면 사라짐) */
  const [toast, setToast] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const screens = checkScreens(ctx);
  // 답을 고쳐 지금 화면이 없어졌으면(예: '불편한 곳 없어요' 뒤 부위 화면) 덜 된 첫 화면으로
  let index = screens.findIndex((s) => s.id === at);
  if (index < 0) index = Math.max(0, screens.findIndex((s) => s.id === firstIncomplete(ctx)));
  const screen = screens[index];
  // 본인 대상 만 14세 미만이면 '만 14세 이상' 대신 보호자 동의를 근거로 (앞 화면에서 받음)
  const minor = minorSelf(factsOf(ctx));
  const consentToSave: AppConsentInput = minor ? { ...consentInput, req: { ...consentInput.req, age: false }, ageByGuardian: true } : consentInput;
  const verdict =
    screen.step === "consent"
      ? reqDone(consentToSave)
        ? { ok: true as const }
        : { ok: false as const, reason: reqMissText(minor) }
      : screen.step === "map" && !mapConfirmed && !(answers.body.ok1 && answers.body.ok2)
        ? { ok: false as const, reason: "위에서 답을 골라 주세요" }
        : canNext(ctx, screen.id);
  // 몸 그림 확인의 ‹ 이전은 몸 그림 단계 앞 화면으로 (원문 ikPrev — k10 앞 단계)
  const prev = fromReview
    ? "review"
    : screen.step === "map"
      ? prevScreen(ctx, "body")
      : screen.step === "region" && viaMap
        ? "map"
        : screen.step === "region" && viaMore
          ? "more"
          : prevScreen(ctx, screen.id);
  /** 확인 화면에서 분야를 바꿨으면 새 분야 체크 → 새로 고른 증상의 자세히는 차례대로, 그 뒤는 확인으로 (이미 답한 증상은 다시 묻지 않음) */
  const goalWalk = (c: CheckContext) => {
    if (!fromReview || editGoal == null || c.answers.goal === editGoal || !(screen.step === "goal" || screen.unit === "goal-check")) return null;
    const list = checkScreens(c);
    const fresh = (x: (typeof list)[number]) => x.step === "goal-check" || (x.arg != null && Object.keys(c.answers.body.picks[x.arg] ?? {}).every((k) => k === "fromGoalCheck"));
    // 새 증상의 자세히는 첫 질문(언제부터)부터 그 증상 끝까지 — 답을 고르면 '빈 증상'이 아니게 되니 같은 증상은 이어서 간다
    for (const n of list.slice(list.findIndex((x) => x.id === screen.id) + 1)) {
      if (n.unit !== "goal-check") return null;
      if (fresh(n) || (n.arg != null && n.arg === screen.arg)) return n.id;
    }
    return null;
  };
  const walkTo = goalWalk(ctx);
  /** 골랐지만 아직 마치지 않은 부위 (몸 그림 · 다른 부위 화면의 'n곳 (더) 고름') */
  const undone = screen.step === "body" || screen.step === "more" ? undoneRegions(answers) : [];

  // 지금 화면이 목록에서 빠졌으면 고른 대신 화면에 자리를 고정한다 (답이 바뀌어도 화면이 저절로 옮겨 가지 않게)
  useEffect(() => {
    if (at !== screen.id) setAt(screen.id);
  }, [at, screen.id]);

  // 이어서 하기 저장 — 앱 동의 뒤부터. 만 14세 미만이면 보호자 동의 뒤부터 (#112, 서버도 거절)
  const holdForGuardian = needsGuardian(answers, today) && !guardianOk;
  useEffect(() => {
    if (!consented || holdForGuardian || handoff) return;
    api.check.saveDraft({ ...answers, at: screen.id }).catch((e) => setError(errorMessage(e)));
  }, [api, answers, consented, holdForGuardian, handoff, screen.id]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // 화면이 바뀌면 제목으로 초점 · 맨 위로 (화면 읽기 프로그램이 새 질문을 읽는다)
  useEffect(() => {
    if (!moved.current) return;
    headingRef.current?.focus();
    window.scrollTo?.({ top: 0 });
  }, [screen.id]);

  const go = (id: string, how: "next" | "prev" | "edit" = "next") => {
    setBodySession((s) => moveBodySession(s, screen, screens.find((x) => x.id === id), how, pickedIds(answers)));
    // 다른 부위 화면에서 부위로 들어가면 표시, 몸 그림 밖이나 다른 부위 화면으로 가면 지움
    if (screen.step === "more" && id.startsWith("region:")) setViaMore(true);
    else if (id === "more" || !(id.startsWith("region:") || screens.find((x) => x.id === id)?.region != null)) setViaMore(false);
    // 몸 그림 확인에서 부위로 들어가면 표시. 확인으로 [이전]해 오면 마친 확인 (원문 b.ph 'map'은 b.done을 그대로 둠)
    if (screen.step === "map" && id.startsWith("region:")) setViaMap(true);
    else if (!(id.startsWith("region:") || screens.find((x) => x.id === id)?.region != null)) setViaMap(false);
    if (id === "map" && how === "prev") setMapConfirmed(true);
    moved.current = true;
    setError("");
    setToast("");
    setAt(id);
  };

  const onNext = async () => {
    if (!verdict.ok || busy) return;
    setBusy(true);
    setError("");
    try {
      let c = ctx;
      if (screen.step === "consent") {
        await api.link.saveConsent(consentToSave);
        setConsented(true);
        c = { ...ctx, consented: true };
      }
      if (screen.step === "review") {
        await api.check.submit(answers);
        navigate("/", { replace: true });
        return;
      }
      // 다음 화면은 지금 목록에서 고른다 (동의 화면은 동의하면 목록에서 빠지므로)
      let to = fromReview ? walkTo ?? firstIncomplete(c) : nextScreen(ctx, screen.id);
      // 몸 그림 (#132, 원문 nextReg · b81Go): 부위의 마지막 질문을 마치면 그 부위는 '답함' → 아직 안 한 부위, 없으면 '다른 부위는 어떠세요?'
      if (screen.region != null && screens.find((x) => x.id === to)?.region !== screen.region) {
        const a = markDone(answers, screen.region);
        if (a !== answers) setAnswers(a);
        const left = undoneRegions(a);
        if (viaMap && !left.length) {
          // 몸 그림 확인에서 고치러 들어간 부위를 마침 → 다시 확인으로, 이번에는 '확인했어요'를 눌러야 (원문 b81Edit → nextReg → 'map' · done 0)
          to = "map";
          setMapConfirmed(false);
        } else if (!fromReview || left.length) to = left.length ? `region:${left[0]}` : "more";
      }
      if (undone.length) to = `region:${undone[0]}`;
      else if (screen.step === "body" && answers.body.regions.length && !answers.body.none && !fromReview) to = "more";
      // 몸 그림 확인은 앞으로 갈 때 건너뛴다 (원문 v12.58 :26908 · :27385 — [더 없어요 · 다음]이면 바로 다음 단계)
      if (to === "map" && !(screen.region != null && viaMap)) to = nextScreen(ctx, "map");
      if (screen.step === "map") setMapConfirmed(true);
      if (to) go(to);
      if (to === "review") {
        setFromReview(false);
        setEditGoal(null);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const props: ScreenProps = { screen, facts: factsOf(ctx), answers, onChange: setAnswers };
  /** 부위 화면을 연다 — 답한 부위 고치기 · 자주 놓치는 것 (찾는 글은 비우고, '많이 고른'은 세지 않는다) */
  const openRegion = (ri: number) => go(`region:${ri}`, "edit");
  /** '없어요 · 몸 그림 확인' · 고른 뒤 '불편한 곳이 없어요' (원문 b81None :22209) — 고른 부위 · 답은 그대로, 남은 부위는 마친 것으로 두고 넘어간다.
   *  아직 답한 곳이 하나도 없으면 지우지 않고 알림만 (원문 :28375-28379) */
  const finishFigure = () => {
    if (!doneOf(answers).length && !pickedIds(answers).length) {
      setToast("불편한 부위를 누르거나 ‘불편한 곳 없어요’를 눌러 주세요");
      return;
    }
    const a = finishBody(answers);
    setAnswers(a);
    const c = { ...ctx, answers: a };
    let to = nextScreen(c, "more");
    if (to === "map") to = nextScreen(c, "map"); // 몸 그림 확인은 앞으로 갈 때 건너뜀
    if (to) go(to);
  };
  const who = useWho({ facts: props.facts, answers, setAnswers, booking, me, reload, onHandoff: reload, setError, notify: setToast });
  const body = (() => {
    switch (screen.step) {
      case "who":
        return handoff ? <HandoffBody booking={booking} /> : who.body;
      case "guardian":
        return <GuardianScreen facts={props.facts} guardian={guardian} reload={reload} own={me.phone} />;
      case "birth":
        return <BirthScreen {...props} onEnter={onNext} />;
      case "consent":
        return <ConsentScreen value={consentInput} onChange={setConsentInput} minor={minor} />;
      case "basic":
        return <BasicScreen {...props} />;
      case "start":
        return <StartScreen {...props} />;
      case "goal":
        return <GoalScreen {...props} />;
      case "goal-check":
        return <GoalCheckScreen {...props} />;
      case "body":
        return <BodyScreen {...props} onOpen={openRegion} onNone={finishFigure} />;
      case "more":
        return (
          <MoreScreen
            {...props}
            onOpen={openRegion}
            onMiss={(ri, q) => {
              // 자주 놓치는 것 (원문 b81Miss): 그 부위를 고르고 그 말로 찾는다
              if (!answers.body.regions.includes(ri)) setAnswers(toggleRegion(answers, ri));
              openRegion(ri);
              setBodySession((s) => ({ ...s, q }));
            }}
            onNone={finishFigure}
          />
        );
      case "map":
        return (
          <MapScreen
            {...props}
            confirmed={mapConfirmed}
            onOpen={(ri) => {
              // 원문 b81Edit: 고르지 않은 부위도 골라서 연다
              if (!answers.body.regions.includes(ri)) setAnswers(toggleRegion(answers, ri));
              openRegion(ri);
            }}
            onMore={() => go("more")}
          />
        );
      case "region":
        return <RegionScreen {...props} q={bodySession.q} onQ={(q) => setBodySession((s) => ({ ...s, q }))} popAdds={bodySession.popAdds} />;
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
              setEditGoal(answers.goal);
              go(id, "edit");
            }}
          />
        );
      default:
        return isSymptomStep(screen.step) ? <SymptomScreen {...props} /> : null;
    }
  })();

  const label =
    screen.step === "consent"
      ? "동의하고 다음"
      : screen.step === "review"
        ? "보내기"
        : undone.length // 원문 b81Go 단추 (:22178)
          ? `${undone.length}곳 ${screen.step === "more" ? "더 " : ""}고름 · 증상 고르기`
          : screen.step === "more" && !fromReview
            ? "더 없어요 · 다음"
            : screen.step === "map" && !mapConfirmed
              ? "확인했어요" // 원문 b81Done (:22200)
              : fromReview && !walkTo
                ? "다음 · 확인으로"
                : "다음";
  // 진행은 단계로 센다 (원문 ikPos :3664 — #134 버그: 부위 · 증상을 고르면 칸 수가 뛰었다)
  const pg = progressOf(ctx, screen.id);
  const progress = Math.round((pg.n / pg.total) * 100);
  // 대상 화면: 칸이 열리면 아래 [다음] 자리가 칸 안 단추가 된다 (G-ik2) · 다른 분에게 보낸 뒤에는 [다음]을 막는다 (원문 :23970)
  const foot =
    screen.step === "who" && handoff
      ? { label: "다음", disabled: true, hint: HANDOFF_HINT, onNext: () => {} }
      : screen.step === "who"
        ? who.foot
        : null;

  return (
    <QuestionFrame
      titleId="check-title"
      className={screen.step === "who" ? "check--who" : undefined}
      headingRef={headingRef}
      onPrev={prev ? () => go(prev, "prev") : undefined}
      count={`질문 ${pg.n} / ${pg.total}`}
      progress={progress}
      eyebrow={screen.eyebrow}
      title={screen.title}
      titleClassName={isSymptomStep(screen.step) ? "check-title check-title--display" : "check-title"}
      lead={screen.lead}
      hint={foot ? foot.hint : verdict.ok ? null : verdict.reason}
      hintId="check-hint"
      status={toast}
      error={error}
      nextLabel={foot ? foot.label : label}
      nextDisabled={foot ? foot.disabled : !verdict.ok || busy}
      onNext={foot ? foot.onNext : onNext}
    >
      {body}
    </QuestionFrame>
  );
}
