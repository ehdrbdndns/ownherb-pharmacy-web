// 한약사에게 묻기 화면 이동: /consult(상담 탭 · 질문 목록) → /consult/ask(분야 → 질문 쓰기) → /consult/asked/:id(보냄) → /consult
export const CONSULT_PATH = "/consult";
export const CONSULT_ASK_PATH = "/consult/ask";
export const consultAskedPath = (id: string) => `/consult/asked/${encodeURIComponent(id)}`;
