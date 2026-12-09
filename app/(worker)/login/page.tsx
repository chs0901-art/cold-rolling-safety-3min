import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { safeNext } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "로그인 · 냉연 안전 3분" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);

  // 이미 로그인했으면 바로 보낸다
  const user = await getCurrentUser();
  if (user) redirect(user.consentAt ? next : `/setup?next=${encodeURIComponent(next)}`);

  const rows = await prisma.user.findMany({
    where: { company: { not: null }, status: { not: "INACTIVE" } },
    select: { company: true },
    distinct: ["company"],
    orderBy: { company: "asc" },
  });
  const companies = rows.map((r) => r.company!).filter(Boolean);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-4 py-8">
      <header>
        <p className="text-label text-text-sub">작업 전 3분 안전 확인</p>
        <h1 className="text-display">냉연 안전 3분</h1>
        {next !== "/" && (
          <p className="mt-2 rounded-md bg-mandatory-bg p-3 text-body text-mandatory-text">
            로그인하면 보려던 화면으로 바로 이동합니다.
          </p>
        )}
      </header>
      <LoginForm companies={companies} next={next} />
    </main>
  );
}
