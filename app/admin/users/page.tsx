import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { ROLES, ROLE_LABEL, USER_STATUSES, type Role } from "@/lib/types";
import { MAX_PIN_FAILS } from "@/lib/pin";
import { sp } from "@/lib/admin/filters";
import { dangerBtn, Notice, PageTitle, smallBtn, tableCls, tdCls, thCls } from "@/components/admin/ui";
import { ResetPinButton } from "@/components/admin/ResetPinButton";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { setUserRole, setUserStatus, unlockUser } from "./actions";

type SP = Promise<Record<string, string | string[] | undefined>>;

const STATUS_LABEL: Record<string, string> = { ACTIVE: "사용 중", LOCKED: "잠김", INACTIVE: "사용 중지" };
const STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-safe-bg text-safe-text",
  LOCKED: "bg-danger text-white",
  INACTIVE: "bg-disabled text-text-sub",
};

/** A-04 사용자 관리 (안전관리자) */
export default async function UsersPage({ searchParams }: { searchParams: SP }) {
  const admin = await requirePermission("user:manage");
  if (!admin) return <Notice tone="error">사용자 관리는 안전관리자만 할 수 있습니다.</Notice>;
  const q = await searchParams;
  const keyword = sp(q.q, 30);
  const role = sp(q.role, 20);
  const status = sp(q.status, 20);

  const where: Prisma.UserWhereInput = {
    ...(keyword ? { OR: [{ name: { contains: keyword } }, { employeeNo: { contains: keyword } }, { company: { contains: keyword } }, { dept: { contains: keyword } }] } : {}),
    ...((ROLES as readonly string[]).includes(role) ? { role } : {}),
    ...((USER_STATUSES as readonly string[]).includes(status) ? { status } : {}),
  };
  const [users, lockedCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ status: "asc" }, { dept: "asc" }, { team: "asc" }, { name: "asc" }],
      take: 500,
      select: { id: true, employeeNo: true, name: true, dept: true, team: true, company: true, role: true, status: true, consentAt: true, pinFailCount: true },
    }),
    prisma.user.count({ where: { status: "LOCKED" } }),
  ]);

  return (
    <div>
      <PageTitle
        sub="PIN 초기화·잠금 해제·사용 중지·역할 변경은 모두 감사 기록에 남습니다."
        actions={
          <>
            <Link href="/admin/users/import" className="btn-primary inline-flex w-auto items-center">
              CSV 일괄 등록
            </Link>
          </>
        }
      >
        사용자 관리
      </PageTitle>

      {lockedCount > 0 && (
        <div className="mb-4">
          <Notice tone="error">
            PIN 을 {MAX_PIN_FAILS}번 틀려 잠긴 계정이 {lockedCount}개 있습니다.{" "}
            <Link href="/admin/users?status=LOCKED" className="underline">
              잠긴 계정만 보기
            </Link>
          </Notice>
        </div>
      )}

      <form method="get" className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-48 flex-1">
          <span className="field-label">검색</span>
          <input name="q" defaultValue={keyword} placeholder="이름·사번·소속·협력사" className="field" />
        </label>
        <label className="min-w-36">
          <span className="field-label">역할</span>
          <select name="role" defaultValue={role} className="field">
            <option value="">전체</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-36">
          <span className="field-label">상태</span>
          <select name="status" defaultValue={status} className="field">
            <option value="">전체</option>
            {USER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-secondary w-auto">찾기</button>
      </form>

      <div className="card overflow-x-auto p-2">
        <table className={tableCls}>
          <thead>
            <tr>
              <th className={thCls}>이름</th>
              <th className={thCls}>사번 / 협력사</th>
              <th className={thCls}>소속</th>
              <th className={thCls}>상태</th>
              <th className={thCls}>역할</th>
              <th className={thCls}>관리</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className={`${tdCls} text-text-sub`}>
                  해당하는 사용자가 없습니다.
                </td>
              </tr>
            )}
            {users.map((u) => {
              const self = u.id === admin.id;
              return (
                <tr key={u.id} data-testid="user-row" data-user-name={u.name}>
                  <td className={tdCls}>
                    <span className="font-semibold">{u.name}</span>
                    {self && <span className="ml-1 text-caption text-text-sub">(나)</span>}
                    {!u.consentAt && <span className="block text-caption text-caution-text">첫 로그인 전</span>}
                  </td>
                  <td className={`${tdCls} whitespace-nowrap`}>{u.employeeNo ?? <span className="text-text-sub">{u.company ?? "-"}</span>}</td>
                  <td className={tdCls}>{[u.dept, u.team].filter(Boolean).join(" · ")}</td>
                  <td className={tdCls}>
                    <span className={`rounded-full px-2 py-0.5 text-caption font-bold ${STATUS_STYLE[u.status] ?? ""}`}>{STATUS_LABEL[u.status] ?? u.status}</span>
                    {u.status === "ACTIVE" && u.pinFailCount > 0 && (
                      <span className="block text-caption text-text-sub">
                        PIN 오류 {u.pinFailCount}/{MAX_PIN_FAILS}
                      </span>
                    )}
                  </td>
                  <td className={tdCls}>
                    {self ? (
                      ROLE_LABEL[u.role as Role] ?? u.role
                    ) : (
                      <form action={setUserRole} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={u.id} />
                        <select name="role" defaultValue={u.role} aria-label={`${u.name} 역할`} className="min-h-11 rounded-md border-2 border-border-soft bg-surface px-2 text-caption">
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                        <SubmitButton className={smallBtn} confirm={`${u.name}님의 역할을 바꿀까요? 볼 수 있는 화면과 권한이 바뀝니다.`}>
                          변경
                        </SubmitButton>
                      </form>
                    )}
                  </td>
                  <td className={tdCls}>
                    {self ? (
                      <span className="text-caption text-text-sub">자기 계정은 바꿀 수 없습니다</span>
                    ) : (
                      <div className="flex flex-wrap items-start gap-2 py-1">
                        <ResetPinButton id={u.id} name={u.name} />
                        {u.status === "LOCKED" && (
                          <form action={unlockUser}>
                            <input type="hidden" name="id" value={u.id} />
                            <SubmitButton className={smallBtn}>잠금 해제</SubmitButton>
                          </form>
                        )}
                        <form action={setUserStatus}>
                          <input type="hidden" name="id" value={u.id} />
                          {u.status === "INACTIVE" ? (
                            <SubmitButton name="status" value="ACTIVE" className={smallBtn}>
                              다시 사용
                            </SubmitButton>
                          ) : (
                            <SubmitButton name="status" value="INACTIVE" className={dangerBtn} confirm={`${u.name}님의 계정을 사용 중지할까요? 로그인할 수 없게 됩니다. 기록은 남습니다.`}>
                              사용 중지
                            </SubmitButton>
                          )}
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {users.length === 500 && <p className="mt-2 text-caption text-text-sub">500명까지만 보입니다. 검색으로 좁혀 주세요.</p>}
    </div>
  );
}
