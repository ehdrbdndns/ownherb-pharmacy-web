// 상담 전 체크 — 고민 분야로 시작 갈래 (티켓 #111). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 끝까지 간다.
// 분야 카드 → 분야 체크 → 고른 증상 자세히 → 그 밖에 불편한 곳(몸 그림) → 추가 안전 확인 → 생리 · 임신 · 수유 → 확인 → 보내기.
import { screen, within, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import type { UserEvent } from "@testing-library/user-event";
import type { AppConsentInput } from "../../api/types";
import { createMemoryMock } from "../../mock";
import { setAllNo, setDx } from "../../rules/check/life";
import { newAnswers } from "../../rules/check/order";
import { renderApp } from "../../test/renderApp";

const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김지수", phone: "010-1234-5678" };
const REQ_ONLY: AppConsentInput = {
  req: { age: true, basic: true, sens: true },
  opt: { noti: false, track: false, hq: false, mkt: false, wear: false },
};

/** 앱 연결 · 동의 · 확정 예약 · 생년월일 · 성별 · 키 · 몸무게 · '고민 분야로 시작'까지 마친 상태 (그 앞 화면은 Check.test.tsx가 본다) */
async function started(birth: string, sex: "여" | "남", extra = {}) {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: NOW.toISOString() }]);
  await mock.api.link.saveConsent(REQ_ONLY);
  if (+birth.slice(0, 4) >= 2012) await mock.api.check.agreeGuardianHere(); // #112 만 14세 미만은 보호자 동의 뒤에만 저장된다
  await mock.api.check.saveDraft({ ...newAnswers(), birth, sex, height: 140, weight: 35, start: "goal", at: "goal", ...extra });
  return mock;
}

const h1 = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
/** 아래 단추 — 다음 · 몸 그림의 'n곳 (더) 고름 · 증상 고르기' · '더 없어요 · 다음' (#132) */
const next = () => screen.getByRole("button", { name: /^(다음|확인으로 돌아가기|\d+곳 (더 )?고름 · 증상 고르기|더 없어요 · 다음|다음 · \d+개 선택|증상 없음|이 부위 끝 · 다음|다음 · .+)$/ });

/** 건강 · 안전은 다 답한 것 (#110): 질환 없음 · 안전 문항 모두 아니요. 문항은 나이 · 성별로 달라진다 */
const healthy = (age: number, sex: "여" | "남") => setAllNo({ answers: setDx(newAnswers(), "없음"), age, sex }).health;

/** 1순위 고민 뒤 ~ 생리 · 임신 앞 (#110): 하루 시계 → 생활 4화면(비워 둬도 넘어감) → 건강 · 질병 → 안전 7문항 */
async function throughHealth(user: UserEvent) {
  expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
  // 하루 시계 4화면: 잠 23시 → 7시 (아래 두 칸) · 식사 · 커피 · 불편한 때는 비워 둔다 (사용자 결정 2026-12-21)
  await user.selectOptions(screen.getByRole("combobox", { name: "잠드는 시각" }), "23");
  await user.selectOptions(screen.getByRole("combobox", { name: "일어나는 시각" }), "7");
  for (let i = 0; i < 4; i++) await user.click(next());
  for (const t of ["식사 · 소변", "수면 · 운동 · 스트레스", "술 · 담배 · 최근 변화", "평소 몸의 경향"]) {
    expect(await h1(t)).toBeInTheDocument();
    await user.click(next());
  }
  expect(await h1("진단받은 질환 · 해당하는 것 모두")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "없음" }));
  await user.click(next());
  expect(await h1("복용 · 안전 확인")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /^아래 \d+개 모두 아니요$/ }));
  await user.click(next());
}
const pressed = (name: string | RegExp) => expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");

describe("상담 전 체크 — 고민 분야로 시작", () => {
  it("'무엇부터 이야기할까요?': 문을 누르면 그 탭 아래에 내용 — 분야면 분야 카드, 몸이면 안내. 탭을 바꾸면 아래만 바뀐다 · [이전]은 기본정보 (사용자 결정 2026-12-18)", async () => {
    const mock = await started("19900501", "여", { start: null, at: "start" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("무엇부터 이야기할까요?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /상담하고 싶은 분야는/ }));
    // 같은 제목 · 위에 탭 둘(분야 눌림) · 아래 분야 카드
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument();
    expect(await h1("무엇부터 이야기할까요?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /상담하고 싶은 분야는/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /이너뷰티.*피부 건조 · 트러블 · 칙칙한 안색/ })).toBeInTheDocument();
    // 몸 탭으로 바꾸면 아래가 몸 그림 안내로
    await user.click(screen.getByRole("button", { name: /어디가 아프신가요/ }));
    expect(await screen.findByText("다음 화면에서 몸 그림부터 골라요")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "고민 분야" })).toBeNull();
    // 다시 분야 탭 → 카드
    await user.click(screen.getByRole("button", { name: /상담하고 싶은 분야는/ }));
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument();
    // [이전]은 문 화면을 한 번 더 거치지 않고 기본정보로
    await user.click(screen.getByRole("button", { name: "이전" }));
    expect(await h1("기본정보")).toBeInTheDocument();
  });

  it("여자 만 36세: 분야 카드 → 분야 체크 → 자세히 → 그 밖에 → 생리 · 임신 → 확인 → 보내기 (끝까지)", async () => {
    const mock = await started("19900501", "여");
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });

    // 분야 카드: 6칸, 분야 이름 + 짧은 예 한 줄 (원문 EX :59140) · 아래 '여성 · 만 36세에 맞는 분야만 보여요' (:3984)
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument(); // 분야 카드 — 제목은 문 화면과 같은 '무엇부터 이야기할까요?' (원문 ik-goal)
    expect(screen.getByRole("button", { name: /이너뷰티.*피부 건조 · 트러블 · 칙칙한 안색/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /소화·숙취.*식후 더부룩 · 신물 · 가스/ })).toBeInTheDocument();
    expect(screen.getByText("여성 · 만 36세에 맞는 분야만 보여요")).toBeInTheDocument();
    for (const t of ["이너뷰티", "다이어트", "여성건강", "수면·스트레스", "원기회복", "소화·숙취"]) expect(screen.getByRole("button", { name: new RegExp(t) })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /남성 컨디션/ })).toBeNull();
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /소화·숙취/ }));
    await user.click(next());

    // 분야 체크 (원문 g06 꼴 · 사용자 결정(2026-12-30)): 제목 '분야 추가 확인' · 본문 제목 '[분야]' · '여기를 선택해 주세요' 꼬리표 없음 · 건너뛰기는 아래 띠 바로 위
    expect(await h1("분야 추가 확인")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "[소화·숙취]" })).toBeInTheDocument();
    expect(screen.queryByText("여기를 선택해 주세요")).toBeNull();
    expect(document.querySelector(".check-foot .check-skip + .check-strip")).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "식후 더부룩함" }));
    expect(screen.getByRole("button", { name: "식후 더부룩함" })).toHaveAttribute("aria-pressed", "true");
    // 갈래가 있는 칸: 체크하면 아래에 '어느 쪽이에요?' — 고르기 전에는 보이지 않는다
    expect(screen.queryByRole("button", { name: "신물" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "트림·신물이 올라옴" }));
    expect(screen.getByRole("button", { name: "트림·신물이 올라옴" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "신물" }));
    // 분야 추가 질문 (원문 QBANK 소화 '불편한 시점(공복·식후)' :2770 · 보기 :15126 · 사용자 결정 2026-12-18): 칸들 아래 · 하나 고름 · 안 골라도 다음
    // 소화 넷 (원문 QBANK) — '찬 음식' 체크 칸은 4번 질문이 대신해서 칸들 사이에 없다 (원문 CHK_FROM)
    for (const q of ["2. 대변 횟수와 형태", "3. 음주 빈도와 양", "4. 찬 음식을 먹은 뒤 변화"]) expect(screen.getByRole("group", { name: q })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "찬 음식을 먹으면 탈이 남" })).toBeNull();
    const when = screen.getByRole("group", { name: "1. 불편한 시점(공복·식후)" });
    for (const t of ["공복", "식후 바로", "식후 2시간 이후", "일정하지 않음"]) expect(within(when).getByRole("button", { name: t })).toHaveAttribute("aria-pressed", "false");
    await user.click(within(when).getByRole("button", { name: "식후 바로" }));
    expect(within(when).getByRole("button", { name: "식후 바로" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(when).getByRole("button", { name: "공복" }));
    expect(within(when).getByRole("button", { name: "식후 바로" })).toHaveAttribute("aria-pressed", "false");
    await user.click(within(when).getByRole("button", { name: "식후 바로" }));
    await user.click(next());

    // 고른 증상 자세히: 한 증상에 한 화면 — 제목 그대로, 아래에 고른 칸 이름 · 분야 · 번호 (원문 L1 pdeep · 사용자 결정(2026-12-30))
    expect(await h1("고른 증상 자세히")).toHaveAccessibleDescription("식후 더부룩함 소화·숙취 1 / 2");
    // 건너뛰기 줄은 가운데 [추가 질문 모두 건너뛰기] 단추 하나 (이름 · 사용자 결정 2026-12-21 — '이 단계'는 지금 화면만으로 읽힘) — 원문 pro56의 '더 자세히 · 건너뛰어도…' 글은 뺀다 (사용자 결정 2026-12-21)
    expect(screen.queryByText(/건너뛰어도 상담 때 한약사와 해요/)).toBeNull();
    expect(document.querySelector(".check-skip")?.children).toHaveLength(1);
    // 자세히도 분야 추가 확인처럼 내용 아래 (사용자 결정 2026-12-21)
    expect(screen.getByRole("button", { name: "1달 안" }).compareDocumentPosition(screen.getByRole("button", { name: "남은 증상 2개 건너뛰기" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 세 질문이 한 화면에: 언제부터 · 며칠 · 얼마나
    // 번호 없음 · 막지 않는 '언제부터'는 '(선택)' · 증상 이름은 큰 제목 (사용자 결정 2026-12-21)
    expect(screen.getByRole("group", { name: /^언제부터\s*\(선택\)$/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "지난 7일 중 며칠 있었나요? 대략이면 돼요" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /^얼마나 불편했나요/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "남은 증상 2개 건너뛰기" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1달 안" }));
    await user.click(screen.getByRole("button", { name: "3~4일" }));
    await user.click(screen.getByRole("button", { name: "4" }));
    await user.click(next());
    expect(await screen.findByRole("heading", { level: 2, name: "신물이 올라옴" })).toBeInTheDocument();
    expect(await h1("고른 증상 자세히")).toHaveAccessibleDescription("신물이 올라옴 소화·숙취 2 / 2");
    await user.click(screen.getByRole("button", { name: "1주 안" }));
    await user.click(screen.getByRole("button", { name: "매일" }));
    await user.click(screen.getByRole("button", { name: "8" }));
    await user.click(next());

    // 그 밖에 불편한 곳: 분야 체크로 고른 증상이 가슴 · 배에 표시되어 있다
    expect(await h1("그 밖에 불편한 곳")).toBeInTheDocument();
    // 원문 v1.5 preMap (:59165-59200): '앞에서 답한 불편 n개' + 부위마다 가장 센 것 · 그 부위 조각에 색
    expect(screen.getByText("앞에서 답한 불편 2개")).toBeInTheDocument();
    expect(screen.getByText("가슴 · 배 · 트림·신물이 올라옴 · 8/10")).toBeInTheDocument(); // 칸 글 그대로 (원문 CHK[g][i] :59194)
    expect(screen.getByText("이미 답한 곳이에요 · 그 밖에 불편한 곳만 더 골라 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /더 이상 불편한 곳이 없어요/ }));
    await user.click(next());

    // 1순위 고민: 둘 이상이라 고른다 (강도 8인 신물)
    expect(await h1("가장 불편한 것 하나")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /신물이 올라옴/ }));
    await user.click(next());

    await throughHealth(user);

    // 소화 분야는 추가 안전 확인이 없다 → 생리 · 임신 · 수유: 만 19~55세 여자 5문항
    expect(await h1("생리 · 임신 · 수유")).toBeInTheDocument();
    expect(screen.getByText("생리 양을 골라 주세요 · 생리가 없으면 ‘없음’")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "보통" }));
    // 생리 자세히: 창 하나 (원문 서랍 :36666)
    const box = within(await screen.findByRole("dialog", { name: "생리 자세히" }));
    const day = box.getByLabelText("마지막 생리 시작일", { selector: "input" });
    expect(day).toHaveAttribute("max", "2026-12-14");
    await user.type(day, "2026-12-01");
    await user.click(box.getByRole("button", { name: "선홍색" }));
    await user.click(box.getByRole("button", { name: "없음" }));
    await user.click(box.getByRole("button", { name: "확인" }));
    expect(screen.getByRole("button", { name: /^생리 자세히 · 시작일 · 색 · 덩어리\s*입력 완료$/ })).toBeInTheDocument();
    expect(screen.getByText("임신 · 수유 5문항이 남았어요 · 모르면 ‘모름’")).toBeInTheDocument();
    for (const q of ["임신 중인가요?", "임신 준비 중인가요?", "현재 수유 중인가요?", "난임 시술 중인가요?", /^임신 가능성을 배제할 수 없나요/]) {
      expect(next()).toBeDisabled();
      await user.click(within(screen.getByRole("group", { name: q })).getByRole("button", { name: "아니요" }));
    }
    await user.click(next());

    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect(screen.getByText("소화·숙취")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "제출하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "체크를 보냈어요." })).toBeInTheDocument(); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21)
    await user.click(screen.getByRole("link", { name: "처음 화면으로" }));
    await waitFor(() => expect(screen.getByTestId("check-card")).toHaveTextContent("상담 전 체크 완료"));

    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 않았어요");
    expect(st.answers).toMatchObject({
      start: "goal",
      goal: "소화",
      mens: 2,
      mensDetail: { lmp: "2026-12-01", col: 0, clot: 0 },
      preg: { now: 0, plan: 0, lact: 0, ivf: 0, maybe: 0 },
      priority: { id: "2.3.3", value: 8 },
      body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true, since: 1, days: 2, intensity: 4 }, "2.3.3": { fromGoalCheck: true, since: 0, days: 4, intensity: 8 } } },
    });
  });

  it("분야 체크 ↔ 몸 그림: 몸 그림에서 같은 증상을 고르면 분야 체크에도 켜져 있다 (뒤로 가서 확인)", async () => {
    const mock = await started("19900501", "남");
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    await user.click(await screen.findByRole("button", { name: /수면·스트레스/ }));
    await user.click(next());
    // 수면의 잠들기 · 깸 · 코골이 칸은 추가 질문이 대신한다 (원문 CHK_FROM) — 보이는 칸으로
    await user.click(await screen.findByRole("button", { name: "쉽게 예민해짐" }));
    await user.click(next());
    // 고른 증상 자세히는 한 화면 (사용자 결정 2026-12-21)
    await user.click(await screen.findByRole("button", { name: "1달 안" }));
    await user.click(screen.getByRole("button", { name: "매일" }));
    await user.click(screen.getByRole("button", { name: "6" }));
    await user.click(next());

    expect(await h1("그 밖에 불편한 곳")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /마음/ }));
    await user.click(next());
    expect(await screen.findByRole("heading", { level: 2, name: "마음" })).toBeInTheDocument();
    // 분야 체크로 고른 '쉽게 예민해짐'은 이 부위 화면에서도 고른 것으로 보인다 (다시 누르면 분야 체크에서도 빠진다)
    await user.click(screen.getAllByRole("button", { name: "자고 일어나도 피곤" })[0]);
    await user.click(next());
    // 직접 고른 증상은 몸 그림 쪽 자세히에서만 묻는다
    expect(await screen.findByRole("heading", { level: 2, name: "자고 일어나도 피곤" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /건너뛰기$/ })).toBeNull(); // 건너뛰기는 분야 추가 확인 증상에만
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole("button", { name: "이전" })); // 마음 → 그 밖에 → 자세히(한 화면) → 분야 추가 확인
    expect(await h1("분야 추가 확인")).toBeInTheDocument();
    pressed("자고 일어나도 피곤함"); // 몸 그림에서 고른 증상이 분야 체크에도 켜짐 (반대 방향)
    pressed("쉽게 예민해짐");
  });

  it("추가 안전 확인: 다이어트 → 먹고 토함 한 문항, 답해야 다음", async () => {
    const mock = await started("19900501", "남", { goal: "다이어트", body: { none: true, regions: [], picks: {} }, health: healthy(36, "남"), at: "extra:purge" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("추가 안전 확인")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /일부러 토하거나/ })).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "예" }));
    expect(next()).toBeEnabled();
  });

  it("남자 만 40세: 남성 컨디션 카드가 있고 여성건강 카드는 없다. 생리 · 임신 화면도 없다", async () => {
    const mock = await started("19860301", "남");
    renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByRole("button", { name: /남성 컨디션/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /여성건강/ })).toBeNull();
  });
});

describe("상담 전 체크 — 나이 · 성별 표기", () => {
  it("성별은 나이와 상관없이 '여자 · 남자' 두 가지다 (만 13세 미만도 여아 · 남아가 아님)", async () => {
    const mock = await started("20150101", "여", { sex: null, at: "basic" });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("기본정보")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "여자" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "남자" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /여아|남아|여성|남성/ })).toBeNull();
  });

  it("만 15~18세 여자는 임신 질문이 '임신 가능성이 있나요?' 하나뿐이다", async () => {
    const mock = await started("20100601", "여", { body: { none: true, regions: [], picks: {} }, goal: "소화", mens: 1, mensDetail: { lmp: "unknown", col: 0, clot: 0 }, health: healthy(16, "여"), at: "preg:maybe" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("생리 · 임신 · 수유")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "임신 가능성이 있나요?" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "임신 중인가요?" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "모름" }));
    await user.click(next());
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
  });
  // 키 · 몸무게 범위 · 문구는 CheckBasic.test.tsx (#133)
});

describe("이 단계 건너뛰기 (원문 pro56Skip :20294 · :26850 — 분야 추가 확인 · 고른 증상 자세히)", () => {
  it("자세히에서 '추가 질문 모두 건너뛰기' → 남은 자세히를 건너 '그 밖에 불편한 곳'으로 · 알림 '추가 질문은 상담 때 한약사와 함께 해요'", async () => {
    const mock = await started("19900501", "여");
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /소화·숙취/ }));
    await user.click(next());
    expect(await h1("분야 추가 확인")).toBeInTheDocument();
    // 안내 문장은 뺀다 — 한 화면에 담기 위해 (사용자 결정 2026-12-21)
    expect(screen.queryByText(/고른 관심 분야에서만/)).toBeNull();
    expect(screen.getByRole("button", { name: "추가 질문 모두 건너뛰기" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "식후 더부룩함" }));
    await user.click(next());
    expect(await h1("고른 증상 자세히")).toBeInTheDocument();
    // 증상 화면에서는 넘어갈 것이 보이게 '남은 증상 n개' (사용자 결정 2026-12-21)
    await user.click(screen.getByRole("button", { name: "남은 증상 1개 건너뛰기" }));
    expect(await h1("그 밖에 불편한 곳")).toBeInTheDocument();
    expect(screen.getByText("추가 질문은 상담 때 한약사와 함께 해요")).toBeInTheDocument();
    expect((await api.check.draft())?.skipChk).toBe(true);
  });
});

describe("아이 성장 상담 줄 (원문 ikToChild :3084 · :14321 · :28705, 확인 칸 :3116 · :3151)", () => {
  it("어른 본인: 분야 카드 아래 줄 → 확인 칸 → 자녀 상담으로 바꾸기 → 대상 화면 아이 이름 칸 → 아이로 바뀜", async () => {
    const mock = await started("19900501", "여");
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    await screen.findByRole("group", { name: "고민 분야" });
    const link = screen.getByRole("button", { name: /아이 성장 상담이 필요하신가요\?.*자녀분 상담으로 바꾸면 아이 기준 질문으로 이어져요/ });

    await user.click(link);
    const box = await screen.findByRole("dialog", { name: "자녀분 상담으로 바꿀까요?" });
    expect(box).toHaveAccessibleDescription("아이 키성장은 아이 기준으로 질문이 이어져요. 대상을 '자녀'로 바꾸고, 보호자 동의와 아이 정보를 다시 받을게요.");
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(link);
    await user.click(screen.getByRole("button", { name: "자녀 상담으로 바꾸기" }));
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    await user.type(screen.getByLabelText("아이 이름"), "김하준");
    await user.click(screen.getByRole("button", { name: "아이 이름으로 시작하기" }));
    expect(await screen.findByText("자녀 상담으로 바꿨어요 · 보호자 동의부터 다시 받을게요")).toBeInTheDocument();
    expect((await api.booking.mine())[0].target).toBe("아이");
  });

  it("만 19세 미만 본인에게는 없다 (원문 minor = 19세 미만 :2799)", async () => {
    const mock = await started("20090501", "여");
    renderApp({ now: NOW, path: "/check", mock });
    await screen.findByRole("group", { name: "고민 분야" });
    expect(screen.queryByRole("button", { name: /아이 성장 상담이 필요하신가요/ })).toBeNull();
  });
});

describe("생리 자세히 창 (원문 g6Dr mens :36666 · 사용자 결정(2026-12-30))", () => {
  const W = { body: { none: true, regions: [], picks: {} }, goal: "소화" as const, health: healthy(36, "여"), at: "mens" };
  const sheet = () => screen.queryByRole("dialog", { name: "생리 자세히" });

  it("생리 양을 고르면 저절로 열리고, 시작일 · 색 · 덩어리를 한 창에서 답한다", async () => {
    const { user, api } = renderApp({ now: NOW, path: "/check", mock: await started("19900501", "여", W) });
    await h1("생리 · 임신 · 수유");
    expect(screen.queryByRole("button", { name: /생리 자세히/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "보통" }));
    const box = within(sheet()!);
    expect(box.getByLabelText("마지막 생리 시작일", { selector: "input" })).toHaveAttribute("type", "date");
    await user.click(box.getByRole("button", { name: "모름" }));
    await user.click(box.getByRole("button", { name: "선홍색" }));
    await user.click(box.getByRole("button", { name: "확인" }));
    expect(sheet()).toBeNull();
    // 덜 채우고 닫으면 줄에 남은 수, 누르면 다시 열린다
    await user.click(screen.getByRole("button", { name: /^생리 자세히 · 시작일 · 색 · 덩어리\s*1개 남음$/ }));
    await user.click(within(sheet()!).getByRole("button", { name: "가끔 작은 것" }));
    await user.click(within(sheet()!).getByRole("button", { name: "확인" }));
    expect(screen.getByRole("button", { name: /입력 완료$/ })).toBeInTheDocument();
    await waitFor(async () => expect((await api.check.draft())?.mensDetail).toEqual({ lmp: "unknown", col: 0, clot: 1 }));
  });

  it("다 답했으면 양을 바꿔도 열리지 않고, '없음'이면 줄과 자세히 답이 없어진다", async () => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await started("19900501", "여", { ...W, mens: 2, mensDetail: { lmp: "unknown", col: 1, clot: 0 } }) });
    await h1("생리 · 임신 · 수유");
    await user.click(screen.getByRole("button", { name: "많음" }));
    expect(sheet()).toBeNull();
    await user.click(screen.getByRole("button", { name: "없음" }));
    expect(screen.queryByRole("button", { name: /생리 자세히/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "적음" }));
    expect(sheet()).toBeInTheDocument();
    expect(within(sheet()!).getByRole("button", { name: "모름" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("분야 추가 확인 — 스크롤 없이 화면 나누기 (사용자 결정 2026-12-21 · 원문 pageChk :35485)", () => {
  it("한 화면에 안 들어가면 나누고 (맨 위 진행 줄이 나눈 화면마다 조금씩 차고, 본문 위에 '분야 질문 n / N' 막대) [다음] · [이전]은 이 단계 안에서 먼저 넘긴다. 뒤 단계에서 돌아오면 마지막 화면", async () => {
    // 체크 칸 상자 260(줄 넷 × 60 + 머리 20) · 질문마다 300 — 창 768: 상자 + 질문 하나 | 질문 둘 | 질문 하나 → 3화면
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const h = this.matches(".check-gchk-box") ? 260 : this.matches(".check-gchk-grid") ? 60 : this.hasAttribute("data-page-item") ? 300 : 0;
      return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: h, width: 0, height: h, toJSON: () => ({}) } as DOMRect;
    });
    try {
      const mock = await started("19900501", "여");
      const { user } = renderApp({ now: NOW, path: "/check", mock });
      expect(await screen.findByRole("group", { name: "고민 분야" })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /소화·숙취/ }));
      await user.click(next());
      expect(await h1("분야 추가 확인")).toBeInTheDocument();
      const bar = () => screen.getByRole("progressbar");
      const at = (t: string) => waitFor(() => expect(bar().getAttribute("aria-valuetext")).toMatch(new RegExp(` · 분야 질문 ${t}$`)));
      const now = () => Number(bar().getAttribute("aria-valuenow"));
      const legends = () => screen.queryAllByText(/^\d\. /).map((e) => e.textContent!.slice(0, 1));

      await at("1 / 3");
      expect(screen.getByText("분야 질문 1 / 3")).toBeInTheDocument(); // 원문 .g3-sub 막대 (사용자 결정(2026-12-30))
      expect(document.querySelectorAll(".check-gsteps i")).toHaveLength(3);
      const p1 = now();
      expect(screen.getByRole("button", { name: "식후 더부룩함" })).toBeInTheDocument();
      expect(legends()).toEqual(["1"]);

      await user.click(next());
      await at("2 / 3");
      expect(now()).toBeGreaterThan(p1);
      expect(screen.getByRole("heading", { level: 1, name: "분야 추가 확인" })).toBeInTheDocument();
      expect(screen.getByText("분야 질문 2 / 3")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "식후 더부룩함" })).toBeNull();
      expect(legends()).toEqual(["2", "3"]);

      await user.click(screen.getByRole("button", { name: /이전/ }));
      await at("1 / 3");

      await user.click(next());
      await user.click(next());
      await at("3 / 3");
      expect(legends()).toEqual(["4"]);
      await user.click(next());
      await waitFor(() => expect(screen.queryByRole("heading", { level: 1, name: "분야 추가 확인" })).toBeNull());

      await user.click(screen.getByRole("button", { name: /이전/ }));
      expect(await h1("분야 추가 확인")).toBeInTheDocument();
      await at("3 / 3");
    } finally {
      rect.mockRestore();
    }
  });
});

describe("이너뷰티 체크 — 원문처럼 다섯 묶음 아홉 칸 (:15316 · 사용자 결정(2026-12-30))", () => {
  const open = async (sex: "여" | "남") => {
    const { user } = renderApp({ now: NOW, path: "/check", mock: await started("19900501", sex) });
    await screen.findByRole("group", { name: "고민 분야" });
    await user.click(screen.getByRole("button", { name: /이너뷰티/ }));
    await user.click(next());
    await h1("분야 추가 확인");
  };
  const names = (g: string) => within(screen.getByRole("group", { name: g })).getAllByRole("button").map((b) => b.textContent);

  it("묶음 이름과 칸 · 생리 문항을 따로 묻는 나이의 여자에게는 '생리 주기와 트러블 관계'가 없다", async () => {
    await open("여");
    expect(names("안색·톤")).toEqual(["안색이 칙칙하거나 다크서클이 짙음", "얼굴이 쉽게 붉어짐"]);
    expect(names("트러블·붉은기")).toEqual(["뾰루지·트러블이 잦음"]);
    expect(names("건조·탄력")).toEqual(["피부가 건조하거나 탄력이 떨어짐 (오후 당김 포함)", "눈이 마름"]);
    expect(names("장·붓기")).toEqual(["장이 불편함(변비·가스)", "아침 얼굴 붓기"]);
    expect(names("모발·손톱")).toEqual(["머리카락이 가늘어짐·빠짐", "손톱이 잘 깨짐"]);
    expect(names("1. 피부 고민 부위·시기")).toEqual(["얼굴 전체", "T존", "볼 · 턱", "생리 전후만"]);
    expect(screen.queryByRole("group", { name: /트러블 관계/ })).toBeNull();
    expect(screen.queryByText("화장이 잘 안 먹음")).toBeNull();
  });

  it("남자에게는 '생리 전후만' 보기가 없다 (원문 :28692)", async () => {
    await open("남");
    expect(names("1. 피부 고민 부위·시기")).toEqual(["얼굴 전체", "T존", "볼 · 턱"]);
  });
});
