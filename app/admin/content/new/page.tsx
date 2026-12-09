import Link from "next/link";
import { requirePermission } from "@/lib/current-user";
import { getFilterOptions } from "@/lib/admin/dashboard";
import { Notice, PageTitle } from "@/components/admin/ui";
import { TaskForm } from "@/components/admin/TaskForm";

export default async function NewTaskPage() {
  const user = await requirePermission("content:edit");
  if (!user) return <Notice tone="error">작업을 만들 권한이 없습니다.</Notice>;
  const { processes } = await getFilterOptions();
  return (
    <div>
      <Link href="/admin/content" className="mb-2 inline-block text-caption text-mandatory underline">
        ← 작업 목록
      </Link>
      <PageTitle sub="만든 뒤 안전카드·확인 문제를 채우고 승인하면 작업자에게 보입니다.">작업 추가</PageTitle>
      <TaskForm processes={processes} />
    </div>
  );
}
