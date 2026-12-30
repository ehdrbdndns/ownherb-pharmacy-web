// 질문마다 한 줄 — 왼쪽 질문, 오른쪽 아니요 · 예 · 모름 (원문 v13.69R .g6-row). 복용 · 안전 확인과 임신 · 수유가 같이 쓴다.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Button, Chip } from "../../ui";
import { ANS3 } from "../../rules/check/life";

/** 0 아니요 · 1 예 · 2 모름 */
export type Ans = 0 | 1 | 2;
const ANS: readonly Ans[] = [0, 1, 2];
/** 아니요 · 예 · 모름의 모양 이름 */
const SEG = ["no", "yes", "unk"] as const;
/** 답한 줄의 안내 (원문 .g6-nt) */
const NOTE = [null, "상담 때 한약사가 꼭 여쭤봐요", "상담 때 한약사가 확인해요"];

export interface AskRow {
  k: string;
  q: string;
  val: number | null | undefined;
  /** '예'에 딸린 창에서 고른 수. 창이 없으면 null */
  more?: number | null;
  /** 줄 아래 한 줄 */
  extra?: ReactNode;
}

/** 제목 오른쪽의 동그라미 — 문항마다 하나, 답에 따라 색이 다르다 (원문 .g6-dots) */
export function AskDots({ name, rows }: { name: string; rows: Pick<AskRow, "k" | "val">[] }) {
  return (
    <span className="check-dots" role="img" aria-label={`${name} ${rows.length}개 중 ${rows.filter((x) => x.val != null).length}개 답함`}>
      {rows.map((x) => (
        <i key={x.k} className={x.val == null ? undefined : `is-${SEG[x.val]}`} />
      ))}
    </span>
  );
}

export function AskRows({ rows, onAnswer, onAllNo }: { rows: AskRow[]; onAnswer: (k: string, v: Ans) => void; onAllNo: () => void }) {
  const left = rows.filter((x) => x.val == null);
  // [모두 아니요]로 방금 채운 줄 — 위에서부터 하나씩 나타난다 (원문 g6pop, 줄마다 70ms)
  const [filled, setFilled] = useState<string[]>([]);
  return (
    <>
      {left.length > 0 ? (
        // 원문 allBtn :36203 — 하나도 안 답했으면 '아래 n개', 답한 게 있으면 '남은 n개'
        <Button
          variant="secondary"
          block
          className="check-all-no"
          onClick={() => {
            setFilled(left.map((x) => x.k));
            onAllNo();
          }}
        >
          {left.length === rows.length ? `아래 ${rows.length}개 모두 아니요` : `남은 ${left.length}개 모두 아니요`}
        </Button>
      ) : (
        <p className="check-note check-note--done" aria-live="polite">
          모두 답했어요 · 바꾸려면 줄을 눌러 주세요
        </p>
      )}
      <div className="check-safe-rows">
        {rows.map(({ k, q, val, more, extra }) => {
          const note = val == null ? null : NOTE[val];
          const at = filled.indexOf(k);
          return (
            <fieldset key={k} className="check-q">
              <legend className="ui-visually-hidden">{q}</legend>
              <div className={`check-safe-row${val === 1 ? " is-yes" : ""}${at >= 0 ? " is-filled" : ""}`} style={at >= 0 ? ({ "--safe-at": at } as CSSProperties) : undefined}>
                <div className="check-safe-q">
                  <span aria-hidden="true">{q}</span>
                  {note && <span className={`check-safe-note is-${SEG[val!]}`}>{note}</span>}
                </div>
                <div className="check-seg">
                  {ANS.map((v) => (
                    <Chip
                      key={v}
                      selected={val === v}
                      className={`check-seg-${SEG[v]}`}
                      onChange={() => {
                        setFilled([]);
                        onAnswer(k, v);
                      }}
                      aria-label={v === 1 && more != null ? `예 · ${more ? `자세히 ${more}개 고름` : "자세히 고르기"}` : undefined}
                    >
                      {ANS3[v]}
                      {v === 1 && more != null && <i className="check-seg-n">{more || "+"}</i>}
                    </Chip>
                  ))}
                </div>
                {extra}
              </div>
            </fieldset>
          );
        })}
      </div>
    </>
  );
}
