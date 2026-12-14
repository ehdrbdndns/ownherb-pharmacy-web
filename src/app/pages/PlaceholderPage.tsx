/** 아직 만들지 않은 탭의 빈 화면. 각 티켓이 자기 화면으로 바꾼다. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <section>
      <h1>{title}</h1>
    </section>
  );
}
