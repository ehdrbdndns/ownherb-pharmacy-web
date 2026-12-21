// /check — 상담 전 체크. 한 화면 한 질문 + 진행 표시 + 이전 / 다음 (시안 선택 ①-A). 휴대폰 · PC 모두 가운데 한 칸.
// 어떤 화면이 어떤 순서로 보이는지는 규칙 모듈(src/rules/check/order.ts)이 정한다. 이 파일은 그리기 · 저장 · 옮기기만 한다.
// 저장: 앱 동의를 한 뒤부터 답이 바뀔 때마다 이어서 하기 저장(api.check.saveDraft). 동의 전에는 생년월일을 저장하지 않는다(N:28116).
// 맨 앞 '누가 상담받으세요?'(#130, WhoScreen)는 고른 대상을 예약에 올린다. '다른 분'에게 보내면 이 기기의 체크는 끝 — 보낸 뒤 화면을 그대로 둔다.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApi, useApiData, useNow } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppConsentInput, CheckAnswers, CheckTarget, GuardianConsent, GuardianHow } from "../../api/types";
import { Button, Card, Sheet, SkeletonScreen } from "../../ui";
import type { CheckFlashState } from "./CheckSlot";
import { kstDate } from "../../rules/date";
import { formatDay } from "../../api/clock";
import { maskName } from "../../rules/link";
import { emptyConsent, reqDone, reqItems } from "../../rules/check/consent";
import { needsGuardian } from "../../rules/check/guardian";
import { moveBodySession, newBodySession } from "../../rules/check/bodySession";
import { doneOf, finishBody, markDone, toggleRegion, undoneRegions } from "../../rules/check/body";
import { canNext, checkScreens, factsOf, firstIncomplete, minorSelf, newAnswers, nextScreen, pickedIds, picksIn, prevScreen, progressOf, resumeAt, skipChkTo, type CheckContext } from "../../rules/check/order";
import { SYM_BY_ID } from "../../rules/check/symptoms";
import {
  BasicScreen,
  BirthScreen,
  BodyScreen,
  ConsentScreen,
  ExtraScreen,
  GoalCheckScreen,
  GoalScreen,
  MapScreen,
  DeepScreen,
  MensDetailScreen,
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
import { GuardianHowBlock, GuardianItem, useGuardianRun } from "./GuardianScreen";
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
  if (status.state === "sent") return <SentScreen />;
  if (status.state === "no-booking" || (status.state === "elsewhere" && !sent))
    return (
      <section className="check">
        <h1>상담 전 체크</h1>
        <Card>
          <p>예약이 확정되면 상담 전 체크를 할 수 있어요.</p>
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
      booking={{ id: bookingId, date: b?.date, time: b?.time ?? "", name: b?.name ?? "", phone: b?.phone ?? "", guardianName: b?.guardianName, target: b?.target ?? "본인" }}
      me={data.link.linked ? { name: data.link.name, phone: data.link.phone } : { name: "", phone: "" }}
      handoff={!!sent}
      reload={reload}
    />
  );
}

/** 체크를 보낸 뒤 화면 — 원문 postDone (:36498-36506): '체크를 보냈어요' · '한약사가 미리 읽고 상담을 준비해요.' · 다음에 할 일 3단계 (사용자 결정 2026-12-21: 보낸 뒤 바로 홈으로 가던 것을 이 화면으로) */
const NEXT_STEPS: [icon: string, title: string, sub: string][] = [
  ["M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "매장에 도착", "입구 태블릿으로"],
  ["M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z", "휴대폰 번호로 방문 등록", "태블릿에 번호 입력"],
  ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2", "대기", "한약사가 불러요"],
];
function SentScreen() {
  return (
    <section className="check check-sent glow-host">
      {/* 원문 순서: 큰 체크 원(.bigcheck :223) → 제목 '체크를<br>보냈어요.' → 안내 → 다음에 할 일 카드 */}
      <div className="check-sent-mark" aria-hidden="true">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5 9-10" />
        </svg>
      </div>
      {/* 원문 b8title (A N:58050): 화면 첫 큰 제목 뒤 금빛 번짐 */}
      <h1 className="check-sent-title glow">
        {"체크를 "}
        <br />
        보냈어요.
      </h1>
      <p className="check-sent-lead">한약사가 미리 읽고 상담을 준비해요.</p>
      <Card className="check-sent-next">
        <h2 className="check-sent-h">다음에 할 일</h2>
        <ol className="check-sent-ol">
          {NEXT_STEPS.map(([d, t, sub], i) => (
            <li key={t}>
              <span className={i === 1 ? "check-sent-ic is-on" : "check-sent-ic"} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d={d} />
                </svg>
                <span className="check-sent-no">{i + 1}</span>
              </span>
              <b>{t}</b>
              <small>{sub}</small>
            </li>
          ))}
        </ol>
        {/* 원문 단추는 기본 .kb(카드 바탕 · 테두리) — 꽉 찬 강조색 아님 · 글자도 원문 '처음 화면으로'(사용자 결정 2026-12-21) */}
        <Link to="/" className="ui-btn ui-btn--secondary ui-btn--block">
          처음 화면으로
        </Link>
      </Card>
    </section>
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
  const guardianOk = guardian.state === "agreed";
  const [consented, setConsented] = useState(consentedAtStart);
  const [answers, setAnswers] = useState<CheckAnswers>(() => {
    const a: CheckAnswers = { ...(initial ?? newAnswers()), target };
    // 돌아갈 곳(ret)은 저장한 자리에서 다시 열 때만 — 앞에 덜 된 화면이 있어 다른 자리로 열리면 버린다
    if (a.ret && (!a.at || resumeAt({ answers: a, consented: consentedAtStart, today, guardianOk }) !== a.at)) delete a.ret;
    return a;
  });
  const [consentInput, setConsentInput] = useState<AppConsentInput>(emptyConsent);
  /** 보호자 동의 방법 — 아이 대상은 '보호자가 함께 있어요'가 기본 (#112 · 원문 화면 덤프 ik-consent) */
  const [how, setHow] = useState<GuardianHow | null>(guardian.how ?? (target === "kid" ? "here" : null));
  const guardianRun = useGuardianRun(reload);
  /** 사용자 결정(2026-12-21): '보호자가 함께 있어요'에서 켠 [필수] 보호자 동의 — 저장 전. [다음]을 누를 때 서버에 저장한다 */
  const [guardTick, setGuardTick] = useState(false);
  const guardOn = guardianOk || (how === "here" && guardTick);
  // 대상을 바꾸면 보호자 동의 방법도 처음으로 (앞 대상의 보호자 요청은 서버가 지운다, #130)
  const lastTarget = useRef(answers.target);
  useEffect(() => {
    if (lastTarget.current === answers.target) return;
    lastTarget.current = answers.target;
    setHow(answers.target === "kid" ? "here" : null);
    setGuardTick(false);
  }, [answers.target]);
  // 동의 화면 막힘 글도 순서 규칙 하나가 정한다 (consentVerdict) — 지금 고른 방법 · 켜지 않은 앱 필수 수를 함께 넘긴다
  const minorNow = minorSelf(factsOf({ answers, consented, today, guardianOk }));
  const appLeft = consented ? 0 : reqItems(minorNow).filter((c) => !consentInput.req[c.k as keyof AppConsentInput["req"]]).length;
  const ctx: CheckContext = { answers, consented, today, guardianOk: guardOn, guardian, how, appLeft };
  const [at, setAt] = useState(() => (handoff ? "who" : initial ? resumeAt(ctx) : checkScreens(ctx)[0].id));
  // 분야 추가 확인을 화면 높이에 맞게 나눈 화면 (사용자 결정 2026-12-21 · 원문 pageChk :35485) — gSub −1은 마지막 화면(뒤에서 ‹ 이전으로 돌아옴)
  const [gSub, setGSub] = useState(0);
  const [gPages, setGPages] = useState(1);
  /** 몸 그림 화면 사이에 이어지는 찾는 글 · '많이 고른' 더하기 (#131, 저장 안 함) */
  const [bodySession, setBodySession] = useState(newBodySession);
  /** 고치러 들어간 화면에서 돌아갈 곳 (#134, answers.ret로 저장 — 다시 열어도 남는다) */
  const ret = answers.ret;
  const fromReview = !!ret?.review;
  /** 몸 그림 확인 '이렇게 보낼게요'를 마쳤나 (원문 b.done, answers.body.confirmed로 저장) — 고치러 갔다 오면 거짓: 아래 단추가 '확인했어요'(두 칸 다 눌러야, b81Done :22224) */
  const mapConfirmed = answers.body.confirmed !== false;
  const setRet = (r: CheckAnswers["ret"]) =>
    setAnswers((x) => {
      const { ret: _r, ...rest } = x;
      return r && (r.review || r.via) ? { ...rest, ret: r } : rest;
    });
  const setMapConfirmed = (v: boolean) => setAnswers((x) => ((x.body.confirmed !== false) === v ? x : { ...x, body: { ...x.body, confirmed: v } }));
  const [busy, setBusy] = useState(false);
  /** '여기까지 보낼까요?' 확인 칸 (원문 f3-sv :54571) */
  const [askSend, setAskSend] = useState(false);
  /** 아이 성장 상담 확인 칸 (원문 md.type 'toChild' :3116) */
  const [askKid, setAskKid] = useState(false);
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
    screen.step === "map" && !mapConfirmed && !(answers.body.ok1 && answers.body.ok2)
      ? { ok: false as const, reason: "두 가지를 확인하고 ‘확인했어요’를 눌러 주세요" } // 원문 ikCan 몸 그림 'map' (:22233)
      : canNext(ctx, screen.id);
  // 몸 그림 확인의 ‹ 이전은 몸 그림 단계 앞 화면으로 (원문 ikPrev — 몸 그림 앞 단계)
  const prev = fromReview
    ? "review"
    : screen.step === "map"
      ? prevScreen(ctx, "body")
      : screen.step === "region" && ret?.via
        ? ret.via
        : // 분야 카드 화면은 문 탭을 위에 같이 보이므로 ‹ 이전은 문 화면을 건너뛴다 (사용자 결정 2026-12-18)
          screen.step === "goal"
          ? prevScreen(ctx, "start")
          : prevScreen(ctx, screen.id);
  /** 확인 화면에서 분야를 바꿨으면 새 분야 체크 → 새로 고른 증상의 자세히는 차례대로, 그 뒤는 확인으로 (이미 답한 증상은 다시 묻지 않음) */
  const goalWalk = (c: CheckContext) => {
    const editGoal = ret?.review?.goal;
    if (editGoal == null || c.answers.goal === editGoal || !(screen.step === "goal" || screen.unit === "goal-check")) return null;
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

  /** 화면 옮기기. review = 확인 화면의 [고치기]로 들어감 */
  const go = (id: string, how: "next" | "prev" | "edit" = "next", review?: CheckAnswers["goal"]) => {
    setBodySession((s) => moveBodySession(s, screen, screens.find((x) => x.id === id), how, pickedIds(answers)));
    // 돌아갈 곳: 확인 화면으로 가면 지움. 다른 부위 · 몸 그림 확인에서 부위로 들어가면 그 화면 (원문 b.ret 'more' · b81Edit 'map'),
    // 몸 그림 밖이나 다른 부위 화면으로 가면 그 표시만 지움 (확인 화면에서 고치는 중이면 그건 남김)
    const toRegion = id.startsWith("region:") || screens.find((x) => x.id === id)?.region != null;
    const via = (screen.step === "more" || screen.step === "map") && id.startsWith("region:") ? screen.step : toRegion && id !== "more" ? ret?.via : undefined;
    setRet(id === "review" ? undefined : { review: review !== undefined ? { goal: review } : ret?.review, via });
    // 몸 그림 확인에서 부위를 고치러 가면 확인이 풀린다 (원문 b81Edit done 0 :22222). ‹ 이전으로 확인에 와도 그대로 (b81Back)
    if (screen.step === "map" && id.startsWith("region:")) setMapConfirmed(false);
    moved.current = true;
    setError("");
    setToast("");
    setGSub(how === "prev" ? -1 : 0);
    setGPages(1);
    setAt(id);
  };
  /** 분야 추가 확인 안에서 지금 화면 번호 · 한 화면 넘기기 (넘기면 제목으로 초점 · 맨 위로) */
  const gCur = gSub < 0 ? gPages - 1 : Math.min(gSub, gPages - 1);
  const gTurn = (d: 1 | -1) => {
    setGSub(gCur + d);
    setError("");
    headingRef.current?.focus();
    window.scrollTo?.({ top: 0 });
  };

  const onNext = async () => {
    if (!verdict.ok || busy) return;
    if (screen.step === "goal-check" && gCur < gPages - 1) return gTurn(1);
    setBusy(true);
    setError("");
    try {
      let c = ctx;
      // 보호자 동의를 먼저 저장 (앱 동의의 '보호자 동의로 대신'은 보호자 동의가 있어야 서버가 받는다)
      if (screen.step === "consent" && how === "here" && guardTick && !guardianOk && needsGuardian(answers, today)) {
        await api.check.agreeGuardianHere();
        await reload();
      }
      if (screen.step === "consent" && !consented) {
        await api.link.saveConsent(consentToSave);
        setConsented(true);
        c = { ...ctx, consented: true };
      }
      if (screen.step === "review") {
        await api.check.submit(answers);
        await reload(); // 보낸 상태로 다시 불러 '체크를 보냈어요' 화면을 띄운다
        return;
      }
      // 다음 화면은 지금 목록에서 고른다 (동의 화면은 동의하면 목록에서 빠지므로)
      let to = fromReview ? walkTo ?? firstIncomplete(c) : nextScreen(ctx, screen.id);
      // 몸 그림 (#132, 원문 nextReg · b81Go): 부위의 마지막 질문을 마치면 그 부위는 '답함' → 아직 안 한 부위, 없으면 '다른 부위는 어떠세요?'
      if (screen.region != null && screens.find((x) => x.id === to)?.region !== screen.region) {
        const a = markDone(answers, screen.region);
        if (a !== answers) setAnswers(a);
        const left = undoneRegions(a);
        if (ret?.via === "map" && !left.length) {
          // 몸 그림 확인에서 고치러 들어간 부위를 마침 → 다시 확인으로, 이번에는 '확인했어요'를 눌러야 (원문 b81Edit → nextReg → 'map' · done 0)
          to = "map";
        } else if (!fromReview || left.length) to = left.length ? `region:${left[0]}` : "more";
      }
      if (undone.length) to = `region:${undone[0]}`;
      else if (screen.step === "body" && answers.body.regions.length && !answers.body.none && !fromReview) to = "more";
      // 몸 그림 확인은 앞으로 갈 때 건너뛴다 (원문 v12.58 :26908 · :27385 — [더 없어요 · 다음]이면 바로 다음 단계)
      if (to === "map" && !(screen.region != null && ret?.via === "map")) to = nextScreen(ctx, "map");
      // 확인을 마침: '확인했어요'(원문 b81Done :22224) · 다른 부위 '더 없어요 · 다음'(b81None이 확인 칸을 채워 b81Done까지 :27380-27386)
      if (screen.step === "map" || (screen.step === "more" && to !== "map" && !to?.startsWith("region:"))) setMapConfirmed(true);
      if (to) go(to);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const props: ScreenProps = { screen, facts: factsOf(ctx), answers, onChange: setAnswers };
  /** 확인 화면 예약 줄 (원문 '예약' 줄 :3096 — 가린 이름 · 오늘 | 날짜 시각 · 첫 방문) */
  const bookingLine = booking.time ? `${maskName(booking.name)} · ${!booking.date || booking.date === today ? "오늘" : formatDay(booking.date)} ${booking.time} · 첫 방문` : undefined;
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
    setMapConfirmed(true); // 원문 b81None → b81Done (:27380-27386)
    const c = { ...ctx, answers: a };
    let to = nextScreen(c, "more");
    if (to === "map") to = nextScreen(c, "map"); // 몸 그림 확인은 앞으로 갈 때 건너뜀
    if (to) go(to);
  };
  /** 보호자 거절 뒤 [처음 화면으로] (원문 ikReset :28205): 서버의 보호자 기록 · 이어서 하기 답을 지우고 첫 화면부터 */
  const restart = () =>
    void guardianRun.run(
      () => api.check.restartCheck(),
      () => {
        const a: CheckAnswers = { ...newAnswers(), target: answers.target };
        setAnswers(a);
        setHow(null);
        moved.current = true;
        setError("");
        setAt(checkScreens({ answers: a, consented, today, guardianOk: false })[0].id);
      },
    );
  const who = useWho({ facts: props.facts, answers, setAnswers, booking, me, reload, onHandoff: reload, setError, notify: setToast });
  const body = (() => {
    switch (screen.step) {
      case "who":
        return handoff ? <HandoffBody booking={booking} /> : who.body;
      case "birth":
        return <BirthScreen {...props} onEnter={onNext} />;
      case "consent":
        return (
          <ConsentScreen
            value={consentInput}
            onChange={setConsentInput}
            minor={minor}
            app={!consented}
            counts
            guard={
              needsGuardian(answers, today)
                ? {
                    on: guardOn,
                    refused: guardian.state === "refused",
                    block: <GuardianHowBlock facts={props.facts} guardian={guardian} reload={reload} own={me.phone} how={how} setHow={setHow} guardianRun={guardianRun} onRestart={restart} />,
                    item: <GuardianItem guardian={guardian} setHow={setHow} guardianRun={guardianRun} checked={guardOn} onToggle={setGuardTick} />,
                    onAll: how === "here" && guardian.state !== "refused" && !guardianOk ? setGuardTick : undefined,
                  }
                : undefined
            }
          />
        );
      case "basic":
        return <BasicScreen {...props} />;
      case "start":
        return <StartScreen {...props} onGoal={() => go("goal")} />;
      case "goal":
        return <GoalScreen {...props} onBody={() => go("start")} />;
      case "goal-check":
        return <GoalCheckScreen {...props} paging={{ sub: gSub, onPages: setGPages }} />;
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
            onMore={() => {
              setMapConfirmed(false); // 원문 b81More done 0 (:22221)
              go("more");
            }}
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
        return <MensScreen {...props} onGo={(id) => go(id)} />;
      case "deep":
        return <DeepScreen {...props} />;
      case "mens-detail":
        return <MensDetailScreen {...props} />;
      case "preg":
        return <PregScreen {...props} />;
      case "review":
        return (
          <ReviewScreen
            booking={bookingLine}
            facts={props.facts}
            answers={answers}
            onEdit={(id) => go(id, "edit", answers.goal)}
          />
        );
      default:
        return isSymptomStep(screen.step) ? <SymptomScreen {...props} /> : null;
    }
  })();

  // 여기까지 보내기 (원문 '저장' → '여기까지 보내기' :54561-54571): 누구 · 동의 · 확인 화면에는 없다(원문 NOSAVE :25530).
  // 앱 동의 · 보호자 동의 전에는 보낼 답을 저장할 수 없어 숨긴다 (원문은 생년월일 화면에도 보이지만 동의 전 — 판단)
  const canSend = !handoff && consented && !holdForGuardian && !["who", "consent", "review"].includes(screen.step);
  const sendPartial = async () => {
    setBusy(true);
    try {
      await api.check.sendPartial({ ...answers, at: screen.id });
      const flash: CheckFlashState = { checkToast: "저장했어요 · 앱 홈의 ‘상담 전 체크 이어서 하기’로 이어서 해요" }; // 원문 saveNow 알림 :25581
      navigate("/", { replace: true, state: flash });
    } catch (e) {
      setAskSend(false);
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const sendBox = askSend && (
    <Sheet title="여기까지 보낼까요?" text="지금까지 쓴 답을 보내요. 남은 질문은 상담 때 여쭤봐요." onClose={() => setAskSend(false)}>
      <div className="ui-sheet-row">
        <Button variant="secondary" onClick={() => setAskSend(false)}>
          계속 쓰기
        </Button>
        <Button autoFocus disabled={busy} onClick={() => void sendPartial()}>
          보내기
        </Button>
      </div>
    </Sheet>
  );

  /** 분야 추가 확인 · 증상 화면 — 원문 pro56 [이 단계 건너뛰기] (:20292 · :20294 · :26850).
   *  원문의 '더 자세히 · 건너뛰어도 상담 때 한약사와 해요' 글은 빼고 단추 하나만 (사용자 결정 2026-12-21 — 줄이 너무 커서 스크롤이 생김, 같은 말은 누른 뒤 알림에 있음).
   *  자리는 화면마다 같게 아래 [이전 / 다음] 띠 바로 위 (사용자 결정 2026-12-21).
   *  이름: 분야 추가 확인은 '추가 질문 모두 건너뛰기', 증상 화면은 넘어갈 것이 보이게 '남은 증상 n개 건너뛰기' (사용자 결정 2026-12-21 — 원문 '이 단계'는 지금 화면만으로 읽힘) */
  const leftSyms = screen.step === "deep" ? new Set(screens.slice(index).filter((s) => s.step === "deep" && s.unit === "goal-check").map((s) => s.arg)).size : 0;
  const skipStrip =
    screen.unit === "goal-check" && !fromReview ? (
      <div className="check-skip check-skip--foot">
        <Button
          variant="quiet"
          onClick={() => {
            const a: CheckAnswers = { ...answers, skipChk: true };
            setAnswers(a);
            const to = skipChkTo({ ...ctx, answers: a });
            if (to) go(to);
            setToast("추가 질문은 상담 때 한약사와 함께 해요");
          }}
        >
          {leftSyms ? `남은 증상 ${leftSyms}개 건너뛰기` : "추가 질문 모두 건너뛰기"}
        </Button>
      </div>
    ) : null;

  // 아이 성장 상담 줄 — 어른(만 19세 이상) 본인일 때 분야 카드 아래 · 불편한 곳 문을 고른 문 화면 아래 (원문 childBtn :3084 · :28705 · :28713, 문구 :14321).
  // 바꾸기는 대상 화면의 아이 이름 칸으로 — 예약 대상을 바꾸려면 아이 이름이 있어야 해서 (원문은 바로 동의 화면 :3151 — 판단)
  const growthAge = factsOf(ctx).age;
  const growth =
    answers.target === "self" && growthAge != null && growthAge >= 19 && (screen.step === "goal" || (screen.step === "start" && answers.start === "body")) ? (
      <button type="button" className="ui-chip check-choice check-growth" onClick={() => setAskKid(true)}>
        <span className="check-choice-text">
          <span className="check-choice-title">아이 성장 상담이 필요하신가요?</span>
          <span className="check-choice-desc">자녀분 상담으로 바꾸면 아이 기준 질문으로 이어져요</span>
        </span>
      </button>
    ) : null;
  const kidBox = askKid && (
    <Sheet title="자녀분 상담으로 바꿀까요?" text="아이 키성장은 아이 기준으로 질문이 이어져요. 대상을 '자녀'로 바꾸고, 보호자 동의와 아이 정보를 다시 받을게요." onClose={() => setAskKid(false)}>
      <div className="ui-sheet-row">
        <Button variant="secondary" onClick={() => setAskKid(false)}>
          취소
        </Button>
        <Button
          autoFocus
          onClick={() => {
            setAskKid(false);
            go("who", "prev");
            who.openKidFromGrowth();
          }}
        >
          자녀 상담으로 바꾸기
        </Button>
      </div>
    </Sheet>
  );

  // 몸 그림 증상 자세히의 마지막 질문: 같은 부위에 증상이 더 있으면 '다음 · 증상', 없으면 '이 부위 끝 · 다음' (원문 b81AnsNext :22193)
  const after = screens[index + 1];
  const symEnd = screen.region != null && (screen.step === "deep" || isSymptomStep(screen.step)) && after?.arg !== screen.arg;
  const regionPicks = screen.step === "region" ? picksIn(answers, Number(screen.arg)).length : 0;
  const label =
    screen.step === "review"
      ? "제출하기" // 원문 k-foot :3112
      : screen.step === "region"
        ? regionPicks
          ? `다음 · ${regionPicks}개 선택` // 원문 b81SymNext (:22184) 'n개 고름 · 다음' — 평범한 말로 (사용자 결정 2026-12-21)
          : "증상 없음" // 원문 ‘고를 것 없음 · 다음’ — '이 부위 빼기'와 합침 (사용자 결정 2026-12-21)
        : symEnd
          ? after?.region === screen.region && after.arg
            ? `다음 · ${SYM_BY_ID[after.arg].t}`
            : "이 부위 끝 · 다음"
          : undone.length // 원문 b81Go 단추 (:22178)
          ? `${undone.length}곳 ${screen.step === "more" ? "더 " : ""}고름 · 증상 고르기`
          : screen.step === "more" && !fromReview
            ? "더 없어요 · 다음"
            : screen.step === "map" && !mapConfirmed
              ? "확인했어요" // 원문 b81Done (:22200)
              : fromReview && !walkTo
                ? "확인으로 돌아가기" // 원문 k-foot :3112
                : "다음";
  // 진행은 단계로 센다 (원문 ikPos :3664 — #134 버그: 부위 · 증상을 고르면 칸 수가 뛰었다)
  const pg = progressOf(ctx, screen.id);
  // 분야 추가 확인을 나눴으면 맨 위 진행 줄이 나눈 화면마다 조금씩 찬다 — 따로 된 '분야 질문 n / N' 막대 대신 (사용자 결정 2026-12-21)
  const gSplit = screen.step === "goal-check" && gPages > 1;
  const progress = Math.round(((gSplit ? pg.n - 1 + (gCur + 1) / gPages : pg.n) / pg.total) * 100);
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
      onPrev={screen.step === "goal-check" && gCur > 0 ? () => gTurn(-1) : prev ? () => go(prev, "prev") : undefined}
      count={`질문 ${pg.n} / ${pg.total}${gSplit ? ` · 분야 질문 ${gCur + 1} / ${gPages}` : ""}`}
      progress={progress}
      strip={{
        top: canSend ? (
          <Button variant="secondary" className="check-send" onClick={() => setAskSend(true)}>
            여기까지 보내기
          </Button>
        ) : undefined,
      }}
      // 분야 추가 확인을 나눴으면 윗줄에 '분야 추가 확인 · 1 / 2' (증상 화면의 '증상 i / n'과 같은 꼴 · 사용자 결정 2026-12-21)
      eyebrow={gSplit ? `${screen.eyebrow} · ${gCur + 1} / ${gPages}` : screen.eyebrow}
      chip={answers.target === "kid" ? "아이 기준" : undefined}
      title={screen.title}
      // 대상(분야 · 부위) 이름 제목은 크게 — 분야 추가 확인도 몸 그림 증상 화면과 같은 크기. 증상 화면은 묻는 문장이라 보통 크기 (사용자 결정 2026-12-21)
      titleClassName={(isSymptomStep(screen.step) && screen.region != null) || screen.step === "goal-check" ? "check-title check-title--display" : "check-title"}
      lead={screen.lead}
      hint={foot ? foot.hint : verdict.ok ? null : verdict.reason}
      hintId="check-hint"
      status={toast}
      error={error}
      nextLabel={foot ? foot.label : label}
      nextDisabled={foot ? foot.disabled : !verdict.ok || busy}
      onNext={foot ? foot.onNext : onNext}
      footTop={skipStrip}
    >
      {body}
      {growth}
      {sendBox}
      {kidBox}
    </QuestionFrame>
  );
}
