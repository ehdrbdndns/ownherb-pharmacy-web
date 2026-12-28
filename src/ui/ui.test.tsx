// 기본 부품 시험 — 화면 읽기 · 키보드로 보이는 동작만 본다 (크기 · 대비 실측은 e2e/parts.ego.js).
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Button, Card, Checkbox, Chip, Notice, SkeletonScreen, Switch, TextField } from ".";
import { SKELETON_DELAY_MS } from "./Skeleton";

describe("Button 단추", () => {
  it("이름으로 찾고 누르면 onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>다음</Button>);
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("폼 안에서도 기본은 보내기가 아니다 (type=button)", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>이전</Button>
        <Button type="submit">보내기</Button>
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "이전" }));
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "보내기" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("꺼지면 눌리지 않는다", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        다음
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
  });
});

describe("Chip 칩 (골라 켜고 끄기)", () => {
  function Pick() {
    const [on, setOn] = useState(false);
    return (
      <Chip selected={on} onChange={setOn}>
        소화
      </Chip>
    );
  }

  it("누르면 켜지고 다시 누르면 꺼진다 — 화면 읽기에는 눌림 상태로", async () => {
    render(<Pick />);
    const chip = screen.getByRole("button", { name: "소화" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  it("키보드(스페이스)로도 켠다", async () => {
    render(<Pick />);
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(screen.getByRole("button", { name: "소화" })).toHaveAttribute("aria-pressed", "true");
  });

  it("켜지면 색 말고 표시(✓)도 보인다", async () => {
    render(<Pick />);
    const chip = screen.getByRole("button", { name: "소화" });
    expect(chip.querySelector(".ui-chip-mark svg")).toBeNull();
    await userEvent.click(chip);
    expect(chip.querySelector(".ui-chip-mark svg")).not.toBeNull();
  });
});

describe("TextField 입력 칸", () => {
  it("이름표로 찾고, 도움말이 설명으로 붙는다", async () => {
    render(<TextField label="휴대폰 번호" hint="- 없이 숫자만" inputMode="numeric" />);
    const input = screen.getByLabelText("휴대폰 번호");
    expect(input).toHaveAccessibleDescription("- 없이 숫자만");
    await userEvent.type(input, "01012345678");
    expect(input).toHaveValue("01012345678");
  });

  it("틀리면 '확인해 주세요' 글과 함께 화면 읽기에 틀림으로 알린다 (색만으로 전하지 않음)", () => {
    render(<TextField label="생년월일" hint="8자리" error="숫자 8자리를 넣어 주세요" />);
    const input = screen.getByLabelText("생년월일");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(/8자리.*숫자 8자리를 넣어 주세요/);
    expect(screen.getByText("숫자 8자리를 넣어 주세요")).toBeVisible();
  });

  it("틀림이 없으면 aria-invalid가 없다", () => {
    render(<TextField label="이름" />);
    expect(screen.getByLabelText("이름")).not.toHaveAttribute("aria-invalid");
  });
});

describe("Checkbox 체크 칸", () => {
  it("글을 눌러도 켜지고, 설명이 붙는다", async () => {
    render(<Checkbox label="[필수] 개인정보 수집 · 이용" description="상담 기록을 남기는 데 씁니다" />);
    const box = screen.getByRole("checkbox", { name: "[필수] 개인정보 수집 · 이용" });
    expect(box).toHaveAccessibleDescription("상담 기록을 남기는 데 씁니다");
    await userEvent.click(screen.getByText("[필수] 개인정보 수집 · 이용"));
    expect(box).toBeChecked();
  });

  it("키보드(스페이스)로 켜고 끈다", async () => {
    const onChange = vi.fn();
    render(<Checkbox label="모두 동의" onChange={(e) => onChange(e.target.checked)} />);
    await userEvent.tab();
    await userEvent.keyboard(" ");
    await userEvent.keyboard(" ");
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });
});

describe("Card 카드", () => {
  it("제목이 있으면 그 이름의 구역이 된다", () => {
    render(
      <Card title="오늘 복약">
        <p>아침 · 저녁 한 포씩</p>
      </Card>,
    );
    const region = screen.getByRole("region", { name: "오늘 복약" });
    expect(region).toHaveTextContent("아침 · 저녁 한 포씩");
    expect(screen.getByRole("heading", { name: "오늘 복약" })).toBeInTheDocument();
  });
});

describe("Notice 알림 카드", () => {
  it.each([
    ["info", "알림"],
    ["ok", "완료"],
    ["warn", "주의"],
    ["danger", "중요"],
  ] as const)("%s 카드는 색 말고 '%s' 글로도 종류를 알린다", (tone, word) => {
    render(<Notice tone={tone} title="예약이 확정됐어요" />);
    const card = screen.getByRole("article", { name: `${word}: 예약이 확정됐어요` });
    expect(card).toHaveTextContent(word);
  });

  it("본문과 할 일 단추를 담는다", async () => {
    const onClick = vi.fn();
    render(
      <Notice tone="warn" title="점검할 날이에요" action={<Button onClick={onClick}>점검하기</Button>}>
        오늘 1분이면 끝나요
      </Notice>,
    );
    expect(screen.getByText("오늘 1분이면 끝나요")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "점검하기" }));
    expect(onClick).toHaveBeenCalled();
  });
});

describe("SkeletonScreen 뼈대 화면", () => {
  it("불러오는 동안 화면 읽기에 '불러오는 중'이라고 알린다", () => {
    render(<SkeletonScreen />);
    const status = screen.getByRole("status", { name: "불러오는 중" });
    expect(status).toHaveAttribute("aria-busy", "true");
  });

  it("이름을 바꿀 수 있다", () => {
    render(<SkeletonScreen label="복약 문서를 불러오는 중" />);
    expect(screen.getByRole("status", { name: "복약 문서를 불러오는 중" })).toBeInTheDocument();
  });

  it("회색 덩어리는 200ms 뒤에야 나타난다 — 짧은 불러오기에는 번쩍이지 않는다", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<SkeletonScreen />);
      expect(container.querySelector(".ui-skeleton-block")).toBeNull();
      act(() => void vi.advanceTimersByTime(SKELETON_DELAY_MS - 1));
      expect(container.querySelector(".ui-skeleton-block")).toBeNull();
      act(() => void vi.advanceTimersByTime(1));
      expect(container.querySelector(".ui-skeleton-block")).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Switch 스위치 (켜고 끄기)", () => {
  function Toggle() {
    const [on, setOn] = useState(false);
    return <Switch checked={on} onChange={setOn} aria-label="알림 받기" />;
  }

  it("role=switch · aria-checked로 켬 · 끔을 알리고, 누르면 바뀐다", async () => {
    render(<Toggle />);
    const sw = screen.getByRole("switch", { name: "알림 받기" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    await userEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    await userEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("키보드(스페이스)로도 켠다", async () => {
    render(<Toggle />);
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(screen.getByRole("switch", { name: "알림 받기" })).toHaveAttribute("aria-checked", "true");
  });

  it("켜지면 색 말고 표시(✓)도 보인다", async () => {
    render(<Toggle />);
    const sw = screen.getByRole("switch", { name: "알림 받기" });
    expect(sw).not.toHaveTextContent("✓");
    await userEvent.click(sw);
    expect(sw).toHaveTextContent("✓");
  });

  it("꺼지면(disabled) 눌리지 않는다", async () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} disabled aria-label="알림 받기" />);
    await userEvent.click(screen.getByRole("switch", { name: "알림 받기" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
