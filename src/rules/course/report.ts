// 경과 리포트 · 내 기록 막대 (티켓 #115). 순수 함수 — 가짜 구현(리포트 만들기)과 화면(내 기록 막대)이 함께 쓴다.
// 보낼 수 있나(보류)는 ./checkin.ts reportGate.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//   바뀐 문항은 불편해진 것 먼저 — '+' 큰 것부터, 그다음 '−' 큰 것부터, 나머지는 원래 순서 :56276-56281
//   '가장 불편했던 것 · 0~10' 줄 :1848 · 판정 문구 없음 :1797
//   내 기록: 복용 전 막대 + 최근 기록 막대, 오차 띠는 '복용 전' 막대에만(기본 ±4) :53577-53593 · :48024-48035
//   축: 원문은 0~30(:53435 '디-17 막대 축 0~30')이지만 불편 합계는 15문항 × 4 = 0~60이라 리포트 표기와 같게 0~60 (2026-12-14 결정 · 상충 기록)
import type { CheckInRecord, Course, CourseAlert, CourseReport, ReportItem } from "../../api/types";
import { CORE, coreSum } from "../check/core";
import { isAfterCheckIn, PRIORITY_FALLBACK, reportGate } from "./checkin";

/** 비교하는 문항 — 점수 문항(K01~K15 · 생리통). 어느 쪽 문항(A01 · A02)은 많고 적음이 없어 뺀다 */
const SCORED = CORE.filter((c) => !c.dirOptions);

/** 바뀐 문항: 불편해진 것(늘어난 폭 큰 것부터) → 줄어든 것(줄어든 폭 큰 것부터). 같은 폭이면 문항 순서 */
export function changedItems(from: Record<string, number>, to: Record<string, number>): { changed: ReportItem[]; sameCount: number } {
  const both = SCORED.filter((c) => from[c.id] != null && to[c.id] != null).map((c) => ({ id: c.id, name: c.name, from: from[c.id], to: to[c.id] }));
  const up = both.filter((x) => x.to > x.from).sort((a, b) => b.to - b.from - (a.to - a.from));
  const down = both.filter((x) => x.to < x.from).sort((a, b) => a.to - a.from - (b.to - b.from));
  return { changed: [...up, ...down], sameCount: both.length - up.length - down.length };
}

/** 다 드신 뒤 점검 기록 (없으면 null) */
export const afterRecord = (records: CheckInRecord[]) => records.find(isAfterCheckIn) ?? null;

/** 경과 리포트 한 장. 다 드신 뒤 점검이 없으면 null. 비교 기준은 복용 전 기준(상담 전 체크) 하나 — 없으면 다 드신 뒤 값만 */
export function buildReport(course: Course, records: CheckInRecord[], sentAt: string): CourseReport | null {
  const after = afterRecord(records);
  if (!after) return null;
  const b = course.baseline;
  const { changed, sameCount } = b ? changedItems(b.core, after.core) : { changed: [], sameCount: 0 };
  return {
    day: after.day,
    sentAt,
    from: b ? { label: "복용 전" } : null,
    // 이름은 홈과 같은 '다 드신 뒤 n일' — n = 마지막 날 뒤 며칠 (점검 날 N일째가 아니다)
    to: { label: `다 드신 뒤 ${after.day - course.days}일` },
    priority: { label: b?.priority?.label ?? PRIORITY_FALLBACK, from: b?.priority?.value ?? null, to: after.answers.priority ?? null },
    sum: { from: b ? coreSum(b.core) : null, to: after.sum },
    changed,
    sameCount,
  };
}

/** 내 기록 막대 축 최대 = 불편 합계 최대 (15문항 × 4 = 60, 리포트 '0~60'과 같음) */
export const BAR_MAX = 60;
/** 복용 전 점수의 측정 오차 (원문 기본값 ±4) */
export const BAR_NOISE = 4;

export interface RecordBar {
  label: string;
  value: number;
}

/**
 * 내 기록 막대: 복용 전(상담 전 체크 불편 합계)과 가장 최근 기록(점검 · 지금 컨디션)의 불편 합계. 없는 쪽은 null.
 * 경과 리포트가 보류(연락 완료 전 경보)면 다 드신 뒤 점검 기록은 빼고 센다 — held = 뺐음 (reportGate 하나로 정한다)
 */
export function recordBars(course: Course, records: CheckInRecord[], alerts: CourseAlert[]): { before: RecordBar | null; latest: RecordBar | null; held: boolean } {
  const held = reportGate(records, alerts).state === "hold";
  const shown = held ? records.filter((r) => !isAfterCheckIn(r)) : records;
  const b = course.baseline ? coreSum(course.baseline.core) : null;
  const last = [...shown].reverse().find((r) => r.sum != null) ?? null;
  return {
    before: b == null ? null : { label: "복용 전", value: b },
    latest: last ? { label: `${last.day}일째`, value: last.sum! } : null,
    held,
  };
}
