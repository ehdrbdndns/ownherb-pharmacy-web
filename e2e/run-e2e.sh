#!/usr/bin/env bash
# ego-browser e2e 실행기 (선례: consult-app/e2e/run-journey.sh).
# 시험 전용 서버를 직접 띄우고, 끝나면 내린다. 5180은 사용자가 보는 서버라 쓰지 않는다 (시험이 시연 자료를 처음으로 돌린다).
# 실행: e2e/run-e2e.sh [이름 …]     예) e2e/run-e2e.sh skeleton   (이름 없으면 아래 ORDER 순서로 전부 — npm run e2e)
#       APP을 안 주면 http://127.0.0.1:5211. 다른 포트는 APP=http://127.0.0.1:52xx · 스크린샷은 SHOTS=/tmp/pharmacy-web-e2e
#       그 포트를 이미 누가 쓰고 있으면 붙지 않고 멈춘다. 5180은 받지 않는다.
#       CHECK_RUNS=mobile,goal-pc — check의 일부만 (mobile · pc · goal-mobile · goal-pc · other)
#       STOP=1 — check를 첫 실패에서 멈춘다
#       JOURNEY_RUNS=mobile,pc-keyboard — journey의 일부 실행만 (mobile · pc · mobile-large · pc-large · pc-keyboard)
#       COURSE_RUNS=mobile,keyboard — 6단계 여정의 일부만. course: mobile · pc · keyboard / course-cases: large-mobile · large-pc · failure · child · woman · three
#       compare(6단계 원문 견주기)는 원문 파일이 있어야 한다: ORIGINAL=/…/ownherb-pharmacy-v13.69R.html · STATES=home,ask-1 로 일부만
#         PART=1/2 와 PART=2/2 를 다른 포트 · 같은 (빈) SHOTS로 같이 돌리면 반씩 견준다
#       motion(효과 견주기)도 같은 원문 파일이 있어야 한다
#         이름 없이 전부 돌릴 때 ORIGINAL이 없으면 compare는 '건너뜀'으로 적는다. compare를 콕 집어 부르면 실패한다
#       e2e는 한 번에 하나씩 (같은 브라우저 · 같은 앱 저장소를 쓴다). 다른 worktree와 함께 쓰면 APP 포트를 바꾼다.
# 성패: 각 스크립트의 마지막 "RESULT PASS|FAIL" 줄. 하나라도 FAIL이면 종료 코드 1.
set -euo pipefail
cd "$(dirname "$0")/.."
APP=${APP:-http://127.0.0.1:5211}
APP=${APP%/}
case "$APP" in *:5180) echo "5180은 사용자가 보는 서버예요 — APP=http://127.0.0.1:52xx 로 다른 포트를 주세요"; exit 1 ;; esac
SHOTS=${SHOTS:-/tmp/pharmacy-web-e2e}
mkdir -p "$SHOTS"

if curl -s -o /dev/null "$APP"; then echo "$APP 을 이미 누가 쓰고 있어요 — 끄거나 APP=http://127.0.0.1:52xx 로 다른 포트를 주세요"; exit 1; fi
echo "== 개발 서버 띄움 ($APP)"
host=${APP#*://}; host=${host%%:*}   # 주소대로 띄운다 — 안 주면 vite는 localhost(::1)에만 떠서 127.0.0.1로는 못 연다
# npx를 거치지 않는다 — 끝날 때 띄운 서버(이 pid) 하나만 끈다
node node_modules/vite/bin/vite.js --host "$host" --port "${APP##*:}" --strictPort --bypass-lock >"$SHOTS/vite.log" 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do curl -sf -o /dev/null "$APP" && break; sleep 0.5; done
curl -sf -o /dev/null "$APP" || { echo "개발 서버가 뜨지 않아요 — $SHOTS/vite.log"; exit 1; }

# 이름 없이 부르면 정해진 순서로 전부 (뼈대 → 부품 → 온보딩 → 2단계 → 6단계 → 전체 여정). 목록에 없는 새 파일은 뒤에 붙는다.
ORDER="skeleton demo parts mockups onboarding check guardian course course-cases journey compare motion"
skipped=""
if [ $# -eq 0 ]; then
  rest=$(ls e2e/*.ego.js | xargs -n1 basename | sed 's/\.ego\.js$//' | grep -vxF -f <(tr ' ' '\n' <<<"$ORDER") || true)
  if [ -z "${ORIGINAL:-}" ]; then ORDER="${ORDER% compare motion}"; skipped="compare·motion  건너뜀 — ORIGINAL(원문 파일 경로)이 없어서 원문과 견주지 않음"; rest=$(grep -vxE "compare|motion" <<<"$rest" || true); fi
  set -- $ORDER $rest
fi
status=0
summary=""
for name in "$@"; do
  echo "== $name"
  start=$(date +%s)
  out=$({ echo "globalThis.E2E={app:\"$APP\",shots:\"$SHOTS\",runs:\"${JOURNEY_RUNS:-}\",checkRuns:\"${CHECK_RUNS:-}\",courseRuns:\"${COURSE_RUNS:-}\",dir:\"$PWD/e2e\",original:\"${ORIGINAL:-}\",stop:\"${STOP:-}\",states:\"${STATES:-}\",draws:\"${DRAWS:-}\",part:\"${PART:-}\"}"; cat "e2e/$name.ego.js"; } | ego-browser nodejs 2>&1 || true)
  echo "$out"
  if echo "$out" | grep -q '^RESULT PASS'; then r=PASS; else r=FAIL; status=1; fi
  summary+="$(printf '%-15s %s  %ss' "$name" "$r" "$(( $(date +%s) - start ))")"$'\n'
done
echo "== 요약"
printf '%s' "$summary"
[ -z "$skipped" ] || echo "$skipped"
echo "== 스크린샷: $SHOTS"
exit $status
