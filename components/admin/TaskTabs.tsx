import Link from "next/link";
import { RiskBadge } from "@/components/badges";

/** 작업 하나의 하위 화면 이동 (기본 정보 · 안전카드 · 확인 문제 · 사고 사례) */
export function TaskHeader({
  task,
  current,
  canEdit,
}: {
  task: { id: string; name: string; process: string; equipment: string; riskLevel: string };
  current: "info" | "card" | "quiz" | "cases";
  canEdit: boolean;
}) {
  const tabs = [
    canEdit && { key: "info", href: `/admin/content/${task.id}`, label: "기본 정보" },
    { key: "card", href: `/admin/content/${task.id}/card`, label: "안전카드" },
    canEdit && { key: "quiz", href: `/admin/content/${task.id}/quiz`, label: "확인 문제" },
    canEdit && { key: "cases", href: `/admin/content/${task.id}/cases`, label: "사고 사례" },
  ].filter((t): t is { key: string; href: string; label: string } => Boolean(t));
  return (
    <header className="mb-6">
      <Link href="/admin/content" className="mb-2 inline-block text-caption text-mandatory underline">
        ← 작업 목록
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-title">{task.name}</h1>
        <RiskBadge level={task.riskLevel} />
      </div>
      <p className="mt-1 text-caption text-text-sub">
        {task.process} · {task.equipment}
      </p>
      <nav aria-label="작업 관리 메뉴" className="mt-4 flex flex-wrap gap-2 border-b border-border-soft">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={current === t.key ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-4 px-3 text-label ${current === t.key ? "border-primary text-text" : "border-transparent text-text-sub"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
