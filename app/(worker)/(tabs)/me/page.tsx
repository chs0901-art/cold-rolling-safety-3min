import { redirect } from "next/navigation";
import { requireUser, destroySession } from "@/lib/current-user";
import { formatKST } from "@/lib/date";
import { ROLE_LABEL } from "@/lib/types";

export const metadata = { title: "내 정보 · 냉연 안전 3분" };

async function logout() {
  "use server";
  await destroySession();
  redirect("/login");
}

export default async function MePage() {
  const user = await requireUser();
  const rows: [string, string][] = [
    ["이름", user.name],
    [user.company ? "업체" : "사번", user.company ?? user.employeeNo ?? "-"],
    ["공정", user.dept],
    ["조", user.team ?? "-"],
    ["역할", ROLE_LABEL[user.role]],
    ["개인정보 동의", user.consentAt ? formatKST(user.consentAt) : "-"],
  ];
  return (
    <main className="flex flex-col gap-5 px-4 pt-6">
      <h1 className="text-title">내 정보</h1>
      <dl className="card divide-y divide-border-soft">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-h-touch items-center justify-between gap-4 px-4 py-2">
            <dt className="text-label text-text-sub">{k}</dt>
            <dd className="text-right text-body">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="rounded-md border-2 border-safe bg-safe-bg p-3 text-body font-semibold text-safe-text">
        확인 기록은 안전관리 목적으로만 쓰며 인사 평가에 쓰지 않습니다.
      </p>
      <p className="text-caption text-text-sub">PIN을 잊었거나 잠겼다면 관리자에게 초기화를 요청하세요.</p>
      <form action={logout}>
        <button type="submit" className="btn-secondary">
          로그아웃
        </button>
      </form>
    </main>
  );
}
