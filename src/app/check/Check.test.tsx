// 상담 전 체크 첫 길 — 불편한 곳으로 시작 (티켓 #109). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { AppConsentInput } from "../../api/types";
import { createMemoryMock } from "../../mock";
import { newAnswers } from "../../rules/check/order";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김지수", phone: "010-1234-5678" };

/** 앱 연결 + 내일 11:00 확정 예약을 미리 채운 가짜 구현 (예약 화면은 #107 시험이 맡는다) */
function withBooking() {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: NOW.toISOString() }]);
  return mock;
}

const REQ_ONLY: AppConsentInput = {
  req: { age: true, basic: true, sens: true },
  opt: { noti: false, track: false, hq: false, mkt: false, wear: false },
};

const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
/** 아래 단추 — 다음 · 몸 그림의 'n곳 (더) 고름 · 증상 고르기' · '더 없어요 · 다음' (#132) */
const next = () => screen.getByRole("button", { name: /^(다음|확인으로 돌아가기|\d+곳 (더 )?고름 · 증상 고르기|더 없어요 · 다음|다음 · \d+개 선택|증상 없음|이 부위 끝 · 다음|다음 · .+)$/ });

/** 1순위 고민 뒤 ~ 확인 앞 (#110): 하루 시계 → 생활 4화면 → 건강 · 질병 → 안전 7문항 */
async function throughHealth(user: UserEvent) {
  expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
  // 하루 시계 4화면: 잠 23시 → 7시 (아래 두 칸) · 식사 · 커피 · 불편한 때는 비워 둔다 (사용자 결정 2026-12-21)
  await user.selectOptions(screen.getByRole("combobox", { name: "잠드는 시각" }), "23");
  await user.selectOptions(screen.getByRole("combobox", { name: "일어나는 시각" }), "7");
  for (let i = 0; i < 4; i++) await user.click(next());

  expect(await h1("식사 · 소변")).toBeInTheDocument();
  await user.click(next()); // 비워 둬도 넘어간다
  expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
  expect(screen.getByText("하루 시계에서 가져왔어요")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "8시간" })).toHaveAttribute("aria-pressed", "true"); // 시계 값이 막대에 미리 놓인다
  await user.click(next());
  expect(await h1("술 · 담배 · 최근 변화")).toBeInTheDocument();
  // 시계에 커피를 안 칠했으면 '안 마심'이 미리 골라져 있다
  expect(within(screen.getByRole("group", { name: /커피.*하루 시계에서 가져왔어요/ })).getByRole("button", { name: "안 마심" })).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByRole("button", { name: /해당 없으면 한 번에 고르기/ }));
  expect(screen.getByText(/모두 답했어요/)).toBeInTheDocument();
  await user.click(next());
  expect(await h1("평소 몸의 경향")).toBeInTheDocument();
  await user.click(next());

  expect(await h1("진단받은 질환 · 해당하는 것 모두")).toBeInTheDocument();
  expect(next()).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "없음" }));
  await user.click(next());
  expect(await h1("복용 · 안전 확인")).toBeInTheDocument();
  expect(next()).toBeDisabled();
  await user.click(screen.getByRole("button", { name: /^아래 \d+개 모두 아니요$/ }));
  await user.click(next());
}

describe("상담 전 체크 — 불편한 곳으로 시작", () => {
  it("생년월일 → 앱 동의 → 기본정보 → 몸 그림 → 증상 자세히 → 1순위 고민 → 확인 → 보내기 → 홈 '체크를 보냈어요'", async () => {
    // 앱 동의를 아직 안 한 사람은 홈에 못 온다(동의 설정으로 감, 2026-12-18) — 주소로 /check에 바로 온 경우 체크 안에서 받는다
    const { user, api } = renderApp({ now: NOW, mock: withBooking(), path: "/check" });

    // 누가 상담받으세요? (#130) — 본인이 골라져 있다
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", expect.stringMatching(/^질문 1 \//));
    // 원문 휴대폰 체크 틀 (#135 사용자 결정): 탭 · '질문 n / N' 글 없음 · 아래 띠 '이전 / 다음' — 첫 화면의 이전은 홈으로
    expect(screen.queryByRole("navigation", { name: "주 메뉴" })).toBeNull();
    expect(screen.queryByText(/질문 \d+ \/ \d+/)).toBeNull();
    expect(within(document.querySelector(".check-strip") as HTMLElement).getByRole("link", { name: "이전" })).toHaveAttribute("href", "/");
    await user.click(next());

    // 생년월일 — 동의 전에는 저장하지 않는다
    expect(await h1("생년월일")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", expect.stringMatching(/^질문 2 \//));
    expect(within(document.querySelector(".check-strip") as HTMLElement).getByRole("button", { name: "이전" })).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    expect(screen.getByText("만 36세 · 30대 중반")).toBeInTheDocument();
    await user.click(next());

    // 체크 안 동의 화면 — 원문 ik-consent 제목 · [다음] · 남은 필수 수 (#135)
    expect(await h1("정보 이용에 동의해 주세요")).toBeInTheDocument();
    expect(await api.check.draft()).toBeNull();
    expect(await api.link.consent()).toBeNull();
    const agree = next();
    expect(screen.getByText("필수 동의 3개가 남았어요")).toBeInTheDocument();
    expect(screen.getByText("0 / 3 동의")).toBeInTheDocument();
    expect(screen.getByText("0 / 5 동의")).toBeInTheDocument();
    // 'n / N 동의' 앞 점 줄 (원문 g2-dots :35089) — 필수 3 · 선택 5, 켠 만큼 채움
    expect([...document.querySelectorAll(".check-sub-dots")].map((d) => d.children.length)).toEqual([3, 5]);
    expect(document.querySelectorAll(".check-sub-dots i.is-on")).toHaveLength(0);
    // R4: 건강 앱 선택 동의는 남기되 지금은 연결 기능이 없음을 밝힌다
    expect(screen.getByRole("checkbox", { name: /워치 · 건강 앱 기록 보내기/ })).toHaveAccessibleDescription(/연결할 수 있게 되면 그때부터 쓰여요/);
    expect(agree).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: /만 14세 이상입니다/ }));
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    await user.click(agree);

    expect(await h1("기본정보")).toBeInTheDocument();
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: false } });
    expect(await api.check.draft()).toMatchObject({ birth: "19900501" });
    // 기본정보 한 화면 (#133): 성별 · 키 · 몸무게를 다 적어야 다음
    await user.click(screen.getByRole("button", { name: "남자" })); // 여자 만 15~55세는 생리 · 임신 화면이 더 붙는다 (CheckGoal.test.tsx)
    expect(next()).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: /^키/ }), "174");
    await user.type(screen.getByRole("textbox", { name: /^몸무게/ }), "72.5");
    await user.click(next());

    expect(await h1("무엇부터 이야기할까요?")).toBeInTheDocument();
    // 원문 문 두 개 — 고르기 전 큰 문 (화면 덤프 ik-goal)
    expect(screen.getByText("여기를 선택해 주세요")).toBeInTheDocument();
    expect(screen.getByText("어떻게 시작할지 먼저 골라 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /어디가 아프신가요/ }));
    // 고른 뒤 도움말 문장은 뺐다 — 탭 설명과 겹치고, 분야 · 몸 탭을 오갈 때 탭이 위아래로 움직였다 (사용자 결정 2026-12-18)
    expect(screen.queryByText(/어느 쪽이든 나머지는 뒤에서 이어 여쭤요/)).toBeNull();
    expect(screen.getByRole("button", { name: /어디가 아프신가요.*몸 그림에서 불편한 부위를 눌러요/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("다음 화면에서 몸 그림부터 골라요")).toBeInTheDocument();
    await user.click(next());

    // 몸 그림: 건너뛸 수 없다
    expect(await h1("어디가 불편하세요?")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    expect(screen.getByText("불편한 부위를 고르거나 '불편한 곳 없어요'를 눌러 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /머리 · 얼굴/ }));
    await user.click(screen.getByRole("button", { name: /^마음/ }));
    expect(next()).toHaveTextContent("2곳 고름 · 증상 고르기"); // 원문 b81Go (:22178)
    await user.click(next());

    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    // 맨 위 '자주 고르는 증상' 줄의 두통 (원문처럼 아래 묶음에도 같은 증상이 있다)
    // 원문 b81SymNext 단추 (:22184): 고른 것이 없으면 '고를 것 없음 · 다음', 고르면 'n개 고름 · 다음'
    expect(next()).toHaveTextContent("증상 없음");
    await user.click(within(screen.getByRole("group", { name: "자주 고르는 증상" })).getByRole("button", { name: "두통" }));
    expect(next()).toHaveTextContent("다음 · 1개 선택");
    await user.click(next());

    // 증상 자세히: 증상마다 한 화면 — 언제부터 · 며칠 · 얼마나 (사용자 결정 2026-12-21). 며칠 · 강도는 답해야 다음, 언제부터는 막지 않는다 (원문 must :55979)
    expect(await screen.findByRole("heading", { level: 2, name: "두통" })).toBeInTheDocument();
    expect(screen.getByText("머리 · 얼굴 · 증상 1 / 1")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /^언제부터/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "지난 7일 중 며칠 있었나요? (대략이면 돼요)" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "얼마나 불편했나요 · 있었던 날 기준" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "하루 중 언제 · 여러 개" })).toBeNull();
    // 그 부위 마지막 증상 — '이 부위 끝 · 다음' (원문 :22193)
    expect(next()).toHaveTextContent("이 부위 끝 · 다음");
    expect(next()).toBeDisabled();
    expect(screen.getByText("지난 7일 중 며칠 있었는지 골라 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1달 안" }));
    await user.click(screen.getByRole("button", { name: "3~4일" }));
    expect(screen.getByText("얼마나 불편한지 1~10에서 골라 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "7" }));
    await user.click(next());

    expect(await screen.findByRole("heading", { level: 2, name: "마음" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "잠들기 어려움" })[0]);
    await user.click(next());
    expect(await screen.findByRole("heading", { level: 2, name: "잠들기 어려움" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1년 넘게" }));
    await user.click(screen.getByRole("button", { name: "매일" }));
    await user.click(screen.getByRole("button", { name: "9" }));
    await user.click(next());

    // 고른 부위를 다 마치면 원문 '다른 부위는 어떠세요?' (#132)
    expect(await screen.findByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    expect(next()).toHaveTextContent("더 없어요 · 다음");
    await user.click(next());

    // 1순위 고민: 값은 몸 그림 강도 그대로
    expect(await h1("가장 불편한 것 하나")).toBeInTheDocument();
    // 원문 화면 ik-pri: 도움말 한 줄 · '막대가 길수록 더 불편해요 · 센 순서' · 센 순서 막대 줄
    expect(screen.getByText("방금 고른 증상 중 가장 불편한 것 하나를 골라 주세요.")).toBeInTheDocument();
    expect(screen.getByText("막대가 길수록 더 불편해요 · 센 순서")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /· 강도 \d+$/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["잠들기 어려움 · 마음 · 강도 9", "두통 · 머리 · 얼굴 · 강도 7"]);
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /잠들기 어려움/ }));
    expect(screen.getByRole("button", { name: /잠들기 어려움/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(next());

    await throughHealth(user);

    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    // 원문 점검판 (#135): 불편한 곳으로 시작이면 '불편한 곳' 칸에 부위 · 증상 (1순위는 n점)
    expect(screen.getByRole("button", { name: /^기본정보 · 남자 · 만 36세 / })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^불편한 곳 · .*잠들기 어려움 9점/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "제출하기" }));

    expect(await screen.findByRole("heading", { level: 1, name: "체크를 보냈어요." })).toBeInTheDocument(); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21)
    await user.click(screen.getByRole("link", { name: "처음 화면으로" }));
    expect(await screen.findByTestId("check-card")).toHaveTextContent("상담 전 체크 완료");
    expect(screen.getByTestId("check-card")).toHaveAttribute("data-state", "sent");
    const st = await api.check.status();
    expect(st.state).toBe("sent");
    if (st.state !== "sent") return;
    expect(st.answers.priority).toEqual({ id: "6.1.0", value: 9 });
    expect(st.answers.body).toMatchObject({
      none: false,
      regions: [0, 6],
      picks: { "0.0.0": { since: 1, days: 2, intensity: 7 }, "6.1.0": { since: 4, days: 4, intensity: 9 } },
    });
    // 핵심 18문항 · 불편 합계: 잠들기(K05) (4 + 4) / 2 = 4, 나머지 K는 0
    expect(st.answers.core).toMatchObject({ scores: { K05: 4, K01: 0, A01: 2, A02: 1 }, sum: 4 });
    // 하루 시계(잠 8시간 · 커피 칸 없음)가 수면 시간 · 커피(안 마심)를 채우고, 술 · 담배 · 바뀐 것은 '해당 없음'
    expect(st.answers.life).toMatchObject({ sleepH5: 4, caf: 0, alc: 0, smk: 0, chg: [5] });
    expect(st.answers.health?.dx).toEqual(["없음"]);
    expect(st.answers.health?.safety).toEqual({ meds: 0, diet: 0, herbx: 0, allergy: 0, op2w: 0, bleed: 0 });
    expect(await api.check.draft()).toBeNull();
  });

  it("'불편한 곳 없어요'는 따로 저장되고, 고른 뒤 바로 확인으로 간다", async () => {
    const mock = withBooking();
    await mock.api.link.saveConsent(REQ_ONLY);
    await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "남", height: 174, weight: 72, start: "body", at: "body" });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });

    expect(await h1("어디가 불편하세요?")).toBeInTheDocument();
    const none = screen.getByRole("button", { name: /불편한 곳 없어요/ });
    await user.click(none);
    expect(none).toHaveAttribute("aria-pressed", "true");
    await user.click(next());

    await throughHealth(user);
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect(screen.getByText("불편한 곳 없어요")).toBeInTheDocument();
    expect(await api.check.draft()).toMatchObject({ body: { none: true, regions: [], picks: {} }, priority: null });
  });

  it("새로 고침 뒤에도 답이 남아 그 질문부터 이어서 한다", async () => {
    const mock = withBooking();
    await mock.api.link.saveConsent(REQ_ONLY);
    await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: false, regions: [2], picks: { "2.3.1": {} } }, at: "deep:2.3.1" });
    const first = renderApp({ now: NOW, path: "/check", mock });

    expect(await screen.findByRole("heading", { level: 2, name: "속쓰림" })).toBeInTheDocument();
    await first.user.click(screen.getByRole("button", { name: "3달 안" }));
    await first.user.click(screen.getByRole("button", { name: "3~4일" }));
    first.unmount();

    renderApp({ now: NOW, path: "/check", mock: first.mock });
    expect(await screen.findByRole("heading", { level: 2, name: "속쓰림" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "3달 안" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "3~4일" })).toHaveAttribute("aria-pressed", "true");
  });

  it("앱 동의는 처음 한 번만 받고, 내 정보에서 선택 동의를 바꾼다", async () => {
    const mock = withBooking();
    await mock.api.link.saveConsent(REQ_ONLY);
    const first = renderApp({ now: NOW, path: "/check", mock });

    await h1("누가 상담받으세요?");
    await first.user.click(next());
    expect(await h1("생년월일")).toBeInTheDocument();
    await first.user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    await first.user.click(next());
    expect(await h1("기본정보")).toBeInTheDocument(); // 동의 화면 없이

    // 6단계 전 틀에는 위 띠의 '내 정보'가 없다 (2026-12-15) — 주소 /me로 연다(같은 저장 데이터)
    first.unmount();
    const { user, api } = renderApp({ now: NOW, path: "/me", mock });
    expect(await h1("내 정보")).toBeInTheDocument();
    // 내 정보에는 '앱 동의' 한 줄만 (선택 n / 5) — 눌러야 동의 화면(/me/consent)이 열린다
    expect(screen.queryByRole("switch")).toBeNull();
    const row = await screen.findByRole("link", { name: /앱 동의/ });
    expect(row).toHaveTextContent("선택 0 / 5");
    await user.click(row);
    expect(await h1("앱 동의")).toBeInTheDocument();
    // 필수는 스위치 없이 '필수 · 동의함' 글로 묶여 있고, 선택은 스위치
    expect(screen.getByRole("heading", { level: 2, name: "필수 · 동의함" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /만 14세 이상입니다/ })).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: /만 14세 이상입니다/ })).toBeNull();
    expect(screen.getAllByRole("switch")).toHaveLength(5);
    const mkt = screen.getByRole("switch", { name: "광고성 정보 받기" });
    expect(mkt).toHaveAttribute("aria-checked", "false");
    await user.click(mkt);
    expect(await screen.findByText("광고성 정보 받기: 동의로 바꿨어요")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "광고성 정보 받기" })).toHaveAttribute("aria-checked", "true");
    expect((await api.link.consent())?.opt.mkt).toBe(true);
  });

  it("확정된 예약이 없으면 체크를 시작할 수 없다", async () => {
    renderApp({ now: NOW, path: "/check" });
    expect(await h1("상담 전 체크")).toBeInTheDocument();
    expect(screen.getByText(/예약이 확정되면 상담 전 체크를 할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByTestId("main-nav")).toBeNull();
  });
});

describe("'다른 분' 예약 — 예약자는 그분이라 이 기기에서는 체크를 열지 않는다 (GLOSSARY 예약자)", () => {
  function otherBooking() {
    const mock = createMemoryMock({ now: NOW });
    mock.store.set("link.status", { linked: true, ...ME });
    mock.store.set("link.consent", { ver: "1", ...REQ_ONLY, at: NOW.toISOString(), updatedAt: NOW.toISOString() });
    mock.store.set("booking.list", [
      { id: "b2", code: "5678", date: "2026-12-15", time: "11:00", status: "확정", target: "다른 분", name: "이민수", phone: "010-9999-8888", requestedAt: NOW.toISOString() },
    ]);
    return mock;
  }

  it("홈 인사는 앱 쓰는 사람('김지수 님') · 상담까지 1일, 체크 칸은 잠김 — '이민수 님 휴대폰에서 앱을 연결하면' 안내만, 링크 없음", async () => {
    renderApp({ now: NOW, mock: otherBooking() });
    const card = await screen.findByTestId("check-card");
    expect(card).toHaveAttribute("data-state", "locked");
    expect(card).toHaveTextContent("이민수 님 휴대폰에서 앱을 연결하면");
    expect(within(card).queryByRole("link")).not.toBeInTheDocument();
    expect(card.tagName).not.toBe("A");
    // 인사는 예약자(이민수)가 아니라 연결한 사람 (QA 6)
    expect(screen.getByTestId("stage-confirmed").querySelector(".stage-name")).toHaveTextContent(/^김지수 님$/);
  });

  it("/check로 와도 질문을 열지 않고 보낸 뒤 화면(원문 :23952-23957), 답 저장도 거절", async () => {
    const mock = otherBooking();
    renderApp({ now: NOW, mock, path: "/check" });
    expect(await screen.findByText("✓ 사전 체크를 보냈어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).not.toBeInTheDocument();
    expect(await mock.api.check.status()).toMatchObject({ state: "elsewhere", name: "이민수" });
    await mock.api.link.saveConsent(REQ_ONLY);
    await expect(mock.api.check.saveDraft(newAnswers())).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("여기까지 보내기 (원문 '저장' → '여기까지 보내기' + 화면 안 확인 칸 :54561-54571)", () => {
  it("누구 · 동의 · 확인 화면에는 없고, 앱 동의 뒤 화면 위 오른쪽에 — 확인 칸 '계속 쓰기'는 닫기, '보내기'는 보내고 홈으로 · 체크 칸은 '이어서 하기'", async () => {
    const mock = withBooking();
    await mock.api.link.saveConsent(REQ_ONLY);
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "여기까지 보내기" })).toBeNull(); // 원문 NOSAVE :25530 (who · consent · review)
    await user.click(next());
    expect(await h1("생년월일")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    await user.click(next());
    expect(await h1("기본정보")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "여기까지 보내기" }));
    const box = screen.getByRole("dialog", { name: "여기까지 보낼까요?" });
    expect(box).toHaveAccessibleDescription("지금까지 쓴 답을 보내요. 남은 질문은 상담 때 여쭤봐요.");
    expect(within(box).getByRole("button", { name: "보내기" })).toHaveFocus();
    await user.click(within(box).getByRole("button", { name: "계속 쓰기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "기본정보" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "여기까지 보내기" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "보내기" }));
    // 원문 saveNow 알림 (:25581) — 앱 홈에서
    const flash = await screen.findByText("저장했어요 · 앱 홈의 ‘상담 전 체크 이어서 하기’로 이어서 해요");
    // 버그 고침(원문에도 있음): 떠 있는 알림이 홈 카드를 가렸다 → 체크 칸 바로 아래 글줄로 (처음부터 그려 밀림 없음 · 사라지지 않아 밀림 없음)
    expect(flash).toHaveAttribute("role", "status");
    expect(flash).not.toHaveClass("check-status");
    expect(flash.previousElementSibling).toBe(screen.getByTestId("check-card"));
    expect(screen.getByRole("link", { name: "상담 전 체크 이어서 하기" })).toBeInTheDocument();
    expect(await api.check.status()).toMatchObject({ state: "in-progress", partial: { at: "basic" } });
  });
});
