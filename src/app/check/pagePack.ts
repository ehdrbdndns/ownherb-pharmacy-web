// 한 화면에 들어가는 만큼씩 묶기 (원문 pageChk :35485 — 분야마다 질문 수가 달라 높이를 재고 화면 높이에 맞게 묶는다).
// 사용자 결정 2026-12-21: 상담 전 체크는 스크롤 없이, 넘치면 [다음]으로 넘긴다.

/** 덩어리 높이들 → 화면마다 들어갈 덩어리 번호. cap 안에 들어가는 만큼 차례로 담고, 한 덩어리가 cap보다 크면 그것만 한 화면.
 *  group · head: 같은 묶음(예: 체크 칸 상자의 줄들)은 그 묶음이 처음 들어가는 화면마다 머리 높이(상자 테두리 · 안내 꼬리표)를 더한다 (원문 secH :35500) */
export function packPages(heights: number[], cap: number, group: (string | undefined)[] = [], head: Record<string, number> = {}): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  let seen = new Set<string>();
  heights.forEach((h, i) => {
    const g = group[i];
    const need = h + (g != null && !seen.has(g) ? head[g] ?? 0 : 0);
    if (pages[pages.length - 1].length && cap > 0 && used + need > cap) {
      pages.push([]);
      used = 0;
      seen = new Set();
    }
    used += h + (g != null && !seen.has(g) ? head[g] ?? 0 : 0);
    if (g != null) seen.add(g);
    pages[pages.length - 1].push(i);
  });
  return pages;
}
