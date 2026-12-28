// ego-browser e2e: 6단계 전체 여정 (티켓 #147) — 약을 받은 날부터 다 드신 뒤까지 손님처럼 끝까지 간다. 휴대폰 390×844 · PC 1440×900 · PC 키보드만.
//   (준비: 네이버 예약 들어옴 → 알림톡 링크 → 이름 · 번호 → 동의) → 수령 완료(14일치 = 점검 3 · 7 · 21일째) → 홈
//   → 3일째 첫 점검 → 지금 컨디션 → 질문 보내고 답 받기 → 7일째 점검 놓치기 → 점검 알림 끄면 안내([다음] = 지금 컨디션) · 다시 켜기
//   → 21일째: [오늘 상태 답하기]가 놓친 7일째부터 연다 · 안전 확인 '예' → 연락 → 다 드신 뒤 점검 '불편해졌어요' → 연락 → 내 경과 → 글자 크게
//   보내거나 바꾼 것은 모두 새로 고친 뒤에도 남는지 본다.
//   '놓친 점검을 다음 점검에서 함께 채우기'(그때 무렵 문항)는 단추로 닿을 수 없다: 가장 이른 놓친 점검을 먼저 열어(설계서) 바로 앞 점검은 늘 답한 것이다 → 손님이 실제로 하는 길(놓친 것부터 하나씩)을 본다.
//   화면마다: 가로 넘침 · 잘린 글자 · 오류는 실패, 작은 글자 · 누르는 곳 · 대비는 보고만 (course/kit.mjs). 특별한 손님 · 글자 크게의 모든 화면 · 보내기 실패는 course-cases.
// 실행: APP=http://127.0.0.1:5210 e2e/run-e2e.sh course      일부만: COURSE_RUNS=mobile,pc,keyboard
const CFG = globalThis.E2E || {};
const { makeKit, answersInTime } = await import(`${CFG.dir}/course/kit.mjs?t=${Date.now()}`);
const task = await taskSpace(`pharmacy-web e2e course ${Date.now()}`);

const RUNS = [
  { key: "mobile", name: "휴대폰", w: 390, h: 844, mobile: true },
  { key: "pc", name: "PC", w: 1440, h: 900, whole: true },
  { key: "keyboard", name: "PC · 키보드만", w: 1440, h: 900, whole: true, kb: true },
];
const only = (CFG.courseRuns || "").split(",").filter(Boolean);

const K = await makeKit({ task, CFG, prefix: "course" });
const { p, d, phase, tap, tab, pick, choose, see, h1, seen, survives, gone, equal, text, D, off } = K;
const CONTACT = "한약사가 오늘 안에 직접 연락드릴게요.", NO_CONTACT = "한약사가 확인하고 경과 리포트에 담아 드려요.";
const image = (name) => see2(`main [role=img][aria-label="${name}"]`, name);
const see2 = (sel, what) => p.waitForSelector(sel, { state: "visible", timeout: 5000 }).catch(() => { throw new Error(`'${what}'이(가) 안 보여요`); });
const button = async () => { await tap("홈으로"); await h1("님 · "); };

async function journey(R) {
  await phase("(준비) 알림톡 링크 → 이름 · 번호 → 동의", async () => {
    await d.fill('[data-testid="demo-naver-name"]', "김지수");
    await d.fill('[data-testid="demo-naver-phone"]', "010-1234-5678");
    await K.demo("demo-naver-booking");
    await d.waitForSelector('[data-testid="demo-naver-link"]', { state: "visible", timeout: 5000 });
    await p.goto(K.APP + (await d.evaluate(() => document.querySelector('[data-testid="demo-naver-link"]').getAttribute("href"))), { timeout: 30000 });
    await tap("이름 · 전화번호로 시작", { role: "link" });
    await K.write("이름", "김지수");
    await K.write("휴대폰 번호", "01012345678");
    await tap("확인하고 시작");
    await h1("동의 설정을 해 주세요");
    await tap("전체 동의 (선택 포함)", { role: "checkbox" });
    await tap("동의하고 시작");
    await h1("상담까지 1일");
  });
  await phase("수령 완료 → 6단계 홈: 며칠째 · 남은 약 · 다음 점검 · 상담 날 점수", async () => {
    await K.pickup();
    await h1("김지수님 · 오늘 1일째");
    await see(["잡힌 예약이 없어요", "남은 약13일치", `다음 점검${K.dateOf(3)} · 3일째`, "내 현재 상태 · 상담 날 기준"]);
    await K.scoresAre(9, 3);
    await seen("홈 1일째");
    await survives();
  });
  await phase("3일째 첫 점검: 답하기 → 보내기 → 홈의 현재 상태에 보이고 새로 고쳐도 남는다", async () => {
    await K.toDay(3);
    await h1("오늘 3일째");
    await K.openAnswer();
    await see("3일째 · 첫 점검", ".s6-top");
    await h1(`${D[0]}, 오늘은 얼마나 불편했나요?`);
    await see("상담 날에는 10점 중 9점이었어요");
    await off("다음");
    await seen("점검 불편");
    await choose(D[0], 6, 1, 5);
    if (R.key === "mobile") {
      // 점검 도중 새로 고침: 답은 남지 않고 처음 문항부터다 (화면이 깨지거나 반만 보내지지 않는다)
      await p.reload({ timeout: 30000 });
      await K.progressAt(1, 5);
      equal("새로 고친 뒤 고른 점수", await K.picked(D[0]), null);
      equal("보낸 답", await K.stored("course.answers"), null);
      await choose(D[0], 6, 1, 5);
    } else {
      // [이전]으로 돌아가면 고른 답이 남아 있다
      await tap("이전");
      await K.progressAt(1, 5);
      equal("돌아간 문항의 답", await K.picked(D[0]), "6");
      await tap("다음");
    }
    await h1(`${D[1]}, 오늘은 얼마나 불편했나요?`);
    await see("상담 날에는 10점 중 3점이었어요");
    await choose(D[1], 0, 2, 5);
    await h1(K.OVERALL);
    await seen("점검 전체 느낌");
    await K.toSafety("편해졌어요");
    await gone("임신"); // 만 52세 손님에게는 묻지 않는다
    await seen("점검 안전 확인");
    await tap("보내기");
    await h1("답변 고마워요");
    await see([NO_CONTACT, "상담 날 9 → 오늘 6", "상담 날 3 → 오늘 0", "고르신 답 · 편해졌어요"]);
    await seen("점검 완료");
    await button();
    await see(["내 현재 상태 · 3일째 점검 답편해졌어요", `다음 점검${K.dateOf(7)} · 7일째`]);
    await K.scoresAre(6, 0);
    await survives();
  });
  await phase("지금 컨디션: 답할 점검이 없으면 홈 단추가 연다 → 홈의 현재 점수에 바로 보이고 남는다", async () => {
    await K.openAnswer();
    await h1("지금 얼마나 불편하세요?");
    await off("기록하기");
    await pick(D[0], 5);
    await off("기록하기");
    await pick(D[1], 2);
    await seen("지금 컨디션");
    await tap("기록하기");
    await h1("기록했어요");
    await see("한약사도 함께 봐요");
    await gone("내 경과 선 끝에"); // 사용자 결정(2026-12-22)
    await seen("지금 컨디션 기록 뒤");
    await tap("홈으로");
    await h1("님 · ");
    await K.scoresAre(5, 2);
    await see("3일째 점검 답편해졌어요"); // 전반 답은 마지막 점검 것 그대로
    await survives();
  });
  await phase("질문 보내기 → 접수 → 답변 대기 → 답이 오면 새로 고침 없이 답변 완료", async () => {
    await tab("상담");
    await see(["맞춤 한약 탕", `${K.dateOf(1)} 조제 · 14일치`, "하루 2번 · 한 번에 1팩", "아침식전 30분저녁식후 30분", `아직 문의가 없어요 · ${answersInTime(120) ? "2시간 안에" : "10:30~20:00에"} 답해 드려요`]);
    await tap("약재 6가지 보기 ›");
    await see("당귀 ↑");
    await seen("상담 약재 펼침");
    await tap("약재 6가지 접기 ‹");
    await gone("당귀");
    await tap("질문 쓰기");
    await h1("무엇이 궁금하세요?");
    await see(["①아침 얼굴 붓기 5", "②식후 더부룩 2", "바로 119"]);
    await seen("질문 종류");
    await tap("복용 방법");
    await h1("자주 묻는 문장"); // 처음 고르면 저절로 넘어간다
    await gone("사진"); // 사용자 결정(2026-12-22)
    await off("질문 보내기");
    await K.write("질문 내용", "저녁 약을 빼먹었어요. 두 봉 먹어도 되나요?");
    await seen("질문 쓰기");
    await tap("질문 보내기");
    await h1("질문을 받았어요");
    await see("까지 답변이 알림톡으로 와요.");
    await seen("질문 접수");
    await survives();
    await button();
    await tab("상담");
    await see(["저녁 약을 빼먹었어요. 두 봉 먹어도 되나요?", "답변 대기"]);
    await seen("상담 답변 대기");
    await K.demo("demo-answer");
    await see(["답변 완료", "식후 30분에 드시는 게 기본이에요", "박 한약사 · "]);
    await seen("상담 답변 완료");
    await survives();
  });
  await phase("7일째 점검을 놓친다 → 내 경과에 '놓침'", async () => {
    await tab("홈");
    await K.toDay(10);
    await h1("오늘 10일째");
    await see(["남은 약4일치", `다음 점검${K.dateOf(21)} · 다 드신 뒤 7일`]);
    await tab("내 경과");
    await image("7일째 놓침");
    await image("3일째 답함, 편해졌어요");
    // 지금 컨디션(5 · 2)은 그래프에 그리지 않는다 (사용자 결정(2026-12-22))
    await image(`${D[0]}: 상담 전 9, 상담 날 9, 3일째 6`);
    await seen("내 경과 놓침");
  });
  await phase("점검 알림 끄기 → 점검 대신 안내 · [다음] = 지금 컨디션 → 다시 켜면 점검이 열린다", async () => {
    await tab("내 정보");
    await see(["김지수휴대폰 끝 5678 · 52세", "현대백화점 판교점 지하 1층 · 박○○ 한약사 · 첫 상담"]);
    await gone("한 번만 확인해 주세요"); // 앱을 시작할 때 동의했다
    await K.flip("점검 알림 받기", false);
    await survives();
    equal("새로 고친 뒤 점검 알림", await K.isOn("점검 알림 받기"), false);
    await seen("내 정보 알림 끔");
    await tab("홈");
    await K.openAnswer();
    await h1("점검 알림이 꺼져 있어요");
    await seen("점검 알림 끔 안내");
    await tap("지금 컨디션 남기기");
    await h1("지금 얼마나 불편하세요?");
    await tap("뒤로");
    await h1("님 · ");
    await tab("내 정보");
    await K.flip("점검 알림 받기", true);
    await survives();
    equal("새로 고친 뒤 점검 알림", await K.isOn("점검 알림 받기"), true);
    await tab("홈");
    await K.openAnswer();
    await see("7일째 · 중간 점검", ".s6-top");
    await K.progressAt(1, 5);
    await tap("뒤로");
  });
  await phase("복용 시간 알림: 처음에 꺼짐 → 켜기 → 시각 · 식사 시각 → 보호자 → 새로 고쳐도 그대로", async () => {
    await h1("님 · ");
    await tab("내 정보");
    await see(["복용 시간 알림꺼짐"]);
    await tap("복용 시간 알림", { starts: true });
    await h1("복용 시간 알림");
    equal("처음", await K.isOn("알림 받기"), false);
    await see("켜면 ");
    await seen("알림 꺼짐");
    await K.flip("알림 받기", true);
    await tap("아침 10분 늦추기");
    await tap("아침 10분 늦추기");
    await see(["07:50", "직접 바꿈 · 정한 때 07:30"]);
    await tap("알림 시각", { starts: true });
    await tap("아침 식사 10분 앞당기기");
    await tap("저녁 식사 10분 늦추기");
    await seen("알림 식사 시각");
    await tap("다 됐어요");
    await see(["07:50", "정한 때 07:20", "19:40", "남은 5일"]);
    await tap("앱 알림");
    await see("앱 알림은 아직 준비하고 있어요", ".s6-toast");
    await tap("보호자 등록");
    await K.write("이름", "김○○");
    await K.write("관계", "딸");
    await K.write("휴대폰 번호", "0101234");
    await tap("등록하기");
    await see(["휴대폰 번호를 확인해 주세요", "동의를 체크해야 등록할 수 있어요"]);
    await seen("알림 보호자 오류");
    await K.write("휴대폰 번호", "01000007710");
    await tap("보호자께 제 복용 시간을 알리는 데 동의해요", { role: "checkbox" });
    await tap("등록하기");
    await see(["보호자 · 김○○ (딸)", "보호자께 · 아침 07:50 알림"]);
    await gone("7710");
    await tap("카카오톡으로 오는 모양 보기", { starts: true });
    await see(["오너브 현대백화점 판교점", "김○○님, 보호자로 신청하신 가족분의 복용 시간 알림이에요.", "아침 복용 시간 (07:50)"], '[role="dialog"]');
    await seen("알림 카카오톡");
    await tap("먹었어요 기록하기");
    await see("미리 보기라 기록되지 않아요", ".s6-toast");
    equal("기록", await K.stored("course.intake"), null);
    await survives();
    await see(["07:50", "19:40", "보호자께 · 아침 07:50 알림"]);
    equal("새로 고친 뒤", await K.isOn("알림 받기"), true);
    await seen("알림 켜짐");
    await tap("뒤로");
    await h1("내 정보");
    await see("카카오톡 · 아침 07:50 · 저녁 19:40");
    await tab("홈");
  });
  await phase("21일째(다 드신 지 7일째): 놓친 7일째부터 열린다 · 안전 확인 '예' → 직접 연락", async () => {
    await h1("님 · ");
    await K.toDay(21);
    await h1("다 드신 지 7일째");
    await see(["이어 드실지 상담"]);
    await gone(["남은 약", "다음 점검"]); // 원문 v13.69R: 빈 소식은 칸을 두지 않는다
    await seen("홈 다 드신 뒤");
    await K.openAnswer();
    await see("7일째 · 중간 점검", ".s6-top");
    await h1(`${D[0]}, 오늘은 얼마나 불편했나요?`);
    await see("3일째에는 10점 중 6점이었어요");
    await choose(D[0], 4, 1, 5);
    await choose(D[1], 1, 2, 5); // 다섯 가운데 셋째가 바로 전체 느낌 — '그때 무렵' 문항은 끼지 않는다
    await h1(K.OVERALL);
    await K.toSafety("비슷해요", ["dia"]);
    await seen("점검 안전 확인 예");
    await tap("보내기");
    await h1("답변 고마워요");
    await see([CONTACT, "고르신 답 · 비슷해요"]);
    await seen("점검 완료 연락");
    await button();
    await see("7일째 점검 답비슷해요");
    await K.scoresAre(4, 1);
  });
  await phase("다 드신 뒤 점검: '불편해졌어요' → 직접 연락 · 두 번 보낼 수 없다", async () => {
    await K.openAnswer();
    await see("21일째 · 다 드신 뒤", ".s6-top");
    await h1(`${D[0]}, 오늘은 얼마나 불편했나요?`);
    await see("7일째에는 10점 중 4점이었어요");
    await choose(D[0], 7, 1, 5);
    await choose(D[1], 10, 2, 5);
    await K.toSafety("불편해졌어요");
    await tap("보내기");
    await h1("답변 고마워요");
    await see([CONTACT, "상담 날 3 → 오늘 10", "고르신 답 · 불편해졌어요"]);
    await seen("점검 완료 불편해졌어요");
    // 결과 화면에서 새로 고치면 같은 점검이 다시 열리지 않고 홈이다
    await p.reload({ timeout: 30000 });
    await h1("다 드신 지 7일째");
    equal("주소", await K.path(), "/");
    await see("다 드신 뒤 7일 점검 답불편해졌어요");
    await K.scoresAre(7, 10);
    await K.openAnswer();
    await h1("지금 얼마나 불편하세요?");
    await tap("뒤로");
  });
  await phase("내 경과: 점검마다 고른 답과 점수가 모두 보이고 판정 문구가 없다", async () => {
    await tab("내 경과");
    for (const n of ["3일째 답함, 편해졌어요", "7일째 답함, 비슷해요", "뒤 7일 답함, 불편해졌어요"]) await image(n);
    await image(`${D[0]}: 상담 전 9, 상담 날 9, 3일째 6, 7일째 4, 뒤 7일 7`);
    await image(`${D[1]}: 상담 날 3, 3일째 0, 7일째 1, 뒤 7일 10`);
    await see("편해졌어요3일째비슷해요7일째불편해졌어요다 드신 뒤 7일", 'main section[aria-label="내 경과 답변"]');
    await gone(["좋아졌", "나빠졌", "호전", "악화"]);
    await seen("내 경과 모두 답함");
    await survives();
  });
  await phase("복용 기록: 먹었어요 · 답 없음 횟수, 다 드신 뒤에는 쉰다", async () => {
    await K.demo("demo-intake");
    await tab("내 정보");
    await tap("복용 시간 알림", { starts: true });
    await see(["14일 기록 · 먹었어요 26 / 28번 · 답 없음 2번", "약을 다 드셔서 지금은 쉬어요"]);
    await seen("알림 다 드신 뒤");
    await tap("뒤로");
    await h1("내 정보");
  });
  await phase("내 정보: 건강 앱 · 글자 크게 켜기 → 새로 고쳐도 켜진 채 · 끄면 돌아온다", async () => {
    await tab("내 정보");
    await K.flip("건강 앱 연결", false); // 전체 동의로 켜져 있었다
    await K.flip("글자 크게 보기", true);
    await survives();
    equal("새로 고친 뒤", [await K.isOn("글자 크게 보기"), await K.isOn("건강 앱 연결"), await K.ev(() => document.documentElement.dataset.textSize)], [true, false, "large"]);
    await seen("내 정보 글자 크게");
    await tab("홈");
    await seen("홈 글자 크게");
    await tab("내 정보");
    await K.flip("글자 크게 보기", false);
    await seen("내 정보");
  });
}

try {
  for (const R of RUNS) {
    if (only.length && !only.includes(R.key)) continue;
    await K.begin(R);
    await journey(R);
    await K.end();
  }
} catch (e) {
  K.failed = true;
  K.log.push("FAIL 실행기 :: " + String(e.message || e).split("\n")[0]);
} finally {
  await K.finish();
}
