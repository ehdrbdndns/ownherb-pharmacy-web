// 질문 규칙 (티켓 #140) — 기대값은 원문 v13.37R에서 옮긴 글자와 시연 화면에 뜬 시각
import { askReceipt, ASK_CATEGORIES } from "./ask";

it("질문 종류 여섯과 예문은 원문 글자 그대로 (:6336)", () => {
  expect(ASK_CATEGORIES.map((c) => c.label)).toEqual(["복용 방법", "불편·부작용", "다른 약과 함께", "생활·식사", "재주문·배송", "기타"]);
  expect(ASK_CATEGORIES.map((c) => c.examples)).toEqual([
    ["식전·식후 언제 먹나요?", "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?", "데워서 먹어야 하나요?"],
    ["먹고 나서 속이 쓰려요", "잠이 잘 안 와요", "두드러기가 났어요"],
    ["감기약과 같이 먹어도 되나요?", "유산균은 시간 간격을 둬야 하나요?", "병원 약이 새로 생겼어요"],
    ["커피 마셔도 되나요?", "이번 주에 술자리가 있어요", "운동은 언제 하는 게 좋을까요?"],
    ["같은 처방으로 다시 받고 싶어요", "택배로 받을 수 있나요?"],
    ["리포트를 다시 받고 싶어요"],
  ]);
});

const HOURS = "10:30~20:00";
const at = (time: string, cat: "how" | "side" = "how", hours = HOURS) => askReceipt(`2026-09-24T${time}:00+09:00`, cat, hours);

it("영업시간 안에 다 답할 수 있으면 원문 그대로: 보통 2시간 뒤, 불편·부작용은 30분 뒤", () => {
  expect(at("14:32")).toEqual({ asked: "14:32", answerBy: "16:32", nextDay: null, within: "2시간 안", late: false });
  expect(at("14:32", "side")).toEqual({ asked: "14:32", answerBy: "15:02", nextDay: null, within: "30분 안", late: false });
  expect(at("10:30")).toMatchObject({ answerBy: "12:30", late: false });
  expect(at("18:00")).toMatchObject({ answerBy: "20:00", nextDay: null, late: false });
});

// 사용자 결정(2026-12-23): 답변 시각은 영업시간 안에서만 센다
it("문 열기 전이면 그날 여는 때부터 센다", () => {
  expect(at("10:29")).toEqual({ asked: "10:29", answerBy: "12:30", nextDay: null, within: "10:30부터", late: true });
  expect(at("00:30", "side")).toMatchObject({ answerBy: "11:00", nextDay: null, within: "10:30부터" });
});

it("문 닫기 전에 다 못 채우면 남은 시간을 다음 날 여는 때부터 잇는다", () => {
  expect(at("19:00")).toEqual({ asked: "19:00", answerBy: "11:30", nextDay: "2026-09-25", within: "영업시간 2시간 안", late: true });
  expect(at("19:45", "side")).toMatchObject({ answerBy: "10:45", nextDay: "2026-09-25", within: "영업시간 30분 안" });
});

it("문 닫은 뒤면 다음 날 여는 때부터 센다", () => {
  expect(at("20:00")).toMatchObject({ answerBy: "12:30", nextDay: "2026-09-25", within: "내일 10:30부터" });
  expect(at("23:00", "side")).toEqual({ asked: "23:00", answerBy: "11:00", nextDay: "2026-09-25", within: "내일 10:30부터", late: true });
});

it("영업시간을 읽을 수 없으면 원문대로 보낸 때부터 센다", () => {
  expect(at("23:10", "how", "전화 문의")).toEqual({ asked: "23:10", answerBy: "01:10", nextDay: "2026-09-25", within: "2시간 안", late: false });
});
