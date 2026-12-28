// 6단계 모음 (티켓 #138): 화면마다 파일 하나를 넣으면 나오고, 공용 부품의 상태가 모두 그려진다
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { SCREENS, stage6Routes } from "./Gallery";

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {stage6Routes.map((r) => (
          <Route key={r.path} {...r} />
        ))}
      </Routes>
    </MemoryRouter>,
  );

it("화면 아홉이 저마다 제 파일로 올라와 있다", () => {
  expect(SCREENS.map(([id]) => id).sort()).toEqual(["alarm", "ask", "checkin", "condition", "consents", "consult", "home", "me", "parts", "progress"]);
  const ids = SCREENS.flatMap(([s, x]) => x.states.map((st) => `${s}/${st.id}`));
  expect(new Set(ids).size).toBe(ids.length);
});

it("모음: 부품마다 막힘 · 고름 상태가 보인다", () => {
  at("/stage6");
  const parts = within(screen.getByRole("region", { name: "공용 부품" }));
  expect(parts.getAllByRole("button", { name: "기록하기" }).map((b) => (b as HTMLButtonElement).disabled)).toEqual([false, true]);
  expect(parts.getByRole("radio", { name: "7", checked: true })).toBeInTheDocument();
  expect(parts.getByRole("switch", { name: "점검 알림 받기" })).toBeChecked();
  expect(parts.getByRole("switch", { name: "막힌 스위치" })).toBeDisabled();
});

it("상태 하나만 열기", () => {
  at("/stage6/parts/progress-missed");
  expect(screen.getAllByTestId("stage6-phone")).toHaveLength(1);
  expect(screen.getByRole("img", { name: "7일째 놓침" })).toBeInTheDocument();
});
