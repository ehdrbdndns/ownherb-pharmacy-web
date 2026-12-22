#!/usr/bin/env bash
# ego-browser e2e 실행기 (선례: consult-app/e2e/run-journey.sh).
# 앱이 안 떠 있으면 Vite 개발 서버를 띄우고, 끝나면 내린다.
# 실행: e2e/run-e2e.sh [이름 …]     예) e2e/run-e2e.sh skeleton   (이름 없으면 아래 ORDER 순서로 전부 — npm run e2e)
#       APP=http://localhost:5180 · SHOTS=/tmp/pharmacy-web-e2e 로 바꿀 수 있음
#       JOURNEY_RUNS=mobile,pc-keyboard — journey의 일부 실행만 (mobile · pc · mobile-large · pc-large · pc-keyboard)
#       COURSE_RUNS=mobile,keyboard — 6단계 여정의 일부만. course: mobile · pc · keyboard / course-cases: large-mobile · large-pc · failure · child · woman · three
#       compare(6단계 원문 견주기)는 원문 파일이 있어야 한다: ORIGINAL=/…/ownherb-pharmacy-v13.37R.html · STATES=home,ask-1 로 일부만
#         이름 없이 전부 돌릴 때 ORIGINAL이 없으면 compare는 '건너뜀'으로 적는다. compare를 콕 집어 부르면 실패한다
#       e2e는 한 번에 하나씩 (같은 브라우저 · 같은 앱 저장소를 쓴다). 다른 worktree가 5180을 쓰면 APP 포트를 바꾼다.
# 성패: 각 스크립트의 마지막 "RESULT PASS|FAIL" 줄. 하나라도 FAIL이면 종료 코드 1.
set -euo pipefail
cd "$(dirname "$0")/.."
APP=${APP:-http://localhost:5180}
SHOTS=${SHOTS:-/tmp/pharmacy-web-e2e}
mkdir -p "$SHOTS"

SERVER_PID=""
if ! curl -sf -o /dev/null "$APP"; then
  echo "== 개발 서버 띄움 ($APP)"
  host=${APP#*://}; host=${host%%:*}   # 주소대로 띄운다 — 안 주면 vite는 localhost(::1)에만 떠서 127.0.0.1로는 못 연다
  npx vite --host "$host" --port "${APP##*:}" --strictPort --bypass-lock >"$SHOTS/vite.log" 2>&1 &
  SERVER_PID=$!
  trap '[ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null || true' EXIT
  for _ in $(seq 1 60); do curl -sf -o /dev/null "$APP" && break; sleep 0.5; done
  curl -sf -o /dev/null "$APP" || { echo "개발 서버가 뜨지 않아요 — $SHOTS/vite.log"; exit 1; }
fi

# 이름 없이 부르면 정해진 순서로 전부 (뼈대 → 부품 → 온보딩 → 2단계 → 6단계 → 전체 여정). 목록에 없는 새 파일은 뒤에 붙는다.
ORDER="skeleton demo parts mockups onboarding check guardian course course-cases journey compare"
skipped=""
if [ $# -eq 0 ]; then
  rest=$(ls e2e/*.ego.js | xargs -n1 basename | sed 's/\.ego\.js$//' | grep -vxF -f <(tr ' ' '\n' <<<"$ORDER") || true)
  if [ -z "${ORIGINAL:-}" ]; then ORDER="${ORDER% compare}"; skipped="compare         건너뜀 — ORIGINAL(원문 파일 경로)이 없어서 원문과 견주지 않음"; rest=$(grep -vxF compare <<<"$rest" || true); fi
  set -- $ORDER $rest
fi
status=0
summary=""
for name in "$@"; do
  echo "== $name"
  start=$(date +%s)
  out=$({ echo "globalThis.E2E={app:\"$APP\",shots:\"$SHOTS\",runs:\"${JOURNEY_RUNS:-}\",courseRuns:\"${COURSE_RUNS:-}\",dir:\"$PWD/e2e\",original:\"${ORIGINAL:-}\",states:\"${STATES:-}\"}"; cat "e2e/$name.ego.js"; } | ego-browser nodejs 2>&1 || true)
  echo "$out"
  if echo "$out" | grep -q '^RESULT PASS'; then r=PASS; else r=FAIL; status=1; fi
  summary+="$(printf '%-15s %s  %ss' "$name" "$r" "$(( $(date +%s) - start ))")"$'\n'
done
echo "== 요약"
printf '%s' "$summary"
[ -z "$skipped" ] || echo "$skipped"
echo "== 스크린샷: $SHOTS"
exit $status
