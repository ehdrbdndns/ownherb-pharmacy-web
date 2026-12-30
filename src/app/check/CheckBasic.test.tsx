// 상담 전 체크 — 기본정보 · BMI 막대 (티켓 #133). 원문 v13.15R 기본정보 한 화면(IK basic :3034 · G-ik3 :35214-35421 · 한-17 :54580-54603 · 고-3 :54423-54432)
// 과 버그 셋(몸무게 소수 · 임신 중 '예'면 준비 중 다시 묻지 않음 · 생년월일 Enter)을 API 묶음(메모리 가짜 구현) 위에서 눌러 본다.
import { screen, within } from "@testing-library/react";
import type { AppConsentInput, CheckAnswers } from "../../api/types";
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

/** 앱 연결 · 동의 · 확정 예약까지 마치고 체크를 at 화면에서 여는 가짜 구현 */
async function at(where: string, a: Partial<CheckAnswers> = {}) {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: a.target === "kid" ? "아이" : "본인", ...ME, requestedAt: NOW.toISOString() }]);
  await mock.api.link.saveConsent(REQ_ONLY);
  const birth = a.birth ?? "19900501";
  if (+birth.slice(0, 4) >= 2012) await mock.api.check.agreeGuardianHere();
  await mock.api.check.saveDraft({ ...newAnswers(), birth, at: where, ...a });
  return renderApp({ now: NOW, path: "/check", mock });
}

const h1 = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
const next = () => screen.getByRole("button", { name: /^(다음|확인으로 돌아가기)$/ });
const field = (name: RegExp) => screen.getByRole("textbox", { name });
const healthy = (age: number, sex: "여" | "남") => setAllNo({ answers: setDx(newAnswers(), "없음"), age, sex }).health;

describe("기본정보 — 원문 한 화면 (작성 · 생년월일 · 나이 → 성별 → 키 · 몸무게 → 키·몸무게 지수)", () => {
  it("제목 · 도움말 · 위 줄 · 성별 · 키 · 몸무게 칸이 원문 문구 그대로", async () => {
    await at("basic");
    expect(await h1("기본정보")).toBeInTheDocument();
    expect(screen.getByText("용량과 주의 사항을 정하는 데 쓰여요.")).toBeInTheDocument();
    const who = screen.getByRole("list", { name: "작성 · 생년월일 · 나이" });
    expect(within(who).getByText("작성")).toBeInTheDocument();
    expect(within(who).getByText("복용하실 분 본인")).toBeInTheDocument();
    expect(within(who).getByText("1990년 5월생")).toBeInTheDocument();
    expect(within(who).getByText("만 36세")).toBeInTheDocument();
    const sex = screen.getByRole("group", { name: "성별" });
    expect(within(sex).getByRole("button", { name: "여자" })).toBeInTheDocument();
    expect(within(sex).getByRole("button", { name: "남자" })).toBeInTheDocument();
    // 빈 칸 + 옅은 예시 글 '예: 162' · '예: 56' (원문 :54590), 단위는 칸 안 cm · kg
    expect(field(/^키/)).toHaveAttribute("placeholder", "예: 162");
    expect(field(/^몸무게/)).toHaveAttribute("placeholder", "예: 56");
    expect(field(/^키/)).toHaveAttribute("inputmode", "decimal");
    expect(screen.getByText("cm")).toBeInTheDocument();
    expect(screen.getByText("kg")).toBeInTheDocument();
  });

  it("키 · 몸무게를 적기 전에는 [다음]이 막힌다 — 성별은 처음부터 '여자'가 골라져 있다 (사용자 결정 2026-12-30)", async () => {
    const { user } = await at("basic");
    expect(await h1("기본정보")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    expect(screen.getByText("키와 몸무게를 적어 주세요")).toBeInTheDocument();
    await user.type(field(/^키/), "162");
    await user.type(field(/^몸무게/), "55.5");
    expect(screen.getByRole("button", { name: "여자" })).toHaveAttribute("aria-pressed", "true");
    expect(next()).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "남자" }));
    expect(screen.getByRole("button", { name: "여자" })).toHaveAttribute("aria-pressed", "false");
    expect(next()).toBeEnabled();
  });

  it("이미 '남자'를 고른 사람은 그대로 남자", async () => {
    await at("basic", { sex: "남" });
    expect(await h1("기본정보")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "남자" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "여자" })).toHaveAttribute("aria-pressed", "false");
  });

  it("범위 밖이면 원문 문구 '키를 다시 확인해 주세요 · 120~220cm' · 만 13세 미만은 범위가 따로", async () => {
    const a = await at("basic", { sex: "여" });
    expect(await h1("기본정보")).toBeInTheDocument();
    await a.user.type(field(/^키/), "110");
    await a.user.type(field(/^몸무게/), "50");
    expect(screen.getByText("키를 다시 확인해 주세요 · 120~220cm")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    a.unmount();

    const k = await at("basic", { birth: "20150101", sex: "여" });
    expect(await h1(/기본정보/)).toBeInTheDocument();
    await k.user.type(field(/^키/), "110");
    await k.user.type(field(/^몸무게/), "2");
    expect(screen.getByText("몸무게를 다시 확인해 주세요 · 3~150kg")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await k.user.type(field(/^몸무게/), "0");
    expect(next()).toBeEnabled();
  });
});

describe("버그: 몸무게 55.5가 55.5로 들어간다 (키도 소수 한 자리 — 원문 step 0.1)", () => {
  it("한 글자씩 쳐도 점이 사라지지 않고, 저장도 55.5 · 162.5", async () => {
    const { user, api } = await at("basic", { sex: "여" });
    expect(await h1("기본정보")).toBeInTheDocument();
    await user.type(field(/^몸무게/), "55.5");
    expect(field(/^몸무게/)).toHaveValue("55.5");
    await user.type(field(/^키/), "162.5");
    expect(field(/^키/)).toHaveValue("162.5");
    await user.click(next());
    expect(await h1("무엇부터 이야기할까요?")).toBeInTheDocument();
    expect(await api.check.draft()).toMatchObject({ height: 162.5, weight: 55.5 });
  });
});

describe("BMI 막대 — '키·몸무게 지수' 15~35, 경계 18.5 · 23 · 25 (원문 :35387-35400)", () => {
  it("값이 없으면 '-' · 경계 글자 셋", async () => {
    await at("basic", { sex: "여" });
    expect(await h1("기본정보")).toBeInTheDocument();
    const bar = screen.getByRole("img", { name: "키·몸무게 지수 값 없음" });
    expect(within(bar).getByText("키·몸무게 지수")).toBeInTheDocument();
    expect(within(bar).getByText("-")).toBeInTheDocument();
    expect(["18.5", "23", "25"].map((t) => within(bar).getByText(t))).toHaveLength(3);
  });

  it("키 162 · 몸무게 55.5 → 21.1, 18.5~23 칸이 켜지고 손잡이가 30.5%", async () => {
    const { user } = await at("basic", { sex: "여" });
    expect(await h1("기본정보")).toBeInTheDocument();
    await user.type(field(/^키/), "162");
    await user.type(field(/^몸무게/), "55.5");
    const bar = screen.getByRole("img", { name: "키·몸무게 지수 21.1 (구간 경계 18.5 · 23 · 25)" });
    expect(within(bar).getByText("21.1")).toBeInTheDocument();
    const segs = bar.querySelectorAll(".check-bmi-seg");
    expect(segs).toHaveLength(4);
    expect([...segs].map((s) => s.classList.contains("is-on"))).toEqual([false, true, false, false]);
    expect((bar.querySelector(".check-bmi-knob") as HTMLElement).style.left).toBe("30.5%");
  });

  it("아이 대상: 제목 '아이: 아이의 기본정보' · 머리 '아이 기준' · '아이 성별' · 작성 보호자", async () => {
    await at("basic", { target: "kid", under14: false, birth: "20160301", sex: "여" });
    expect(await h1("아이: 아이의 기본정보")).toBeInTheDocument();
    expect(screen.getByText("아이 기준")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "아이 성별" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "작성 · 생년월일 · 나이" })).getByText("보호자")).toBeInTheDocument();
  });

  it("아이 대상이 만 19세 이상이면 [다음]이 원문 문구로 막히고, ‹ 이전으로 대상 화면에 가 '본인'을 고르면 다시 진행된다 (:3056)", async () => {
    const { user } = await at("basic", { target: "kid", birth: "20060101", sex: "여", height: 162, weight: 55.5 });
    expect(await h1("아이의 기본정보")).toBeInTheDocument(); // 만 20세 — '아이: '는 붙지 않음
    expect(screen.getByText("성인 자녀는 본인 동의가 필요해요 · 동의 단계에서 체크해 주세요")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    for (let i = 0; i < 5 && !screen.queryByRole("heading", { level: 1, name: "누가 상담받으세요?" }); i++) {
      await user.click(screen.getByRole("button", { name: /이전/ }));
    }
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^본인/ }));
    await user.click(await screen.findByRole("button", { name: /^다음$/ }));
    expect(await h1("생년월일")).toBeInTheDocument(); // 대상을 바꾸면 생년월일 · 키 · 몸무게를 지운다 (relDefaults :3129)
    await user.type(field(/생년월일/), "19900501{Enter}");
    expect(await h1("기본정보")).toBeInTheDocument();
    expect(screen.queryByText(/성인 자녀는/)).toBeNull();
  });

  it("아이 대상이 만 18세면 막지 않는다", async () => {
    const { user } = await at("basic", { target: "kid", under14: false, birth: "20080101", sex: "여", height: 160, weight: 50 });
    expect(await h1("아이: 아이의 기본정보")).toBeInTheDocument();
    expect(screen.queryByText(/성인 자녀는/)).toBeNull();
    await user.click(next());
    expect(await h1("아이: 무엇부터 이야기할까요?")).toBeInTheDocument();
  });

  it("만 18세 이하는 막대 대신 '아이는 나이 · 성별 기준으로 한약사가 봐요' (원문 :54423-54432)", async () => {
    await at("basic", { birth: "20100601", sex: "여", height: 160, weight: 50 });
    expect(await h1(/기본정보/)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /키·몸무게 지수/ })).toBeNull();
    expect(screen.getByRole("note")).toHaveTextContent("아이는 나이 · 성별 기준으로 한약사가 봐요");
  });
});

describe("옛 이어서 하기 (#133 전: 성별 · 키와 몸무게 두 화면)", () => {
  it("키 · 몸무게를 비운 채 '키와 몸무게' 화면에 저장했던 답은 기본정보에서 이어서, 적으면 넘어간다", async () => {
    const { user } = await at("size", { sex: "여" });
    expect(await h1("기본정보")).toBeInTheDocument();
    expect(screen.getByText("키와 몸무게를 적어 주세요")).toBeInTheDocument();
    await user.type(field(/^키/), "162");
    await user.type(field(/^몸무게/), "56");
    await user.click(next());
    expect(await h1("무엇부터 이야기할까요?")).toBeInTheDocument();
  });
});

describe("생년월일 화면 — 원문대로 (birthHTML :28173-28181 · G-ik2 ageSync :35057-35078, #133 인계)", () => {
  it("도움말 한 줄 · '생년월일 8자리 · 예: 19950612' · 점 찍힌 값 · 빈 칸 안내 → 만 나이 칸(나이대 · 본인이 직접 동의해요). 나이 눈금은 없다 (원문 v13.69R)", async () => {
    const { user } = await at("birth", { birth: "" });
    expect(await h1("생년월일")).toBeInTheDocument();
    expect(screen.getByText("만 나이를 확인해서 보호자 동의가 필요한지 정해요.")).toBeInTheDocument();
    const box = screen.getByRole("textbox", { name: "생년월일 8자리 · 예: 19950612" });
    expect(box).toHaveAttribute("placeholder", "1995.06.12");
    expect(screen.getByText("8자리를 다 넣으면 만 나이가 나와요")).toBeInTheDocument();
    await user.type(box, "19900612");
    expect(box).toHaveValue("1990.06.12");
    expect(screen.getByText("만 36세 · 30대 중반")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /기준 눈금/ })).toBeNull();
    expect(screen.queryByText("90세")).toBeNull();
    expect(screen.getByText("본인이 직접 동의해요")).toBeInTheDocument();
  });

  it("만 14세 미만이면 '보호자 동의가 먼저 필요해요' + 원문 안내", async () => {
    const { user } = await at("birth", { birth: "" });
    await user.type(await screen.findByRole("textbox", { name: /생년월일 8자리/ }), "20150301");
    expect(screen.getByText("만 11세 · 소아")).toBeInTheDocument();
    expect(screen.getByText("보호자 동의가 먼저 필요해요")).toBeInTheDocument();
    expect(screen.getByText(/만 14세 미만이에요 · 다음 화면에서/)).toHaveTextContent("만 14세 미만이에요 · 다음 화면에서 보호자 동의를 받아요. 보호자가 곁에서 직접 동의해 주세요.");
  });
});

describe("버그: 생년월일 화면에서 Enter로 다음으로 넘어간다", () => {
  it("8자리를 다 넣고 Enter → 다음 화면 · 7자리에서 Enter는 그대로", async () => {
    const { user } = await at("birth", { birth: "" });
    expect(await h1("생년월일")).toBeInTheDocument();
    const box = screen.getByRole("textbox", { name: /생년월일 8자리/ });
    await user.type(box, "1990050{Enter}");
    expect(screen.getByRole("heading", { level: 1, name: "생년월일" })).toBeInTheDocument();
    await user.type(box, "1{Enter}");
    expect(await h1("기본정보")).toBeInTheDocument();
  });
});

describe("버그: 임신 중 '예'면 임신 준비 중을 다시 묻지 않는다", () => {
  const WOMAN = { birth: "19900501", sex: "여" as const, height: 162, weight: 56, start: "body" as const, body: { none: true, regions: [], picks: {} }, health: healthy(36, "여"), mens: 2, mensDetail: { lmp: "unknown", col: 0, clot: 0 } };

  const row = (q: string | RegExp) => screen.queryByRole("group", { name: q });
  const ans = (q: string | RegExp, name: string) => within(screen.getByRole("group", { name: q })).getByRole("button", { name });

  it("'임신 중인가요?' 예 → '임신 준비 중인가요?' 줄이 빠지고, 아니요로 바꾸면 돌아온다", async () => {
    const { user } = await at("preg:now", WOMAN); // 나뉘어 있던 옛 자리로도 이어진다
    expect(await h1("생리 · 임신 · 수유")).toBeInTheDocument();
    expect(row("임신 준비 중인가요?")).toBeInTheDocument();
    await user.click(ans("임신 중인가요?", "예"));
    expect(row("임신 준비 중인가요?")).toBeNull();
    expect(screen.getByRole("img", { name: "임신 · 수유 4개 중 1개 답함" })).toBeInTheDocument();
    expect(screen.getByText("상담 때 한약사가 꼭 여쭤봐요")).toBeInTheDocument();
    await user.click(ans("임신 중인가요?", "아니요"));
    expect(row("임신 준비 중인가요?")).toBeInTheDocument();
  });

  it("[아래 n개 모두 아니요]는 안 답한 줄만 채운다", async () => {
    const { user, api } = await at("mens", WOMAN);
    await h1("생리 · 임신 · 수유");
    expect(screen.getByRole("button", { name: "아래 5개 모두 아니요" })).toBeInTheDocument();
    await user.click(ans("현재 수유 중인가요?", "모름"));
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "남은 4개 모두 아니요" }));
    expect(screen.getByText("모두 답했어요 · 바꾸려면 줄을 눌러 주세요")).toBeInTheDocument();
    await user.click(next());
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect((await api.check.draft())?.preg).toEqual({ now: 0, plan: 0, lact: 2, ivf: 0, maybe: 0 });
  });

  it("옛 이어서 하기에 임신 중 '예' + 준비 중 답이 남아 있어도 보낸 답에는 준비 중이 없다", async () => {
    const { user, api } = await at("review", { ...WOMAN, preg: { now: 1, plan: 1, lact: 0, ivf: 0, maybe: 0 } });
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "제출하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "체크를 보냈어요." })).toBeInTheDocument(); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21)
    await user.click(screen.getByRole("link", { name: "처음 화면으로" }));
    expect(await screen.findByTestId("check-card")).toHaveAttribute("data-state", "sent");
    const st = await api.check.status();
    expect(st.state === "sent" && st.answers.preg).toEqual({ now: 1, lact: 0, ivf: 0, maybe: 0 });
  });

  it("준비 중을 답한 뒤 돌아가 임신 중을 '예'로 바꾸면 확인 화면에도 준비 중이 없고 보낼 수 있다", async () => {
    const { user, api } = await at("preg:now", { ...WOMAN, preg: { now: 0, plan: 1, lact: 0, ivf: 0, maybe: 0 } });
    expect(await h1("생리 · 임신 · 수유")).toBeInTheDocument();
    await user.click(ans("임신 중인가요?", "예"));
    await user.click(next());
    expect(await h1("마지막으로 확인해 주세요")).toBeInTheDocument();
    expect(screen.queryByText(/임신 준비 중인가요/)).toBeNull();
    expect(await api.check.draft()).not.toHaveProperty("preg.plan");
    await user.click(screen.getByRole("button", { name: "제출하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "체크를 보냈어요." })).toBeInTheDocument(); // 보낸 뒤 화면 (원문 postDone · 사용자 결정 2026-12-21)
    await user.click(screen.getByRole("link", { name: "처음 화면으로" }));
    expect(await screen.findByTestId("check-card")).toHaveAttribute("data-state", "sent");
  });
});
