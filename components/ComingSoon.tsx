/** 다음 단계에서 채울 화면의 자리 표시 */
export default function ComingSoon({ title, desc }: { title: string; desc: string }) {
  return (
    <main className="flex flex-col gap-4 px-4 pt-6">
      <h1 className="text-title">{title}</h1>
      <p className="card p-4 text-body text-text-sub">{desc}</p>
    </main>
  );
}
