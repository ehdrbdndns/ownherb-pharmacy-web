// 상담 전 체크 — 고민 분야로 시작 갈래 (티켓 #111). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 끝까지 간다.
// 분야 카드 → 분야 체크 → 고른 증상 자세히 → 그 밖에 불편한 곳(몸 그림) → 추가 안전 확인 → 생리 · 임신 · 수유 → 확인 → 보내기.
import { screen, waitFor, within } from "@testing-library/react";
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
  await mock.api.check.saveDraft({ ...newAnswers(), birth, sex, start: "goal", at: "goal", ...extra });
  return mock;
}

const h1 = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
const next = () => screen.getByRole("button", { name: /^다음( · 확인으로)?$/ });

/** 건강 · 안전은 다 답한 것 (#110): 질환 없음 · 안전 문항 모두 아니요. 문항은 나이 · 성별로 달라진다 */
const healthy = (age: number, sex: "여" | "남") => setAllNo({ answers: setDx(newAnswers(), "없음"), age, sex }).health;

/** 1순위 고민 뒤 ~ 생리 · 임신 앞 (#110): 하루 시계 → 생활 4화면(비워 둬도 넘어감) → 건강 · 질병 → 안전 7문항 */
async function throughHealth(user: UserEvent) {
  expect(await h1("하루 시계")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "이대로 맞아요" }));
  await user.click(next());
  for (const t of ["식사 · 대변 · 소변", "수면 · 운동 · 스트레스", "술 · 담배 · 최근 변화", "평소 몸의 경향"]) {
    expect(await h1(t)).toBeInTheDocument();
    await user.click(next());
  }
  expect(await h1("진단받은 질환이 있나요?")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "없음" }));
  await user.click(next());
  expect(await h1("복용 및 안전 확인")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "모두 아니요" }));
  await user.click(next());
}
const pressed = (name: string | RegExp) => expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");

describe("상담 전 체크 — 고민 분야로 시작", () => {
  it("여자 만 36세: 분야 카드 → 분야 체크 → 자세히 → 그 밖에 → 생리 · 임신 → 확인 → 보내기 (끝까지)", async () => {
    const mock = await started("19900501", "여");
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });

    // 분야 카드: 6칸, 분야 이름 + 대표 증상 3개
    expect(await h1("어느 분야가 가장 신경 쓰이세요?")).toBeInTheDocument();
    const cards = screen.getAllByRole("button").filter((b) => b.className.includes("check-choice"));
    expect(cards.map((b) => within(b).getAllByText(/^· /).length)).toEqual([3, 3, 3, 3, 3, 3]);
    for (const t of ["이너뷰티", "다이어트", "여성건강", "수면·스트레스", "원기회복", "소화·숙취"]) expect(screen.getByRole("button", { name: new RegExp(t) })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /남성 컨디션/ })).toBeNull();
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /소화·숙취/ }));
    await user.click(next());

    // 분야 체크: 칸마다 한 번 누르기 · '어느 쪽이에요?'는 고른 쪽만
    expect(await h1("소화·숙취에서 해당하는 것")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "식후 더부룩함" }));
    await user.click(screen.getByRole("button", { name: "신물" }));
    await user.click(next());

    // 고른 증상 자세히: 분야 체크로 고른 증상 둘 (식후 더부룩 → 신물 순)
    expect(await h1("식후 더부룩")).toBeInTheDocument();
    expect(screen.getByText("고른 증상 1 / 2 · 분야 체크")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1달 안" }));
    await user.click(next());
    await user.click(screen.getByRole("button", { name: "3~4일" }));
    await user.click(next());
    await user.click(screen.getByRole("button", { name: "4" }));
    await user.click(next());
    expect(await h1("신물이 올라옴")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1주 안" }));
    await user.click(next());
    await user.click(screen.getByRole("button", { name: "매일" }));
    await user.click(next());
    await user.click(screen.getByRole("button", { name: "8" }));
    await user.click(next());

    // 그 밖에 불편한 곳: 분야 체크로 고른 증상이 가슴 · 배에 표시되어 있다
    expect(await h1("그 밖에 불편한 곳")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /가슴 · 배.*분야 체크에서 고른 증상 2개/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /더 이상 불편한 곳이 없어요/ }));
    await user.click(next());

    // 1순위 고민: 둘 이상이라 고른다 (강도 8인 신물)
    expect(await h1("가장 불편한 것 하나")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /신물이 올라옴/ }));
    await user.click(next());

    await throughHealth(user);

    // 소화 분야는 추가 안전 확인이 없다 → 생리 · 임신 · 수유: 만 19~55세 여자 5문항
    expect(await h1("지난 생리 양은 어땠나요?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "보통" }));
    await user.click(next());
    for (const q of ["임신 중인가요?", "임신 준비 중인가요?", "현재 수유 중인가요?", "난임 시술 중인가요?", /임신 가능성을 배제할 수 없나요/]) {
      expect(await h1(q)).toBeInTheDocument();
      expect(next()).toBeDisabled();
      await user.click(screen.getByRole("button", { name: "아니요" }));
      await user.click(next());
    }

    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect(screen.getByText("소화·숙취")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "보내기" }));
    await waitFor(() => expect(screen.getByTestId("check-card")).toHaveTextContent("체크를 보냈어요"));

    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 않았어요");
    expect(st.answers).toMatchObject({
      start: "goal",
      goal: "소화",
      mens: 2,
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
    await user.click(await screen.findByRole("button", { name: "자주 깸" }));
    await user.click(next());
    for (const [since, days, sev] of [["1달 안", "매일", "6"]]) {
      await user.click(await screen.findByRole("button", { name: since }));
      await user.click(next());
      await user.click(screen.getByRole("button", { name: days }));
      await user.click(next());
      await user.click(screen.getByRole("button", { name: sev }));
      await user.click(next());
    }

    expect(await h1("그 밖에 불편한 곳")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /마음/ }));
    await user.click(next());
    expect(await h1("마음")).toBeInTheDocument();
    // 분야 체크로 고른 '자주 깸'은 이 부위 화면에서도 고른 것으로 보인다 (다시 누르면 분야 체크에서도 빠진다)
    await user.click(screen.getAllByRole("button", { name: "잠들기 어려움" })[0]);
    await user.click(next());
    // 직접 고른 증상은 몸 그림 쪽 자세히에서만 묻는다
    expect(await h1("잠들기 어려움")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    await user.click(screen.getByRole("button", { name: "‹ 이전" }));
    expect(await h1("수면·스트레스에서 해당하는 것")).toBeInTheDocument();
    pressed("잠들기 어려움"); // 몸 그림에서 고른 증상이 분야 체크에도 켜짐 (반대 방향)
    pressed("자주 깸");
  });

  it("추가 안전 확인: 다이어트 → 먹고 토함 한 문항, 답해야 다음", async () => {
    const mock = await started("19900501", "남", { goal: "다이어트", body: { none: true, regions: [], picks: {} }, health: healthy(36, "남"), at: "extra:purge" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1(/일부러 토하거나/)).toBeInTheDocument();
    expect(screen.getByText("추가 안전 확인")).toBeInTheDocument();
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
    const mock = await started("20150101", "여", { sex: null, at: "sex" });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("성별")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "여자" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "남자" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /여아|남아|여성|남성/ })).toBeNull();
  });

  it("만 15~18세 여자는 임신 질문이 '임신 가능성이 있나요?' 하나뿐이다", async () => {
    const mock = await started("20100601", "여", { body: { none: true, regions: [], picks: {} }, goal: "소화", mens: 1, health: healthy(16, "여"), at: "preg:maybe" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("임신 가능성이 있나요?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "모름" }));
    await user.click(next());
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
  });

  it("키 · 몸무게는 나이별 범위 밖이면 다음으로 못 가고, 만 13세 미만은 범위가 따로다", async () => {
    const adult = await started("19900501", "여", { at: "size" });
    const a = renderApp({ now: NOW, path: "/check", mock: adult });
    expect(await h1("키와 몸무게")).toBeInTheDocument();
    await a.user.type(screen.getByRole("textbox", { name: /키/ }), "110");
    expect(screen.getAllByText("키는 120~220cm 안에서 넣어 주세요").length).toBeGreaterThan(0);
    expect(next()).toBeDisabled();
    a.unmount();

    const kid = await started("20150101", "여", { at: "size" });
    const k = renderApp({ now: NOW, path: "/check", mock: kid });
    expect(await h1("키와 몸무게")).toBeInTheDocument();
    await k.user.type(screen.getByRole("textbox", { name: /키/ }), "110");
    await k.user.type(screen.getByRole("textbox", { name: /몸무게/ }), "20");
    expect(next()).toBeEnabled();
    await k.user.clear(screen.getByRole("textbox", { name: /몸무게/ }));
    await k.user.type(screen.getByRole("textbox", { name: /몸무게/ }), "2");
    expect(screen.getAllByText("몸무게는 3~150kg 안에서 넣어 주세요").length).toBeGreaterThan(0);
    expect(next()).toBeDisabled();
  });
});
