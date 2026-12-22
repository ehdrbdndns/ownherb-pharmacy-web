// 6단계 질문 규칙 (티켓 #140) — 원문 v13.37R: 종류와 예문 QCAT :6336 · 답변 시간 qSla :6343 · 접수 화면 시각 :47623-47633. 순수 함수.
import type { QuestionCategory } from "../../api/types";
import { addDays, kstDate, kstTime } from "../date";

/** 질문 종류 — 화면 순서 · 문구 · 자주 묻는 문장 */
export const ASK_CATEGORIES: { id: QuestionCategory; label: string; examples: string[] }[] = [
  { id: "how", label: "복용 방법", examples: ["식전·식후 언제 먹나요?", "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?", "데워서 먹어야 하나요?"] },
  { id: "side", label: "불편·부작용", examples: ["먹고 나서 속이 쓰려요", "잠이 잘 안 와요", "두드러기가 났어요"] },
  { id: "drug", label: "다른 약과 함께", examples: ["감기약과 같이 먹어도 되나요?", "유산균은 시간 간격을 둬야 하나요?", "병원 약이 새로 생겼어요"] },
  { id: "life", label: "생활·식사", examples: ["커피 마셔도 되나요?", "이번 주에 술자리가 있어요", "운동은 언제 하는 게 좋을까요?"] },
  { id: "order", label: "재주문·배송", examples: ["같은 처방으로 다시 받고 싶어요", "택배로 받을 수 있나요?"] },
  { id: "etc", label: "기타", examples: ["리포트를 다시 받고 싶어요"] },
];

/** 질문 글의 길이 한도 — 화면은 여기까지만 쳐지고, 서버는 넘치면 받지 않는다 */
export const ASK_MAX = 500;

export interface AskReceipt {
  /** 보낸 때 'HH:MM' */
  asked: string;
  /** 답하기로 한 때 'HH:MM' */
  answerBy: string;
  /** answerBy가 보낸 날 뒤면 그 날짜 'YYYY-MM-DD' (보낸 다음 날), 같은 날이면 null */
  nextDay: string | null;
  /** 한약사가 확인하기까지 '2시간 안' */
  within: string;
  /** 영업시간 때문에 보낸 때부터 2시간(30분) 안에 답하지 못하나 */
  late: boolean;
}

const DAY = 24 * 60;
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const hhmmOf = (m: number) => [Math.floor(m / 60), m % 60].map((x) => String(x).padStart(2, "0")).join(":");

/**
 * 접수 화면의 시각들. 원문은 보낸 때 + 30분(불편·부작용) 또는 2시간이다.
 * 사용자 결정(2026-12-23): 그 시간을 지점 영업시간('10:30~20:00') 안에서만 센다 — 밤 11시 질문에 새벽 1시까지 답한다고 하지 않는다.
 * 문 닫기 전에 다 못 채운 시간은 다음 날 여는 때부터 잇는다. 쉬는 날은 자료에 없어 날마다 여는 것으로 본다. 영업시간을 읽을 수 없으면 원문대로
 */
export function askReceipt(askedAt: string, cat: QuestionCategory, hours: string): AskReceipt {
  const need = cat === "side" ? 30 : 120;
  const label = cat === "side" ? "30분 안" : "2시간 안";
  const asked = kstTime(askedAt);
  const at = minutesOf(asked);
  const [open, close] = (/^(\d{2}:\d{2})~(\d{2}:\d{2})$/.exec(hours)?.slice(1) ?? []).map(minutesOf);
  const known = open !== undefined && close - open >= need;
  let end = at + need;
  let within = label;
  if (known) {
    const start = at < open ? open : at >= close ? open + DAY : at;
    const shut = start >= DAY ? close + DAY : close;
    end = start + need;
    if (end > shut) end = open + DAY + (end - shut);
    if (start !== at) within = `${start >= DAY ? "내일 " : ""}${hhmmOf(open)}부터`;
    else if (end !== at + need) within = `영업시간 ${label}`;
  }
  return { asked, answerBy: hhmmOf(end % DAY), nextDay: end >= DAY ? addDays(kstDate(askedAt), 1) : null, within, late: end !== at + need };
}
