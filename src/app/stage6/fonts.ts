// 6단계 글꼴 (티켓 #138). 원문이 싣는 굵기 그대로: Noto Sans KR 400 · 500 · 700 (v13.69R에서 명조는 없어졌다), 종이(리포트)는 IBM Plex Sans KR 500 · 600 · 700 (원문 :18).
// 왜 이름을 바꾸나: 1 · 2단계의 <b>는 700 파일이 없어 500을 겹쳐 그린다. 같은 이름으로 700을 실으면 그 화면이 바뀐다
//   (v13.69R부터는 1 · 2단계도 700을 싣지만, 두 단계의 토큰 · 글꼴이 섞이지 않는지 보는 시험(e2e/journey)을 위해 이름은 그대로 나눠 둔다)
//   → ?s6을 붙이면 vite.config.ts가 글꼴 이름을 'Noto Sans KR S6'으로 바꿔 6단계 틀 안에서만 쓰인다. 글자 파일(woff2)은 같은 것을 나눠 쓴다.
import "@fontsource/noto-sans-kr/400.css?s6";
import "@fontsource/noto-sans-kr/500.css?s6";
import "@fontsource/noto-sans-kr/700.css?s6";
import "@fontsource/ibm-plex-sans-kr/500.css";
import "@fontsource/ibm-plex-sans-kr/600.css";
import "@fontsource/ibm-plex-sans-kr/700.css";
