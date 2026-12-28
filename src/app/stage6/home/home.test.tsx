// 6단계 홈 (티켓 #139) — 손님이 읽는 글과 누르는 것. 기대 글은 원문 화면 그대로. 크기 · 색은 원문 견주기(e2e compare)가 잰다
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { NAVER_BOOKING_URL } from "../../../config";
import { demoCustomer, variants, type Stage6Fixture } from "../../../demo/stage6/fixtures";
import { S6Shell } from "..";
import { HomeView, type HomeViewProps } from "./HomeView";

const show = (f: Stage6Fixture, more: Partial<HomeViewProps> = {}) => {
  const onAnswer = vi.fn(), onStartCheck = vi.fn();
  render(
    <MemoryRouter>
      <HomeView {...f} name={f.customer.name} storeName={f.store.name} todayDate="2026-09-24" check={{ kind: "none" }} onAnswer={onAnswer} onStartCheck={onStartCheck} {...more} />
    </MemoryRouter>,
  );
  return { onAnswer, onStartCheck };
};
const card = (name: string) => screen.getByRole("region", { name });
const rows = () => within(card("내 현재 상태")).getAllByRole("listitem").map((li) => li.textContent);

it("다 드신 손님(남은 점검 없음 · 예약 있음): 인사 · 내 예약 · 현재 상태만 원문 글자 그대로", () => {
  show(demoCustomer);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("최○○님 · 다 드신 지 15일째");
  expect(card("내 예약")).toHaveTextContent(/^내 예약바꾸기오늘 15:00재방문 · 현대백화점 판교점 지하 1층$/);
  expect(screen.queryByText("남은 약")).not.toBeInTheDocument();
  expect(screen.queryByText("다음 점검")).not.toBeInTheDocument();
  expect(card("내 현재 상태")).toHaveTextContent(/^내 현재 상태 · 다 드신 뒤 7일 점검 답편해졌어요/);
  expect(rows()).toEqual(["①아침 얼굴 붓기6/10", "②식후 더부룩0/10"]);
  expect(screen.getByText("“생리통은 확실히 덜해요”")).toBeInTheDocument();
  expect(card("내 현재 상태")).toHaveTextContent("0 편해요 · 10 가장 불편해요“생리통은");
  expect(screen.queryByRole("region", { name: "다음 예약" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "홈", current: "page" })).toBeInTheDocument();
});

it("답의 한마디가 없으면 그 줄만 없다", () => {
  show(demoCustomer, { notes: undefined });
  expect(screen.queryByText(/“/)).not.toBeInTheDocument();
  expect(rows()).toHaveLength(2);
});

it("점검에 답한 적이 없으면 '상담 날 기준' 점수이고 꼬리표가 없다", () => {
  show(variants.noAnswer);
  expect(card("내 현재 상태")).toHaveTextContent(/^내 현재 상태 · 상담 날 기준①/);
  expect(rows()).toEqual(["①아침 얼굴 붓기9/10", "②식후 더부룩3/10"]);
});

it("지금 컨디션을 남기면 점수만 바뀌고 기준 · 꼬리표는 마지막 점검 그대로", () => {
  show({ ...demoCustomer, answers: [...demoCustomer.answers, { kind: "condition", scores: [5, 1] }] });
  expect(rows()).toEqual(["①아침 얼굴 붓기5/10", "②식후 더부룩1/10"]);
  expect(card("내 현재 상태")).toHaveTextContent("다 드신 뒤 7일 점검 답편해졌어요");
});

it.each([[variants.one, 1], [variants.four, 4]] as const)("불편 개수만큼 줄이 나온다", (f, n) => {
  show(f);
  expect(rows()).toHaveLength(n);
});

describe("남은 약 · 다음 점검", () => {
  const cell = (label: string) => screen.queryByText(label)?.parentElement?.textContent;
  it("드시는 중이면 두 칸", () => {
    show(variants.taking);
    expect([cell("남은 약"), cell("다음 점검")]).toEqual(["남은 약9일치", "다음 점검9/26 · 7일째"]);
  });
  it("드시는 중인데 남은 점검이 없으면 '없어요'까지 두 칸", () => {
    show({ ...variants.taking, checkDays: [3] });
    expect([cell("남은 약"), cell("다음 점검")]).toEqual(["남은 약9일치", "다음 점검없어요"]);
  });
  it("다 드셨고 점검이 남았으면 '다음 점검' 한 칸만 (원문 v13.69R)", () => {
    show(variants.finishedCheckLeft);
    expect(cell("남은 약")).toBeUndefined();
    expect(cell("다음 점검")).toMatch(/^다음 점검\d+\/\d+ · 다 드신 뒤 7일$/);
  });
});

describe("내 예약", () => {
  it("[바꾸기]는 네이버 예약으로 가는 링크", () => {
    show(demoCustomer);
    expect(within(card("내 예약")).getByRole("link", { name: "바꾸기" })).toHaveAttribute("href", NAVER_BOOKING_URL);
  });
  it("예약이 없으면 '잡힌 예약이 없어요'", () => {
    show(variants.noBooking);
    expect(card("내 예약")).toHaveTextContent(/^내 예약잡힌 예약이 없어요$/);
  });
  it("오늘이 아닌 예약은 '오늘' 자리에 날짜 (설계서 '원문과 다른 곳')", () => {
    show({ ...demoCustomer, booking: { date: "2026-10-08", time: "11:30", kind: "재방문" } });
    expect(card("내 예약")).toHaveTextContent("10/8 11:30");
  });

  it("체크 열림: [상담 전 체크하기]를 키보드로 누르면 체크를 연다", async () => {
    const { onStartCheck } = show(demoCustomer, { check: { kind: "open", going: false } });
    within(card("내 예약")).getByRole("button", { name: "상담 전 체크하기" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onStartCheck).toHaveBeenCalledTimes(1);
  });
  it("하던 체크는 '이어서 하기'", () => {
    show(demoCustomer, { check: { kind: "open", going: true } });
    expect(screen.getByRole("button", { name: "상담 전 체크 이어서 하기" })).toBeInTheDocument();
  });
  it("체크 보냄: 단추 대신 완료 표시", () => {
    show(demoCustomer, { check: { kind: "sent", sentAt: "2026-09-23T10:00:00+09:00" } });
    expect(card("내 예약")).toHaveTextContent("상담 전 체크 완료");
    expect(within(card("내 예약")).queryByRole("button")).not.toBeInTheDocument();
  });
  it("체크 잠김: 눌리지 않고 까닭이 보인다", async () => {
    const { onStartCheck } = show(demoCustomer, { check: { kind: "locked", why: "상담 시각이 지나 닫혔어요" } });
    const b = screen.getByRole("button", { name: "상담 전 체크하기" });
    await userEvent.click(b);
    expect(b).toBeDisabled();
    expect(b).toHaveAccessibleDescription("상담 시각이 지나 닫혔어요");
    expect(onStartCheck).not.toHaveBeenCalled();
  });
  it("예약이 없으면 체크 단추도 없다", () => {
    show(variants.noBooking, { check: { kind: "open", going: false } });
    expect(screen.queryByRole("button", { name: /상담 전 체크/ })).not.toBeInTheDocument();
  });
});

it("예약이 없으면 '다음 예약' 칸이 있고 [예약하기]는 네이버 예약으로 가는 링크", () => {
  show(variants.noBooking);
  expect(card("다음 예약")).toHaveTextContent(/^다음 예약이어 드실지 상담예약하기$/);
  expect(screen.getByRole("link", { name: "예약하기" })).toHaveAttribute("href", NAVER_BOOKING_URL);
});

it("[오늘 상태 답하기]는 놓친 점검이 있으면 그 점검을, 없으면 지금 컨디션을 연다", async () => {
  const a = show(variants.missed);
  await userEvent.click(screen.getByRole("button", { name: "오늘 상태 답하기" }));
  expect(a.onAnswer).toHaveBeenCalledWith({ kind: "check-in", day: 7 });
});

describe("PC 전용 배치", () => {
  const wide = (f: Stage6Fixture, matches = true) => {
    vi.stubGlobal("matchMedia", () => ({ matches, addEventListener() {}, removeEventListener() {} }));
    const onAnswer = vi.fn();
    render(
      <MemoryRouter>
        <S6Shell>
          <HomeView {...f} name={f.customer.name} storeName={f.store.name} todayDate="2026-09-24" check={{ kind: "none" }} onAnswer={onAnswer} onStartCheck={vi.fn()} />
        </S6Shell>
      </MemoryRouter>,
    );
    return onAnswer;
  };
  afterEach(() => vi.unstubAllGlobals());

  const names = () => screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
  it("오늘 할 일 → 남은 약 · 내 예약 → 내 현재 상태 차례이고 답하기는 맨 위 하나뿐", async () => {
    const onAnswer = wide(variants.taking);
    expect(names()).toEqual(["오늘 할 일", "남은 약", "내 예약", "내 현재 상태"]);
    expect(card("오늘 할 일")).toHaveTextContent("다음 점검9/26 · 7일째");
    await userEvent.click(within(card("오늘 할 일")).getByRole("button", { name: "오늘 상태 답하기" }));
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(screen.getAllByRole("button", { name: "오늘 상태 답하기" })).toHaveLength(1);
  });

  it("예약이 없으면 '다음 예약'이 더 있다", () => {
    wide({ ...variants.taking, booking: null });
    expect(names()).toEqual(["오늘 할 일", "남은 약", "내 예약", "다음 예약", "내 현재 상태"]);
  });
  it("다 드셨고 남은 점검도 없으면 빈 소식이 없다", () => {
    wide(demoCustomer);
    expect(names()).toEqual(["오늘 할 일", "내 예약", "내 현재 상태"]);
    expect(card("오늘 할 일")).not.toHaveTextContent("다음 점검");
  });

  it("창이 좁으면 휴대폰 화면 그대로", () => {
    wide(variants.taking, false);
    expect(screen.queryByRole("region", { name: "오늘 할 일" })).not.toBeInTheDocument();
    expect(screen.getByText("다음 점검")).toBeInTheDocument();
  });
});
