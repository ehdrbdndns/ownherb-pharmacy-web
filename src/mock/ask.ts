// 가짜 구현 — 한약사에게 묻기 (티켓 #116) + 시연 페이지 '질문 답'. 전달 때 src/mock과 함께 지운다.
// 저장 키: course.questions (보낸 순서대로)
// 시연 답 문장 원천: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:6168 (QANS) — 질문과 상관없이 맞는 일반 문장으로 줄임
import { ApiError } from "../api/errors";
import type { Course, CourseApi, Question, QuestionCategory } from "../api/types";
import { answerBy, answerMinutes, categoryLabel, QUESTION_CATEGORIES } from "../rules/course/ask";
import { kstDate, kstTime } from "../rules/date";
import { type MockContext } from "./context";

/**
 * 시연 답 — 분야마다 한 문장. 질문 글과 상관없이 맞는 일반 문장으로 (원문 QANS는 특정 질문용이라 '커피' 질문이 아닌데 커피 답이 붙었다).
 * unit = 복약 문서의 단위('봉' · '포') — 탕약에 '포'라고 하지 않게
 */
const demoAnswer = (cat: QuestionCategory, unit: string): string =>
  ({
    how: `식후 30분에 드시는 게 기본이에요. 빠뜨린 때는 다음 때 1${unit}만 드시고, 두 번 치를 한꺼번에 드시지는 마세요.`,
    side: "불편하셨겠어요. 오늘은 복용을 잠시 멈춰 주세요. 한약사가 오늘 안에 전화로 상태를 여쭤볼게요.",
    drug: "드시는 약 이름을 알려 주시면 함께 드셔도 되는지 확인해 드릴게요. 그전까지는 1~2시간 간격을 두고 드세요.",
    life: "남겨 주신 내용 확인했어요. 지금처럼 드시면서 지내셔도 괜찮아요. 더 궁금한 점은 다음 상담 때 함께 봐요.",
    order: "이어서 받기는 상담 예약에서 도와드릴게요. 달라진 점이 있으면 상담 전 체크에 먼저 답해 주세요.",
    etc: "요청하신 내용을 확인했어요. 매장에서 처리한 뒤 알려 드릴게요.",
  })[cat];

/** 복약 문서의 단위 — 첫 복용 '탕약 1봉' → '봉' (모르면 '봉') */
const unitOf = (course: Course | undefined) => course?.doses[0]?.what.match(/\d+\s*(\S+)$/)?.[1] ?? "봉";

/** 시연 페이지가 부르는 상담실 흉내 동작 (src/mock/index.ts DemoControls가 잇는다) */
export interface AskDemo {
  /** 답 없는 가장 오래된 질문에 한약사 답을 붙인다. 화면에 보일 결과 글을 돌려준다 */
  answerQuestion(): string;
}


export function createAskMock(ctx: MockContext) {
  const { store } = ctx;
  const list = () => store.get<Question[]>("course.questions") ?? [];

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
    },
  };

  const demo: AskDemo = {
    /** 시연 페이지 '질문 답': 답 없는 질문 가운데 가장 오래된 것에 한약사 답을 붙인다 */
    answerQuestion: (): string => {
      const target = list().find((q) => !q.answer);
      if (!target) return "답할 질문이 없어요";
      const text = demoAnswer(target.cat, unitOf(store.get<Course>("course.current")));
      store.set("course.questions", list().map((q) => (q.id === target.id ? { ...q, answer: { text, by: "박 한약사", answeredAt: ctx.now().toISOString() } } : q)));
      ctx.notify();
      return `“${target.text}” (${categoryLabel(target.cat)}) 에 답했어요`;
    },
  };

  return { api, demo };
}
