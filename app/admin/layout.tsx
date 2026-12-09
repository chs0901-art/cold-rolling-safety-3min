import Link from "next/link";
import { requirePermission } from "@/lib/current-user";
import { can } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/types";
import { Sidebar, type NavItem } from "@/components/admin/Sidebar";

export const dynamic = "force-dynamic";

// 미들웨어가 1차로 막고, 여기서 DB 기준 역할을 한 번 더 확인한다
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermission("admin:access");
  if (!user) {
    return (
      <main className="mx-auto max-w-md p-6">
        <p role="alert" className="rounded-md border-2 border-danger bg-danger-bg p-4 text-body font-semibold text-danger-text">
          ⚠ 관리자 화면은 관리감독자·안전관리자만 열 수 있습니다.
        </p>
        <Link href="/" className="btn-secondary mt-4 flex items-center justify-center">
          홈으로
        </Link>
      </main>
    );
  }

  // 권한이 없는 메뉴는 보여 주지 않는다 (각 화면·액션에서도 다시 검사)
  const items: NavItem[] = [];
  if (can(user.role, "dashboard:view")) items.push({ href: "/admin", label: "현황판" });
  if (can(user.role, "report:handle")) items.push({ href: "/admin/reports", label: "제보 관리" });
  if (can(user.role, "content:view")) items.push({ href: "/admin/content", label: "콘텐츠 관리" });
  if (can(user.role, "user:manage")) items.push({ href: "/admin/users", label: "사용자 관리" });

  return (
    <div className="min-h-screen md:flex">
      <Sidebar items={items} userName={user.name} roleLabel={ROLE_LABEL[user.role]} />
      <main className="min-w-0 flex-1 p-4 md:p-8 print:p-0">{children}</main>
    </div>
  );
}
