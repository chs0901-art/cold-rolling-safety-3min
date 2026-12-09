import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { safeNext } from "@/lib/auth";
import SetupForm from "./SetupForm";
import { logoutAction } from "./actions";

export const metadata = { title: "처음 설정 · 냉연 안전 3분" };

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.consentAt) redirect(next);

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-8">
      <SetupForm name={user.name} next={next} />
      <form action={logoutAction} className="mt-6">
        <button type="submit" className="min-h-touch w-full text-label text-mandatory underline underline-offset-4">
          {user.name}님이 아닌가요? 다른 계정으로 로그인
        </button>
      </form>
    </main>
  );
}
