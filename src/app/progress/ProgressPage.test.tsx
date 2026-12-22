import { screen } from "@testing-library/react";
import { renderApp } from "../../test/renderApp";

it("약을 받기 전의 내 경과는 원문 빈 상태 글 — '아직 쌓인 경과가 없어요 · 복약을 시작하면 열려요'", async () => {
  renderApp({ path: "/progress" });
  const empty = await screen.findByRole("region", { name: "아직 쌓인 경과가 없어요" });
  expect(empty).toHaveTextContent("복약을 시작하면 열려요");
  expect(empty).toHaveTextContent("복용 중 점검 답과 약국이 보낸 경과 리포트가 여기에 모여요.");
});
