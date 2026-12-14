#!/usr/bin/env bash
# 가짜 구현 · 시연 판을 빼도 빌드가 되는지 확인한다 (티켓 #106 수용 기준).
# 임시 폴더에 복사 → src/mock · src/demo · src/test · *.test.* 지움 → boot.tsx를 '실제 API 자리' 대역으로 바꿈 → 타입 검사 + 빌드.
# 원본은 건드리지 않는다. 실행: npm run check:removable
set -euo pipefail
cd "$(dirname "$0")/.."
TMP=$(mktemp -d "${TMPDIR:-/tmp}/pharmacy-web-removable.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
cp -R index.html package.json tsconfig.json vite.config.ts src "$TMP/"
ln -s "$PWD/node_modules" "$TMP/node_modules"
rm -rf "$TMP/src/mock" "$TMP/src/demo" "$TMP/src/test"
find "$TMP/src" -name '*.test.ts' -o -name '*.test.tsx' | xargs rm -f
cat > "$TMP/src/boot.tsx" <<'EOF'
import type { ReactNode } from "react";
import { systemClock, type Clock } from "./api/clock";
import type { PharmacyApi } from "./api/types";

export interface Boot { api: PharmacyApi; clock: Clock; overlay?: ReactNode; routes?: import("./app/App").ExtraRoute[] }

// 실제 API가 들어올 자리의 대역: 어떤 함수를 불러도 '아직 없음' 오류를 낸다.
const notYet: ProxyHandler<object> = { get: (_t, area) => new Proxy({}, { get: (_t2, fn) => () => Promise.reject(new Error(`실제 API 없음: ${String(area)}.${String(fn)}`)) }) };
export function boot(): Boot {
  return { api: new Proxy({}, notYet) as PharmacyApi, clock: systemClock };
}
EOF
# 시험 도구 타입 없이 검사
sed -i.bak 's/, "vitest\/globals", "@testing-library\/jest-dom\/vitest"//' "$TMP/tsconfig.json"
cd "$TMP"
npx tsc -p tsconfig.json --noEmit
npx vite build --logLevel warn
if grep -rqE 'createBrowserMock|시연 판|부품 모음' "$TMP/dist"; then echo "FAIL 빌드 결과에 가짜 구현 · 시연 판 흔적이 남음"; exit 1; fi
echo "PASS 가짜 구현 · 시연 판 없이 타입 검사 · 빌드 통과"
