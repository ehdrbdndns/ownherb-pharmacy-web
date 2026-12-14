// API 묶음 — 경과 리포트 데이터 모양 (티켓 #115). types.ts의 CourseApi.report()가 쓴다. 만드는 규칙은 src/rules/course/report.ts.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html — 발송 :56192-56248 · 불편해진 것 먼저 :56255-56290 · 판정 문구 없음 :1797 · '가장 불편했던 것 0~10' :1848

/** 핵심 문항 하나의 바뀐 값 (점수 0~4) */
export interface ReportItem {
  id: string;
  /** 짧은 이름 ('잠들기') */
  name: string;
  from: number;
  to: number;
}

/**
 * 경과 리포트 — 다 드신 뒤 점검에 답하면 받는 복용 전후 비교 한 장 (GLOSSARY).
 * 판정 문구(좋아짐 · 나빠짐 · 효과 …)는 담지 않는다. 답하신 값과 그 차이만.
 */
export interface CourseReport {
  /** 다 드신 뒤 점검 날 (N일째) */
  day: number;
  /** 보낸 때 ISO (경보가 있었으면 연락 완료 때) */
  sentAt: string;
  /** 비교 기준. 복용 전 기준(상담 전 체크)이 없으면 null — 다 드신 뒤 값만 보인다 */
  from: { label: "복용 전" } | null;
  to: { label: string };
  /** 가장 불편했던 것 (1순위 고민) 0~10. 이름을 모르면 '가장 불편한 것' */
  priority: { label: string; from: number | null; to: number | null };
  /** 불편 합계 K01~K15 (0~60) */
  sum: { from: number | null; to: number | null };
  /** 바뀐 문항 — 불편해진 것(많이 늘어난 것부터) 먼저, 그다음 줄어든 것(많이 줄어든 것부터) */
  changed: ReportItem[];
  /** 비교한 문항 가운데 같은 것 수 */
  sameCount: number;
}
