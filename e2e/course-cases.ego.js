// ego-browser e2e: 6단계 — 여정(course)이 지나지 않는 손님과 상황 (티켓 #147). 연결 · 상담 전 체크를 마친 손님으로 시작한다(그 길은 onboarding · #148이 본다).
//   large-mobile · large-pc: 글자 크게로 6단계 화면을 하나도 빠짐없이 (리포트 불편 2개 · 4개, 새 예약, 긴 질문과 답, 창 · 서랍 · 알림 글까지)
//   failure: 보내기 실패 — 휴대폰 저장소가 한 번 거절하게 해서(앱 코드는 그대로) 점검 · 지금 컨디션 · 질문 · 알림 켜기의 까닭 글과 남은 답 · 다시 보내기
//   child: 아이 손님 — 이름 · 나이 · 동의 내역의 보호자 줄 · 임신 질문 없음    woman: 여성 만 36세 — 임신 가능성 질문 · '예' → 직접 연락
//   three: 하루 3번 탕약(하루 4번 탕약 · 정 · 정한 복용법이 없는 약(복약 안내서)
//   화면마다 재는 것은 course와 같다 (course/kit.mjs)
// 실행: APP=http://127.0.0.1:5210 e2e/run-e2e.sh course-cases      일부만: COURSE_RUNS=large-mobile,child
const CFG = globalThis.E2E || {};
const { makeKit, answersInTime } = await import(`${CFG.dir}/course/kit.mjs?t=${Date.now()}`);
const task = await taskSpace(`pharmacy-web e2e course-cases ${Date.now()}`);

const PHONE = { w: 390, h: 844, mobile: true }, PC = { w: 1440, h: 900, whole: true };
const RUNS = [
  { key: "large-mobile", name: "휴대폰 · 글자 크게", ...PHONE, go: large },
  { key: "large-pc", name: "PC · 글자 크게 · 불편 4개", ...PC, go: large, four: true },
  { key: "failure", name: "보내기 실패", ...PHONE, go: failure },
  { key: "child", name: "아이 손님", ...PHONE, go: child },
  { key: "woman", name: "여성 만 36세", ...PHONE, go: woman },
  { key: "three", name: "하루 3번 · 정", ...PHONE, go: three },
];
const only = (CFG.courseRuns || "").split(",").filter(Boolean);

const K = await makeKit({ task, CFG, prefix: "cases" });
const { p, phase, tap, tab, pick, choose, see, h1, seen, survives, gone, equal, D, off } = K;
const CONTACT = "한약사가 오늘 안에 직접 연락드릴게요.", NO_CONTACT = "한약사가 확인하고 경과 리포트에 담아 드려요.";
const FAILED = "잠시 문제가 생겼어요. 다시 눌러 주세요";

const now = () => new Date().toISOString();
/** 연결 · 앱 동의를 마친 손님 (src/test/onboard.ts linkedMock과 같은 값, 점검 알림은 켬) */
const linked = () => ({
  "link.status": { linked: true, name: "김지수", phone: "01012345678" },
  "link.consent": { ver: "e2e", req: { age: true, basic: true, sens: true }, opt: { noti: true, track: false, hq: false, mkt: false, wear: false }, at: now(), updatedAt: now() },
});
const start = async (more = {}, pickup) => {
  await K.seed({ ...linked(), ...more });
  await K.pickup(pickup);
  await h1("오늘 1일째");
};
const box = '[role="dialog"]';

async function large(R) {
  const names = R.four ? ["① 아침마다 얼굴과 손발이 붓는 느낌", "② 식후 더부룩", "③ 자다가 자주 깨요", "④ 어깨 결림"] : D;
  const n = names.length, total = n + 3;
  await phase("약을 받은 손님 · 새 예약 → 내 정보에서 글자 크게 켜기", async () => {
    await start();
    if (R.four) {
      const info = await K.stored("course.info");
      const d4 = names.map((x, i) => ({ name: x.slice(2), pre: i % 2 ? null : 8, consult: [9, 3, 10, 5][i], bodyId: info.discomforts[i % 2].bodyId }));
      await K.seed({ "course.info": { ...info, discomforts: d4 } });
    }
    await K.demo("demo-naver-booking");
    await p.reload({ timeout: 30000 });
    await see("상담 전 체크하기");
    await tab("내 정보");
    await K.flip("글자 크게 보기", true);
    await seen("내 정보");
  });
  await phase("복용 시간 알림 · 식사 시각 · 보호자 칸 · 카카오톡", async () => {
    await tap("복용 시간 알림", { starts: true });
    await h1("복용 시간 알림");
    await K.flip("알림 받기", true);
    await seen("알림");
    await tap("알림 시각", { starts: true });
    await seen("알림 식사 시각");
    await tap("다 됐어요");
    await tap("보호자 등록");
    await tap("등록하기");
    await see("이름을 넣어 주세요");
    await seen("알림 보호자 오류");
    await tap("취소");
    await tap("카카오톡으로 오는 모양 보기", { starts: true });
    await see("알림톡 도착", box);
    await seen("알림 카카오톡");
    await tap("닫기", { scope: box });
    await tap("뒤로");
    await h1("내 정보");
  });
  await phase("동의 내역 · 자세히 · 바뀐 기록 · 철회 창 · 저장 알림", async () => {
    await tap("동의 내역");
    await see("정보 동의 관리", ".s6-top");
    await seen("동의 내역");
    await tap("본사 제공·공동 이용 자세히 보기");
    await see("동의 안 하면", box);
    await seen("동의 자세히");
    await tap("닫기", { scope: box + " footer" });
    await tap("선택 · 복약 점검 알림톡", { starts: true });
    await see("철회하기", box);
    await seen("동의 철회 창");
    await tap("유지할게요");
    await tap("새로 생긴 항목 선택 · 광고성 정보", { starts: true });
    await tap("바꾼 1개 저장");
    await see("저장했어요 · 통계·알림에 바로 반영돼요", ".s6-toast");
    await seen("동의 저장 알림");
    await see("바뀐 기록 2건");
    await tap("바뀐 기록 2건 보기");
    await see("광고성 정보 받기", box);
    await seen("바뀐 기록");
    await tap("닫기", { scope: box + " footer" });
    await tap("뒤로");
    await h1("내 정보");
  });
  await phase("홈 · 상담 · 질문 쓰기 · 접수 · 긴 질문과 답", async () => {
    await tab("홈");
    await see(["내 예약", "상담 전 체크하기", names.at(-1).slice(2)]);
    await seen("홈 새 예약");
    await tab("상담");
    await tap("약재 6가지 보기 ›");
    await seen("상담 약재 펼침");
    await tap("질문 쓰기");
    await h1("무엇이 궁금하세요?");
    await seen("질문 종류");
    await tap("불편·부작용");
    await h1("자주 묻는 문장");
    await K.write("질문 내용", "어젯밤에 약을 먹고 나서 속이 쓰리고 잠을 거의 못 잤어요. 오늘 아침 약은 건너뛰어도 될까요?");
    await seen("질문 쓰기");
    await tap("질문 보내기");
    await h1("질문을 받았어요");
    await see([answersInTime(30) ? "30분 안" : "10:30부터", "질문 접수"]);
    await seen("질문 접수");
    await tap("홈으로");
    await tab("상담");
    await K.demo("demo-answer");
    await see("답변 완료");
    // 글자 크게에서는 질문도 답도 끝까지 보인다 (사용자 결정(2026-12-22))
    await see(["건너뛰어도 될까요?", "전화로 상태를 여쭤볼게요."]);
    await seen("상담 답변 완료");
  });
  await questionList();
  await phase("점검 모든 문항 · 완료 · 지금 컨디션 · 내 경과", async () => {
    await tab("홈");
    await K.toDay(3);
    await K.openAnswer();
    await h1(names[0]);
    await seen("점검 불편");
    for (let i = 0; i < n; i++) await choose(names[i], 6 + (i % 2) * 4, i + 1, total);
    await h1(K.OVERALL);
    await seen("점검 전체 느낌");
    await K.chooseOverall("불편해졌어요", n + 1, total);
    await K.chooseOnTime("자주 달랐어요", n + 2, total);
    await tap("모두 아니요");
    await seen("점검 안전 확인");
    await tap("보내기");
    await h1("답변 고마워요");
    await see(CONTACT);
    await seen("점검 완료");
    await tap("홈으로");
    await h1("오늘 3일째");
    await seen("홈 점검 뒤");
    await K.openAnswer();
    await h1("지금 얼마나 불편하세요?");
    for (const x of names) await pick(x, 10);
    await seen("지금 컨디션");
    await tap("기록하기");
    await h1("기록했어요");
    await seen("지금 컨디션 기록 뒤");
    await tap("내 경과 보기");
    await h1("내 경과");
    await seen("내 경과");
    await survives();
  });
  await phase("점검 알림 끔 안내", async () => {
    await tab("내 정보");
    await K.flip("점검 알림 받기", false);
    await tab("홈");
    await K.toDay(7);
    await K.openAnswer();
    await h1("점검 알림이 꺼져 있어요");
    await seen("점검 알림 끔 안내");
  });
}

/** 질문 다섯 개: 상담에는 최근 하나와 [지난 질문 4개 보기] · 새 답변 → 나의 문의에서 모두 → 돌아오면 표시가 없다 (사용자 결정(2026-12-23)) */
const questionList = () => phase("지난 질문: 새 답변 표시 → 나의 문의에서 질문과 답을 모두 본다", async () => {
  const texts = ["커피 마셔도 되나요?", "식전 · 식후 언제 먹나요?", "감기약과 같이 먹어도 되나요?", "먹고 나서 속이 쓰려요. 저녁 약은 건너뛰어도 될까요, 아니면 양을 줄일까요?", "운동은 언제 하는 게 좋을까요?"];
  const list = texts.map((text, i) => ({ id: `q-list-${i}`, cat: "life", text, askedAt: now(), ...(i < 4 && { answer: { text: `${i + 1}번째 질문의 답이에요. 드시는 동안 불편하면 바로 알려 주세요.`, by: "박 한약사", answeredAt: now() } }) }));
  await K.seed({ "course.questions": list });
  await tab("상담");
  await see([texts[4], "답변 대기", "지난 질문 4개 보기", "새 답변"]);
  await gone([texts[3], "4번째 질문의 답"]);
  await seen("상담 지난 질문 있음");
  await tap("지난 질문 4개 보기새 답변›");
  await h1("나의 문의");
  await see([...texts, "1번째 질문의 답", "4번째 질문의 답", "박 한약사 답변"]);
  await seen("나의 문의");
  await tap("뒤로");
  await h1("상담");
  await gone("새 답변");
});

/** 다음 저장 한 번이 실패한다 (저장 공간이 찬 휴대폰) — 앱 코드는 그대로, 이 탭의 저장소만 한 번 거절한다 */
const failNext = (key) => K.ev((key) => {
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k !== "pharmacy-web:" + key) return real.call(this, k, v);
    Storage.prototype.setItem = real;
    throw new DOMException("e2e", "QuotaExceededError");
  };
}, key);
const failed = async (name) => { await see(FAILED, ".s6-toast"); await seen(name); };

async function failure() {
  await phase("점검: 까닭 글이 뜨고 답이 남아 다시 보내면 된다. 실패한 것은 저장되지 않는다", async () => {
    await start();
    await K.toDay(3);
    await K.openAnswer();
    await choose(D[0], 8, 1, 5);
    await choose(D[1], 2, 2, 5);
    await K.toSafety("비슷해요");
    await failNext("course.answers");
    await tap("보내기");
    await failed("점검 보내기 실패");
    equal("보낸 답", await K.stored("course.answers"), null);
    equal("안전 확인 답", await K.picked(K.SAFETY.dia), "아니요");
    await tap("보내기");
    await h1("답변 고마워요");
    equal("보낸 답 수", (await K.stored("course.answers")).length, 1);
    await tap("홈으로");
    await K.scoresAre(8, 2);
  });
  await phase("지금 컨디션 · 질문 · 점검 알림 켜기", async () => {
    await K.openAnswer();
    await pick(D[0], 1);
    await pick(D[1], 0);
    await failNext("course.answers");
    await tap("기록하기");
    await failed("지금 컨디션 실패");
    equal("고른 점수", [await K.picked(D[0]), await K.picked(D[1])], ["1", "0"]);
    await tap("기록하기");
    await h1("기록했어요");
    await tap("홈으로");
    await tab("상담");
    await tap("질문 쓰기");
    await tap("생활·식사");
    await tap("커피 마셔도 되나요?");
    await failNext("course.questions");
    await tap("질문 보내기");
    await failed("질문 보내기 실패");
    equal("쓴 글", await K.ev(() => document.querySelector("main textarea").value), "커피 마셔도 되나요?");
    await tap("질문 보내기");
    await h1("질문을 받았어요");
    await tap("홈으로");
    await tab("내 정보");
    await failNext("course.consents");
    await tap("점검 알림 받기", { role: "switch" });
    await failed("점검 알림 끄기 실패");
    equal("되돌아간 점검 알림", await K.isOn("점검 알림 받기"), true);
    await survives();
    equal("새로 고친 뒤 점검 알림", await K.isOn("점검 알림 받기"), true);
  });
  await phase("복용 시간 알림: 저장하지 못하면 앞의 값으로 돌아가고 알린다", async () => {
    await tap("복용 시간 알림", { starts: true });
    await h1("복용 시간 알림");
    await K.demo("demo-fail-settings");
    await tap("알림 받기", { role: "switch" });
    await failed("알림 켜기 실패");
    equal("되돌아간 알림", await K.isOn("알림 받기"), false);
    await K.flip("알림 받기", true);
    await survives();
    equal("새로 고친 뒤", await K.isOn("알림 받기"), true);
  });
  await phase("보호자: 등록 → 바꾸기(번호는 비워 두면 그대로) → 지우기 → 받는 사람이 본인으로 돌아온다", async () => {
    await tap("보호자 등록");
    await K.write("이름", "이하늘");
    await K.write("관계", "아들");
    await K.write("휴대폰 번호", "01000001234");
    await tap("보호자께 제 복용 시간을 알리는 데 동의해요", { role: "checkbox" });
    await tap("등록하기");
    await see("보호자께 · 아침 07:30 알림");
    await tap("보호자 · 이하늘 (아들)");
    await K.write("관계", "배우자");
    await tap("보호자께 제 복용 시간을 알리는 데 동의해요", { role: "checkbox" }); // 바꿀 때도 다시 동의받는다
    await seen("알림 보호자 바꾸기");
    await tap("바꾸기");
    await see("보호자 · 이하늘 (배우자)");
    equal("저장된 번호", (await K.stored("course.alarm")).guardian.phone, "01000001234");
    await tap("보호자 · 이하늘 (배우자)");
    await tap("보호자 지우기");
    await see("보호자 등록");
    const a = await K.stored("course.alarm");
    equal("지운 뒤", [a.to, a.guardian ?? null, a.on], ["self", null, true]);
    await survives();
    await gone("보호자께");
    await tap("뒤로");
    await h1("내 정보");
  });
  await phase("긴 답변: 상담 탭에서 보통 글자로도 끝까지 보인다 (사용자 결정(2026-12-23))", async () => {
    const [q] = await K.stored("course.questions");
    const long = "커피는 하루 한 잔까지 괜찮아요. 다만 한약을 드시기 앞뒤 1시간은 피해 주세요. 속이 쓰리거나 잠이 잘 안 오면 며칠 쉬어 보시고, 그래도 그대로면 약 드시는 때를 바꿔 볼게요. 두근거림이 있으면 바로 멈추고 매장으로 전화 주세요.";
    await K.seed({ "course.questions": [{ ...q, answer: { text: long, by: "박 한약사", answeredAt: now() } }] });
    await tab("상담");
    await see("답변 완료");
    await seen("상담 긴 답변");
  });
  await questionList();
}

async function child() {
  await phase("아이 약을 받은 보호자: 아이 이름 · 나이 · 점검에 임신 질문 없음", async () => {
    const [id, date] = ["b-e2e", new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)];
    const booking = { id, code: "1234", date, time: "11:00", status: "확정", target: "아이", name: "김하준", phone: "01012345678", guardianName: "김지수", requestedAt: now(), owner: { name: "김지수", phone: "01012345678" }, linkCode: "e2ee2ee2" };
    await start({ "booking.list": [booking], "check.guardian": { [id]: { state: "agreed", how: "here", agreedAt: now() } } }, { child: "김하준" });
    await h1("김하준님 · 오늘 1일째");
    await seen("홈");
    await K.toDay(3);
    await K.openAnswer();
    await choose(D[0], 5, 1, 5);
    await choose(D[1], 1, 2, 5);
    await K.toSafety("편해졌어요");
    await gone("임신");
    await tap("보내기");
    await see(NO_CONTACT);
    await tap("홈으로");
    await tab("내 정보");
    await see("김하준휴대폰 끝 5678 · 9세");
    await seen("내 정보");
  });
  await phase("동의 내역: 건강정보 다음에 받아 둔 '보호자(법정대리인) 동의' 줄 · 새로 고쳐도 그대로", async () => {
    await tap("동의 내역");
    await see("필수 · 보호자(법정대리인) 동의");
    const rows = await K.ev(() => [...document.querySelectorAll("main .s6-body li button[aria-pressed]")].map((b) => [b.textContent.replace(/\s+/g, " ").trim().slice(0, 20), b.getAttribute("aria-pressed"), b.disabled]));
    equal("동의 줄 수", rows.length, 9);
    if (!rows[2][0].startsWith("필수 · 보호자(법정대리인)")) throw new Error("셋째 줄: " + rows[2][0]);
    equal("보호자 줄 켜짐 · 바꿀 수 없음", rows[2].slice(1), ["true", true]);
    await seen("동의 내역 보호자 줄");
    await tap("보호자(법정대리인) 동의 자세히 보기");
    await see(["자녀의 개인정보·건강정보", "만 14세 미만 아동의 정보 처리"], box);
    await seen("보호자 동의 자세히");
    await tap("닫기", { scope: box + " footer" });
    await survives();
  });
}

async function woman() {
  await phase("임신 가능성을 묻는다: 답하지 않으면 못 보내고, '예' 하나면 직접 연락", async () => {
    const birth = `${new Date().getFullYear() - 37}1231`; // 올해 생일이 지나지 않아 만 36세 (12월 31일에는 37세)
    await start({ "check.sent": { "b-e2e": { bookingId: "b-e2e", kind: "sent", sentAt: now(), answers: { target: "self", birth, sex: "여" } } } });
    await K.toDay(3);
    await K.openAnswer();
    await choose(D[0], 7, 1, 5);
    await choose(D[1], 3, 2, 5);
    await K.chooseOverall("비슷해요", 3, 5);
    await K.chooseOnTime("대체로 그랬어요", 4, 5);
    await see([K.SAFETY.pg, "'예'라면 바로 복용을 멈춰 주세요. 한약사에게 연락이 가요"]);
    for (const k of ["new", "dia", "med"]) await pick(K.SAFETY[k], "아니요");
    await off("보내기");
    await pick(K.SAFETY.pg, "예");
    await seen("점검 안전 확인 임신 질문");
    await tap("보내기");
    await h1("답변 고마워요");
    await see(CONTACT);
    await tap("홈으로");
    await tab("내 정보");
    await see(["김지수휴대폰 끝 5678 · 3", "세"]);
  });
}

async function three() {
  await phase("탕약 하루 3번: 상담 탭에 횟수 · 한 번 양 · 때마다 정한 시점", async () => {
    await start({}, { preset: "tang-3" });
    await tab("상담");
    await see(["맞춤 한약 탕", "하루 3번 · 한 번에 1팩", "데워서 · 냉장 보관", "아침식후 30분점심식후 30분저녁식후 30분"]);
    await seen("상담 하루 3번");
    await survives();
  });
  await phase("탕약 하루 4번: 네 칸이 한 줄에", async () => {
    await K.pickup({ preset: "tang-4" });
    await see(["하루 4번 · 한 번에 1팩", "아침식전 1시간점심식사 직전저녁식간 (식후 2시간)자기 전잠들기 30분 전"]);
    await seen("상담 하루 4번");
    await tab("내 정보");
    await tap("복용 시간 알림", { starts: true });
    await see(["07:00", "12:25", "21:00", "22:30"]);
    await seen("알림 하루 4번");
    await tap("뒤로");
    await h1("내 정보");
    await tab("상담");
  });
  await phase("정: 정한 복용법 그대로 · 정한 복용법이 없으면 복약 안내서와 전화", async () => {
    await K.pickup({ preset: "jung-2" });
    await see(["맞춤 한약 정", "하루 2번 · 한 번에 1포", "미지근한 물과 함께"]);
    await gone("냉장 보관");
    await seen("상담 정");
    await K.pickup({ preset: "jung-2", noDosing: true });
    await see(["받으실 때 드린 복약 안내서를 확인해 주세요", "판교점에 전화하기"]);
    await gone("하루 2번");
    await seen("상담 복용법 없음");
    await tab("내 정보");
    await tap("복용 시간 알림", { starts: true });
    await see(["한약사가 복용법을 정하면 켤 수 있어요", "아직 정해진 복용 시간이 없어요"]);
    await seen("알림 복용법 없음");
  });
}

try {
  for (const R of RUNS) {
    if (only.length && !only.includes(R.key)) continue;
    await K.begin(R);
    await R.go(R);
    await K.end();
  }
} catch (e) {
  K.failed = true;
  K.log.push("FAIL 실행기 :: " + String(e.message || e).split("\n")[0]);
} finally {
  await K.finish();
}
