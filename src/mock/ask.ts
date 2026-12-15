// 가짜 구현 — 한약사에게 묻기 (티켓 #116) + 시연 페이지 '질문 답'. 전달 때 src/mock과 함께 지운다.
// 저장 키: course.questions (보낸 순서대로), course.questionNotices (질문 id → 답 알림 카드 id)
// 시연 답 문장 원천: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:6168 (QANS)
import { ApiError } from "../api/errors";
import type { Course, CourseApi, NoticeCard, Question, QuestionCategory } from "../api/types";
import { answerBy, answerMinutes, categoryLabel, QUESTION_CATEGORIES } from "../rules/course/ask";
import { kstDate, kstTime } from "../rules/date";
import { type MockContext } from "./context";

const DEMO_ANSWERS: Record<QuestionCategory, string[]> = {
  how: [
    "식후 30분에 드시는 게 기본이에요. 빠뜨린 날은 다음 번에 한 포만 드시고 두 포를 한꺼번에 드시지는 마세요.",
    "따뜻하게 데우면 더 편하게 드실 수 있어요. 전자레인지는 파우치를 뜯어 컵에 옮겨서 30초면 돼요.",
  ],
  side: [
    "불편하셨겠어요. 오늘은 복용을 잠시 멈춰 주세요. 한약사가 오늘 안에 전화로 상태를 여쭤볼게요.",
    "두드러기 · 숨참이 있으면 복용을 멈추고 가까운 병원으로 가세요. 처방 약재는 진료 때 보여드릴 수 있게 문자로 보내드릴게요.",
  ],
  drug: [
    "병원 약과는 1~2시간 간격을 두는 게 안전해요. 새로 받은 약 이름을 알려 주시면 함께 드셔도 되는지 확인해 드릴게요.",
    "유산균은 시간 간격 없이 드셔도 괜찮아요.",
  ],
  life: [
    "커피는 하루 한 잔, 오후 2시 전까지를 권해요. 복용 직후 1시간은 피해 주세요.",
    "술자리 당일과 다음 날 아침은 한 번 건너뛰고 그다음부터 이어서 드세요.",
  ],
  order: [
    "맞춤 한약 다시 받기는 상담 예약에서 도와드릴게요. 지난번과 달라진 점이 있으면 상담 전 체크에 먼저 답해 주세요.",
    "택배 수령도 가능해요. 주소 확인 문자를 보내드릴게요.",
  ],
  etc: ["요청하신 내용을 확인했어요. 매장에서 처리 후 알려드릴게요."],
};

/** 시연 페이지가 부르는 상담실 흉내 동작 (src/mock/index.ts DemoControls가 잇는다) */
export interface AskDemo {
  /** 답 없는 가장 오래된 질문에 한약사 답을 붙인다. 화면에 보일 결과 글을 돌려준다 */
  answerQuestion(): string;
}

const ANSWERED_TITLE = "한약사가 질문에 답했어요";

export function createAskMock(ctx: MockContext) {
  const { store } = ctx;
  const list = () => store.get<Question[]>("course.questions") ?? [];
  const noticeOf = () => store.get<Record<string, string>>("course.questionNotices") ?? {};

  const dismissNotice = (id: string) => {
    const all = store.get<(NoticeCard & { dismissed?: boolean })[]>("notices") ?? [];
    store.set("notices", all.map((n) => (n.id === id ? { ...n, dismissed: true } : n)));
  };

  const api: Pick<CourseApi, "ask" | "questions" | "markAnswerRead"> = {
    ask: async ({ cat, text }) => {
      if (!store.get<Course>("course.current")) throw new ApiError("conflict", "복약 중에 질문할 수 있어요");
      if (!QUESTION_CATEGORIES.some((c) => c.id === cat)) throw new ApiError("invalid-input", "무엇이 궁금한지 골라 주세요");
      const body = (text ?? "").trim().slice(0, 500);
      if (!body) throw new ApiError("invalid-input", "질문 내용을 적어 주세요");
      const now = ctx.now();
      const [h, m] = kstTime(now).split(":").map(Number);
      const q: Question = {
        id: ctx.newId("q"),
        cat,
        text: body,
        askedAt: now.toISOString(),
        answerBy: answerBy(kstDate(now), h * 60 + m, answerMinutes(cat)),
      };
      store.set("course.questions", [...list(), q]);
      return q;
    },
    questions: async () => list().slice().reverse(),
    markAnswerRead: async (id) => {
      const q = list().find((x) => x.id === id);
      if (!q?.answer) throw new ApiError("not-found", "읽을 답이 없어요");
      if (q.readAt) return;
      store.set("course.questions", list().map((x) => (x.id === id ? { ...x, readAt: ctx.now().toISOString() } : x)));
      const nid = noticeOf()[id];
      if (nid) dismissNotice(nid);
    },
  };

  const demo: AskDemo = {
    /** 시연 페이지 '질문 답': 답 없는 질문 가운데 가장 오래된 것에 한약사 답을 붙이고 알림 카드를 남긴다 */
    answerQuestion: (): string => {
      const target = list().find((q) => !q.answer);
      if (!target) return "답할 질문이 없어요";
      const done = list().filter((q) => q.answer && q.cat === target.cat).length;
      const pool = DEMO_ANSWERS[target.cat];
      const text = pool[done % pool.length];
      store.set("course.questions", list().map((q) => (q.id === target.id ? { ...q, answer: { text, by: "박 한약사", answeredAt: ctx.now().toISOString() } } : q)));
      ctx.addNotice({ tone: "info", title: ANSWERED_TITLE, body: `“${target.text}” 질문에 답이 왔어요. '상담'에서 읽어 보세요.` });
      const latest = (store.get<NoticeCard[]>("notices") ?? []).at(-1);
      if (latest) store.set("course.questionNotices", { ...noticeOf(), [target.id]: latest.id });
      ctx.notify();
      return `“${target.text}” (${categoryLabel(target.cat)}) 에 답했어요`;
    },
  };

  return { api, demo };
}
