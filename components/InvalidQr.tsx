import Link from "next/link";

export default function InvalidQr() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-4 pt-10">
      <div role="alert" className="flex flex-col gap-2 rounded-md border-2 border-danger bg-danger-bg p-5 text-danger-text">
        <p className="text-title">
          <span aria-hidden="true">⚠ </span>등록되지 않은 QR입니다
        </p>
        <p className="text-body">QR이 훼손됐거나 아직 게시되지 않은 작업입니다. 관리감독자에게 알리고, 작업 목록에서 직접 골라 주세요.</p>
      </div>
      <Link href="/" className="btn-primary flex items-center justify-center">
        작업 목록으로
      </Link>
      <Link href="/scan" className="btn-secondary flex items-center justify-center">
        QR 다시 찍기
      </Link>
    </main>
  );
}
