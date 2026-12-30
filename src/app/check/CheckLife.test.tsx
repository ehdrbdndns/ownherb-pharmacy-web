// 상담 전 체크 — 하루 시계 · 생활 4화면 · 건강 · 안전 · 몸 그림 위험 신호 (티켓 #110). 이어서 하기 저장으로 원하는 화면에서 시작해 눌러 본다.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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
const next = () => screen.getByRole("button", { name: /^(다음|확인으로 돌아가기|\d+곳 (더 )?고름 · 증상 고르기|더 없어요 · 다음|다음 · \d+개 선택|증상 없음|이 부위 끝 · 다음|다음 · .+)$/ });

describe("하루 시계 — 질문 4개 (사용자 결정 2026-12-21)", () => {
  it("잠: 빈 원에서 시작 · 아래 두 칸으로 한 번에 · 원 칸을 눌러 중간에 깬 때를 비운다 (사용자 결정 2026-12-21)", async () => {
    const mock = await seeded({ at: "clock" });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
    expect(screen.getByText("하루 일과 · 1 / 4")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "잠드는 시각" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "23시 · 비어 있음" })).toBeInTheDocument(); // 미리 칠한 값 없음
    await user.selectOptions(screen.getByRole("combobox", { name: "잠드는 시각" }), "23");
    expect((await api.check.draft())?.clock).toBeUndefined(); // 한 칸만 골랐을 때는 저장하지 않음
    await user.selectOptions(screen.getByRole("combobox", { name: "일어나는 시각" }), "7");
    expect(screen.getByRole("button", { name: "3시 · 잠" })).toHaveAttribute("aria-pressed", "true");
    expect(Object.keys((await api.check.draft())?.clock?.h ?? {})).toHaveLength(8);
    // 3시에 깸 — 칸을 눌러 비운다. 잠드는 · 일어나는 시각은 그대로
    await user.click(screen.getByRole("button", { name: "3시 · 잠" }));
    expect(screen.getByText("23시에 자서 7시에 일어나요 · 잠 7시간 · 중간에 깸 1번")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "잠드는 시각" })).toHaveValue("23");
    expect(screen.getByRole("combobox", { name: "일어나는 시각" })).toHaveValue("7");
    // 원을 누르면 칸이 하나씩 붙는다
    await user.click(screen.getByRole("button", { name: "7시 · 비어 있음" }));
    expect(screen.getByRole("combobox", { name: "일어나는 시각" })).toHaveValue("8");
  });

  it("원을 끌어서 칠한다 (원문 끌기 :36027): 잠은 누른 칸 ~ 뗀 칸, 식사는 지나간 칸마다 (사용자 결정 2026-12-21)", async () => {
    const mock = await seeded({ at: "clock" });
    const { api, user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
    const ring = document.querySelector("svg.check-ring") as SVGSVGElement;
    ring.getBoundingClientRect = () => ({ left: 0, top: 0, width: 236, height: 236, right: 236, bottom: 236, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    const at = (h: number) => {
      const a = ((h + 0.5) / 24) * 2 * Math.PI - Math.PI / 2;
      return { clientX: 118 + 70 * Math.cos(a), clientY: 118 + 70 * Math.sin(a), pointerId: 1 };
    };
    const seg = (name: string) => screen.getByRole("button", { name });
    fireEvent.pointerDown(seg("23시 · 비어 있음"), at(23));
    for (const h of [0, 1, 2, 3, 4, 5, 6]) fireEvent.pointerMove(ring, at(h));
    fireEvent.pointerUp(ring, at(6));
    expect(screen.getByRole("combobox", { name: "잠드는 시각" })).toHaveValue("23");
    expect(screen.getByRole("combobox", { name: "일어나는 시각" })).toHaveValue("7");
    await waitFor(async () => expect(Object.keys((await api.check.draft())?.clock?.h ?? {})).toHaveLength(8));

    await user.click(next());
    expect(await h1("식사는 보통 몇 시에 하세요?")).toBeInTheDocument();
    const ring2 = document.querySelector("svg.check-ring") as SVGSVGElement;
    ring2.getBoundingClientRect = ring.getBoundingClientRect;
    fireEvent.pointerDown(seg("12시 · 비어 있음"), at(12));
    fireEvent.pointerMove(ring2, at(13));
    fireEvent.pointerUp(ring2, at(13));
    expect(screen.getByText("식사: 12시 · 13시")).toBeInTheDocument();
    // 켜진 칸에서 시작해 끌면 지운다
    fireEvent.pointerDown(seg("12시 · 식사"), at(12));
    fireEvent.pointerMove(ring2, at(13));
    fireEvent.pointerUp(ring2, at(13));
    expect(screen.getByText("아직 고른 시각이 없어요")).toBeInTheDocument();
  });

  it("식사 · 커피 · 차 · 불편한 때는 원의 칸을 누른다 · [안 마셔요] · [없어요]", async () => {
    const mock = await seeded({ at: "clock:caf" });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("커피 · 차는 몇 시에 드세요?")).toBeInTheDocument();
    expect(screen.getByText("하루 일과 · 3 / 4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "15시 · 비어 있음" }));
    expect(screen.getByRole("button", { name: "15시 · 커피 · 차" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("커피 · 차: 15시")).toBeInTheDocument(); // 미리 칠한 값 없음
    await user.click(screen.getByRole("button", { name: "안 마셔요" }));
    expect(screen.getByText("아직 고른 시각이 없어요")).toBeInTheDocument();
    expect(Object.values((await api.check.draft())?.clock?.h ?? {})).not.toContain("caf");
    await user.click(next());
    expect(await h1("불편이 특히 심한 때가 있나요?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "22시 · 비어 있음" }));
    expect(screen.getByRole("button", { name: "22시 · 비어 있음 · 불편이 심한 때" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "없어요" })).toBeInTheDocument();
  });

  it("하루 시계를 비워 두면 시계로 채운 값이 없어 수면 시간 · 커피를 다시 묻는다", async () => {
    const mock = await seeded({ at: "clock" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
    for (let i = 0; i < 4; i++) await user.click(next());
    await user.click(next()); // 식사 · 소변
    expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "수면 시간" })).getByText("고르기")).toBeInTheDocument();
    expect(screen.queryByText(/하루 시계에서 가져왔어요/)).toBeNull();
  });

  it("수면 막대를 고치고 앞의 시계로 돌아가면 시계도 같은 시간이다", async () => {
    const mock = await seeded({ at: "clock" });
    const { user } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "잠드는 시각" }), "23");
    await user.selectOptions(screen.getByRole("combobox", { name: "일어나는 시각" }), "7");
    for (let i = 0; i < 5; i++) await user.click(next());
    expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "5시간" }));
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole("button", { name: "이전" }));
    expect(await h1("보통 몇 시에 자고 몇 시에 일어나세요?")).toBeInTheDocument();
    expect(screen.getByText("23시에 자서 4시에 일어나요 · 잠 5시간")).toBeInTheDocument();
    // 시계를 다시 지나가도 고친 시간이 남는다
    for (let i = 0; i < 5; i++) await user.click(next());
    expect(screen.getByRole("button", { name: "5시간" })).toHaveAttribute("aria-pressed", "true");
  });

  it("수면 막대는 시계에 칠한 시간에 미리 놓이고, 눌러서 바로 고친다 (원문 sleepBar :36346)", async () => {
    const mock = await seeded({ at: "life:b" });
    await mock.api.check.saveDraft({ ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: true, regions: [], picks: {} }, clock: { h: { "1": "slp", "2": "slp", "3": "slp", "4": "slp", "5": "slp", "6": "slp" }, bad: [], edited: true }, at: "life:b" });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
    expect(screen.getByText("하루 시계에서 가져왔어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "6시간" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "9시간" }));
    expect(screen.getByRole("button", { name: "9시간" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("하루 시계에서 가져왔어요")).toBeNull();
    await waitFor(async () => expect((await api.check.draft())?.life).toMatchObject({ sleepH5: 4, sleepHr: 9 }));
  });
  it("수면 막대는 끌어서도 고치고, 끌기 끝의 누름이 값을 되돌리지 않는다", async () => {
    const mock = await seeded({ at: "life:b" });
    renderApp({ now: NOW, path: "/check", mock });
    await h1("수면 · 운동 · 스트레스");
    const four = screen.getByRole("button", { name: "4시간" });
    const track = four.parentElement!;
    track.getBoundingClientRect = () => ({ left: 0, width: 350 }) as DOMRect;
    fireEvent.pointerDown(four, { clientX: 10 });
    fireEvent.pointerMove(track, { clientX: 175 });
    fireEvent.pointerUp(track, { clientX: 175 });
    fireEvent.click(four, { detail: 1 });
    expect(screen.getByRole("button", { name: "7시간" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("생활 4화면", () => {
  it("한 끼 식사량 · 소변 색은 그릇 · 컵 그림, 운동 · 스트레스는 세 칸 막대가 보기에 붙는다 (원문 :35910-35921 · 사용자 결정 2026-12-21)", async () => {
    const mock = await seeded({ at: "life:a" });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("식사 · 소변")).toBeInTheDocument();
    for (const t of ["적은 편", "많은 편", "맑다", "진하다"]) expect(screen.getByRole("button", { name: t }).querySelector("svg.check-opt-fig")).not.toBeNull();
    expect(screen.getByRole("button", { name: "단 음식" }).querySelector("svg")).toBeNull();
  });
  it("운동 · 스트레스 보기의 막대는 고른 정도만큼 찬다", async () => {
    const mock = await seeded({ at: "life:b2" /* 나뉘어 있을 때 멈춘 답도 합친 화면에서 이어진다 */ });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("수면 · 운동 · 스트레스")).toBeInTheDocument();
    const on = (t: string) => screen.getByRole("button", { name: t }).querySelectorAll("rect.is-on").length;
    expect([on("거의 안 함"), on("주 1~2회"), on("주 3회 이상")]).toEqual([1, 2, 3]);
    expect([on("적음"), on("보통"), on("많음")]).toEqual([1, 2, 3]);
  });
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
    // 종류는 아래에서 올라오는 창에서 고른다 (원문 v13.69R)
    const sheet = within(screen.getByRole("dialog", { name: "갑상선 질환" }));
    await user.click(sheet.getByRole("button", { name: "확인" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const chip = () => screen.getByRole("button", { name: /^갑상선 질환/ });
    expect(chip()).toHaveTextContent("종류 고르기");
    await user.click(chip()); // 다시 누르면 풀리고
    await user.click(chip()); // 고르면 창이 또 열린다
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "저하증" }));
    await user.click(screen.getByRole("button", { name: "확인" }));
    expect(chip()).toHaveTextContent("저하증");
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
    const sheet = within(screen.getByRole("dialog", { name: "지금 먹는 약 · 건강기능식품" }));
    expect(sheet.queryByText(/사진/)).toBeNull(); // 약봉투 사진 올리기는 넣지 않는다 (사용자 결정(2026-12-30))
    await user.click(sheet.getByRole("button", { name: "혈압약" }));
    await user.click(sheet.getByRole("button", { name: "당뇨약" }));
    await user.click(sheet.getByRole("button", { name: "확인" }));
    expect(meds.getByText("상담 때 한약사가 꼭 여쭤봐요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "남은 4개 모두 아니요" })); // 이미 고른 줄은 그대로
    expect(meds.getByRole("button", { name: "예 · 자세히 2개 고름" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("img", { name: "복용 · 안전 6개 중 6개 답함" })).toBeInTheDocument();
    const allergy = within(screen.getByRole("group", { name: /알레르기/ }));
    await user.click(allergy.getByRole("button", { name: "모름" }));
    expect(next()).toBeEnabled();
    expect((await api.check.draft())?.health).toMatchObject({ safety: { meds: 1, allergy: 2, herbx: 0 }, detail: { meds: ["혈압약", "당뇨약"] } });
    // '아니요'로 바꾸면 자세한 답도 지워진다
    await user.click(meds.getByRole("button", { name: "아니요" }));
    expect((await api.check.draft())?.health).not.toHaveProperty("detail");
  });
});

describe("비만치료제 '예' 창", () => {
  it("'그만뒀어요'를 고르면 마지막으로 쓴 달을 고른다 · 안 골라도 다음으로 갈 수 있다", async () => {
    const mock = await seeded({ at: "safety", health: { dx: ["없음"], thy: null, safety: { meds: 0, herbx: 0, allergy: 0, op2w: 0, bleed: 0 } } });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await h1("복용 · 안전 확인")).toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: /비만치료제/ })).getByRole("button", { name: "예" }));
    const sheet = within(screen.getByRole("dialog", { name: "최근 3개월 비만치료제 · 식욕억제제" }));
    expect(sheet.queryByRole("group", { name: "마지막 사용" })).toBeNull();
    await user.click(sheet.getByRole("button", { name: "그만뒀어요" }));
    expect(next()).toBeEnabled(); // 달은 고르지 않아도 된다
    await user.click(within(sheet.getByRole("group", { name: "마지막 사용" })).getByRole("button", { name: "8월" }));
    await user.click(sheet.getByRole("button", { name: "확인" }));
    expect(next()).toBeEnabled();
    expect((await api.check.draft())?.health?.detail).toEqual({ dietUse: "stopped", dietLast: 8 });
  });
});

describe("몸 그림 — 그 밖에 · 직접 쓰기", () => {
  it("바로 진료 상자는 원문대로 보이지 않는다 (사용자 결정(2026-12-30))", async () => {
    const mock = await seeded({ at: "region:6", body: { none: false, regions: [6], picks: {}, urgent: [], etc: {} } });
    renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByRole("heading", { level: 2, name: "마음" })).toBeInTheDocument();
    expect(screen.queryByText(/병원 진료가 먼저/)).toBeNull();
    expect(screen.queryByRole("button", { name: "스스로를 해치고 싶은 생각이 듦" })).toBeNull();
  });

  it("'그 밖에 · 직접 쓰기'에 적은 글이 저장된다", async () => {
    const mock = await seeded({ at: "region:0", body: { none: false, regions: [0], picks: {}, urgent: [], etc: {} } });
    const { user, api } = renderApp({ now: NOW, path: "/check", mock });
    expect(await screen.findByRole("heading", { level: 2, name: "머리 · 얼굴" })).toBeInTheDocument();
    expect(next()).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "+ 목록에 없는 증상 적기" })); // 직접 쓰기는 접혀 있다 (사용자 결정 2026-12-21)
    await user.type(screen.getByRole("textbox", { name: /목록에 없는 증상/ }), "눈이 시려요");
    expect(next()).toBeEnabled();
    expect((await api.check.draft())?.body.etc).toEqual({ "0": "눈이 시려요" });
  });
});
