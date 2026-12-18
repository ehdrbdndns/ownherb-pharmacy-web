// 상담 전 체크 — 하루 시계 · 생활 4화면 · 건강 · 안전 · 몸 그림 위험 신호 (티켓 #110). 이어서 하기 저장으로 원하는 화면에서 시작해 눌러 본다.
import { screen, within } from "@testing-library/react";
import type { AppConsentInput, CheckAnswers } from "../../api/types";
import { createMemoryMock } from "../../mock";
import { newAnswers } from "../../rules/check/order";
import { renderApp } from "../../test/renderApp";

const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김지수", phone: "010-1234-5678" };
const REQ_ONLY: AppConsentInput = {
  req: { age: true, basic: true, sens: true },
  opt: { noti: false, track: false, hq: false, mkt: false, wear: false },
};

/** 연결 + 확정 예약 + 앱 동의 + 이어서 하기 답까지 채운 가짜 구현 */
async function seeded(answers: Partial<CheckAnswers>) {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: NOW.toISOString() }]);
  await mock.api.link.saveConsent(REQ_ONLY);
  if (+(answers.birth ?? "1990").slice(0, 4) >= 2012) await mock.api.check.agreeGuardianHere(); // #112 만 14세 미만은 보호자 동의 뒤에만 저장된다
  await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: true, regions: [], picks: {}, urgent: [], etc: {} }, ...answers });
  return mock;
}

const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
/** 아래 단추 — 다음 · 몸 그림의 'n곳 (더) 고름 · 증상 고르기' · '더 없어요 · 다음' (#132) */
const next = () => screen.getByRole("button", { name: /^(다음|확인으로 돌아가기|\d+곳 (더 )?고름 · 증상 고르기|더 없어요 · 다음|\d+개 고름 · 다음|고를 것 없음 · 다음|이 부위 끝 · 다음|다음 · .+)$/ });

describe("하루 시계", () => {
  it("안 건드리면 보통 하루 예시가 옅게 보이고 저장되지 않는다. 시간을 누르면 내 하루로 바뀐다", async () => {
    const mock = await seeded({ at: "clock" });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("하루 시계")).toBeInTheDocument();
    expect(screen.getByText(/옅은 칸은 보통 하루 예시/)).toBeInTheDocument();
    expect((await api.check.draft())?.clock).toBeUndefined();

    await user.click(screen.getByRole("button", { name: "커피 · 차 1번" })); // 붓: 커피 · 차
    await user.click(screen.getByRole("button", { name: "15시 · 비어 있음" }));
    expect(screen.getByRole("button", { name: "15시 · 커피 · 차" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "10시 · 커피 · 차" })).toBeInTheDocument(); // 보통 하루 값이 내 값으로 들어옴
    expect(screen.getByText(/잠 8시간 · 식사 3번 · 커피 · 차 2번/)).toBeInTheDocument();
    expect((await api.check.draft())?.clock).toMatchObject({ edited: true });

    await user.click(screen.getByRole("button", { name: "불편이 심한 때 0칸" }));
    await user.click(screen.getByRole("button", { name: "22시 · 비어 있음" }));
    expect(screen.getByRole("button", { name: "22시 · 비어 있음 · 불편이 심한 때" })).toBeInTheDocument();
  });

  it("버그 고침(원문에도 있음): 아이 대상 보통 하루 예시에는 커피가 없다", async () => {
    const mock = await seeded({ at: "clock", target: "kid", birth: "20150301" });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "아이", name: "김하준", phone: ME.phone, requestedAt: NOW.toISOString() }]);
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("아이: 하루 시계")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "10시 · 비어 있음" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "커피 · 차 0번" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "12시 · 식사" })).toBeInTheDocument();
  });

  it("[모두 지우기] 뒤에는 시계로 채운 값이 없어 수면 시간 · 커피를 다시 묻는다", async () => {
    const mock = await seeded({ at: "clock" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("하루 시계")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "모두 지우기" }));
    await user.click(next());
    await user.click(next()); // 식사 · 소변
    expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /수면 시간/ })).toBeInTheDocument();
    expect(screen.queryByText(/하루 시계에서 가져왔어요/)).toBeNull();
  });

  it("생활 화면의 [시계 고치기]는 하루 시계로 돌아간다", async () => {
    const mock = await seeded({ at: "life:b" });
    await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: true, regions: [], picks: {} }, clock: { h: { "1": "slp", "2": "slp", "3": "slp", "4": "slp", "5": "slp", "6": "slp" }, bad: [], edited: true }, at: "life:b" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
    expect(screen.getByText(/하루 시계에서 가져왔어요 · ‘잠’ 6시간/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "시계 고치기" }));
    expect(await h1("하루 시계")).toBeInTheDocument();
  });
});

describe("생활 4화면", () => {
  it("[해당 없으면 한 번에 고르기]는 아직 안 고른 줄만 채운다 (술을 '가끔'으로 골랐으면 술은 그대로)", async () => {
    const mock = await seeded({ at: "life:c", clock: { h: {}, bad: [], edited: true } });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("술 · 담배 · 최근 변화")).toBeInTheDocument();
    const alc = within(screen.getByRole("group", { name: /^술/ }));
    await user.click(alc.getByRole("button", { name: "가끔" }));
    await user.click(screen.getByRole("button", { name: /해당 없으면 한 번에 고르기/ }));
    expect(screen.getByText(/모두 답했어요/)).toBeInTheDocument();
    expect(alc.getByRole("button", { name: "가끔" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("group", { name: /^담배/ })).getByRole("button", { name: "아니요" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("group", { name: /^커피/ })).getByRole("button", { name: "안 마심" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("group", { name: /^최근 3개월/ })).getByRole("button", { name: "없음" })).toHaveAttribute("aria-pressed", "true");
    expect((await api.check.draft())?.life).toEqual({ alc: 2, smk: 0, caf: 0, chg: [5] });
  });

  it("만 13세 미만에게는 술 · 담배를 묻지 않고, 카페인은 콜라 · 초코음료 · 녹차로 묻는다", async () => {
    const mock = await seeded({ at: "life:c", birth: "20180601", clock: { h: {}, bad: [], edited: true } });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("술 · 담배 · 최근 변화")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^술/ })).toBeNull();
    expect(screen.queryByRole("group", { name: /^담배/ })).toBeNull();
    expect(screen.getByRole("group", { name: /콜라 · 초코음료 · 녹차/ })).toBeInTheDocument();
  });

  it("식사 · 소변 화면에는 '대변 모양'을 묻지 않는다 — 원문 noStool (:59082-59099), 외식·배달 (화면 덤프 ik-life1)", async () => {
    const mock = await seeded({ at: "life:a" });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("식사 · 소변")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /대변 모양/ })).toBeNull();
    expect(screen.getByRole("button", { name: "외식·배달" })).toBeInTheDocument();
  });
});

describe("건강 · 질병 · 안전 7문항", () => {
  it("갑상선 질환을 고르면 종류를 골라야 다음으로 간다", async () => {
    const mock = await seeded({ at: "dx" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("진단받은 질환 · 해당하는 것 모두")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "갑상선 질환" }));
    expect(next()).toBeDisabled();
    expect(screen.getByText("갑상선 질환 종류를 골라 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "저하증" }));
    expect(next()).toBeEnabled();
  });

  it("안전 문항: 모두 답해야 다음 · 모르면 '모름' · 몸 그림 '멍이 잘 듦'은 '예'로 앞에서 채워진다", async () => {
    const body = { none: false, regions: [6], picks: { "6.5.4": { since: 1, days: 2, intensity: 4 } } };
    const mock = await seeded({ at: "safety", body, health: { dx: ["없음"], thy: null, safety: {} } });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("복용 · 안전 확인")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    expect(screen.getByText("5개 문항이 남았어요 · 모르면 ‘모름’")).toBeInTheDocument();
    expect(screen.getByText((_, el) => !!el?.matches("p.check-fold-text") && /앞에서 고름 · 몸 그림 ‘멍이 잘 듦’ → ‘예’로 채웠어요/.test(el.textContent ?? ""))).toBeInTheDocument();

    const meds = within(screen.getByRole("group", { name: /지금 먹는 약/ }));
    // 답한 줄(앞에서 채운 '멍')이 있으면 '남은 n개 모두 아니요' (원문 allBtn :36203 — 하나도 안 답했으면 '아래 n개')
    expect(screen.getByRole("button", { name: "남은 5개 모두 아니요" })).toBeInTheDocument();
    await user.click(meds.getByRole("button", { name: "예" }));
    await user.click(screen.getByRole("button", { name: "남은 4개 모두 아니요" })); // 이미 고른 줄은 그대로
    expect(meds.getByRole("button", { name: "예" })).toHaveAttribute("aria-pressed", "true");
    const allergy = within(screen.getByRole("group", { name: /알레르기/ }));
    await user.click(allergy.getByRole("button", { name: "모름" }));
    expect(next()).toBeEnabled();
    expect((await api.check.draft())?.health?.safety).toMatchObject({ meds: 1, allergy: 2, herbx: 0 });
  });
});

describe("몸 그림 — 바로 진료가 먼저인 증상 · 그 밖에 · 직접 쓰기", () => {
  it("위험 신호 증상을 고르면 병원 진료가 먼저라는 안내가 보이고, 자세히 묻는 화면은 없다", async () => {
    const mock = await seeded({ at: "region:2", body: { none: false, regions: [2], picks: {}, urgent: [], etc: {} } });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("가슴 · 배")).toBeInTheDocument();
    expect(next()).toHaveTextContent("고를 것 없음 · 다음"); // 원문 b81SymNext — 고르지 않아도 다음 (#135)
    await user.click(screen.getByRole("button", { name: "가슴을 조이는 통증" }));
    expect(screen.getByRole("heading", { name: /병원 진료가 먼저예요/ })).toBeInTheDocument();
    expect(screen.getByText(/한약보다 병원 진료가 먼저예요\. 체크는 이어서 해도 되고, 한약사가 상담 때 꼭 확인해요/)).toBeInTheDocument();
    expect(screen.queryByText(/자살예방 상담전화/)).toBeNull();
    expect(next()).toBeEnabled();
    expect((await api.check.draft())?.body.urgent).toEqual(["2.w.0"]);
    await user.click(next());
    // 증상 자세히 화면 없이 바로 '다른 부위는 어떠세요?' (#132)
    expect(await screen.findByRole("heading", { level: 2, name: "다른 부위는 어떠세요?" })).toBeInTheDocument();
    await user.click(next());
    expect(await h1("하루 시계")).toBeInTheDocument();
  });

  it("'스스로를 해치고 싶은 생각이 듦'을 고르면 자살예방 상담전화 109 안내가 더해진다", async () => {
    const mock = await seeded({ at: "region:6", body: { none: false, regions: [6], picks: {}, urgent: [], etc: {} } });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("마음")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "스스로를 해치고 싶은 생각이 듦" }));
    expect(screen.getByText(/자살예방 상담전화 109\(24시간\)/)).toBeInTheDocument();
  });

  it("'그 밖에 · 직접 쓰기'에 적은 글이 저장된다", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0], picks: {}, urgent: [], etc: {} } });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("머리 · 얼굴")).toBeInTheDocument();
    expect(next()).toBeEnabled();
    await user.type(screen.getByRole("textbox", { name: /그 밖에 · 직접 쓰기/ }), "눈이 시려요");
    expect(next()).toBeEnabled();
    expect((await api.check.draft())?.body.etc).toEqual({ "0": "눈이 시려요" });
  });
});
