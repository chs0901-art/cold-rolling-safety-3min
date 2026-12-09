"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

/** 관리자 왼쪽 메뉴 (좁은 화면에서는 위쪽 가로 메뉴) */
export function Sidebar({ items, userName, roleLabel }: { items: NavItem[]; userName: string; roleLabel: string }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/"));
  return (
    <aside className="border-b border-border-soft bg-surface md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-b-0 md:border-r print:hidden">
      <div className="px-5 py-4 md:py-6">
        <p className="text-heading">냉연 안전 3분</p>
        <p className="text-caption text-text-sub">안전보건팀 관리자</p>
      </div>
      <nav aria-label="관리자 메뉴" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible">
        {items.map((it) => {
          const active = isActive(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 shrink-0 items-center rounded-md px-4 text-label ${active ? "bg-primary text-white" : "text-text hover:bg-bg"}`}
            >
              {it.label}
            </Link>
          );
        })}
      </nav>
      <div className="hidden border-t border-border-soft px-5 py-4 md:block">
        <p className="text-label">{userName}</p>
        <p className="text-caption text-text-sub">{roleLabel}</p>
        <Link href="/" className="mt-2 inline-block text-caption text-mandatory underline">
          작업자 화면으로
        </Link>
      </div>
    </aside>
  );
}
