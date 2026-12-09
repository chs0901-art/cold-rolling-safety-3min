import Link from "next/link";
import { requirePermission } from "@/lib/current-user";
import { IMPORT_HEADER, IMPORT_MAX_ROWS } from "@/lib/admin/users";
import { Notice, PageTitle } from "@/components/admin/ui";
import { ImportForm } from "@/components/admin/ImportForm";

export default async function ImportUsersPage() {
  const admin = await requirePermission("user:manage");
  if (!admin) return <Notice tone="error">사용자 관리는 안전관리자만 할 수 있습니다.</Notice>;
  return (
    <div className="max-w-4xl">
      <Link href="/admin/users" className="mb-2 inline-block text-caption text-mandatory underline">
        ← 사용자 목록
      </Link>
      <PageTitle sub={`한 번에 ${IMPORT_MAX_ROWS}명까지. 한 줄이라도 틀리면 아무도 등록하지 않습니다.`}>CSV 일괄 등록</PageTitle>
      <section className="card mb-6 space-y-2 p-5 text-body">
        <h2 className="text-heading">양식</h2>
        <p>
          제목 줄: <code className="rounded bg-bg px-1">{IMPORT_HEADER.join(", ")}</code>
        </p>
        <ul className="list-disc space-y-1 pl-6 text-caption text-text-sub">
          <li>직영은 사번을, 협력사는 협력사명과 휴대폰 뒷4자리를 꼭 적습니다.</li>
          <li>역할은 작업자·관리감독자·안전관리자 중 하나 (비우면 작업자). 관리감독자는 소속(공정)과 조 범위만 봅니다.</li>
          <li>엑셀에서 &quot;CSV (쉼표로 분리)&quot; 로 저장한 파일(EUC-KR)과 UTF-8 파일 모두 읽습니다.</li>
          <li>등록하면 사람마다 임시 PIN 이 만들어지고, 결과 화면에서 한 번만 보입니다. 첫 로그인 때 새 PIN 을 정합니다.</li>
        </ul>
        <a href="/admin/users/template" className="btn-secondary mt-2 inline-flex w-auto items-center">
          양식 내려받기
        </a>
      </section>
      <ImportForm />
    </div>
  );
}
