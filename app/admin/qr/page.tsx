import { headers } from "next/headers";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/current-user";
import { RISK_LABEL, type RiskLevel } from "@/lib/types";
import { Notice } from "@/components/admin/ui";
import { PrintButton } from "@/components/admin/PrintButton";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** QR 주소의 기준 주소: APP_URL 환경 변수가 있으면 그 값, 없으면 지금 접속한 주소 */
async function baseUrl(): Promise<string> {
  const env = process.env.APP_URL?.replace(/\/+$/, "");
  if (env && /^https?:\/\/[^\s/]+$/.test(env)) return env;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** QR 라벨 인쇄 (A6 한 장에 작업 하나) */
export default async function QrPrintPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePermission("qr:print");
  if (!user) return <Notice tone="error">QR 라벨을 출력할 권한이 없습니다.</Notice>;
  const q = await searchParams;
  // ?id=a&id=b (목록 화면에서 선택) 또는 ?ids=a,b 둘 다 받는다
  const raw = [...(Array.isArray(q.id) ? q.id : q.id ? [q.id] : []), ...(typeof q.ids === "string" ? q.ids.split(",") : [])];
  const ids = raw.filter((v) => /^[A-Za-z0-9_-]{1,64}$/.test(v)).slice(0, 200);

  const tasks = await prisma.task.findMany({
    where: ids.length ? { id: { in: ids } } : { published: true },
    orderBy: [{ process: "asc" }, { name: "asc" }],
    select: { id: true, name: true, process: true, equipment: true, riskLevel: true, qrToken: true, published: true },
  });
  const base = await baseUrl();
  const labels = await Promise.all(
    tasks.map(async (t) => {
      const url = `${base}/t/${t.qrToken}`;
      const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 1 });
      return { ...t, url, svg };
    }),
  );

  return (
    <div>
      <style>{`
        @page { size: A6 portrait; margin: 6mm; }
        @media print {
          body { background: #fff; }
          .qr-label { break-after: page; page-break-after: always; border: none !important; width: auto !important; height: 136mm !important; margin: 0 !important; }
          .qr-label:last-child { break-after: auto; page-break-after: auto; }
        }
        .qr-svg svg { width: 100%; height: 100%; }
      `}</style>
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <h1 className="text-title">QR 라벨 출력</h1>
        <span className="text-caption text-text-sub">
          {labels.length}장 · 용지 A6 · 주소 기준 {base}
        </span>
        <PrintButton />
      </div>
      {labels.length === 0 && <Notice tone="error">출력할 작업이 없습니다.</Notice>}
      {labels.some((l) => !l.published) && (
        <div className="mb-4 print:hidden">
          <Notice tone="error">작업자에게 숨김 상태인 작업이 섞여 있습니다. 붙이기 전에 게시 여부를 확인하세요.</Notice>
        </div>
      )}
      <div className="flex flex-wrap gap-4">
        {labels.map((l) => (
          <section key={l.id} className="qr-label flex h-[148mm] w-[105mm] flex-col items-center justify-between rounded-md border-2 border-text bg-white p-[6mm] text-center">
            <div>
              <p className="text-caption font-bold">냉연 안전 3분 · 작업 전 확인</p>
              <p className="mt-1 text-title">{l.name}</p>
              <p className="text-body">
                {l.process} · {l.equipment}
              </p>
              {l.riskLevel === "HIGH" && <p className="mt-1 text-label text-danger-text">⚠ {RISK_LABEL[l.riskLevel as RiskLevel]} 작업</p>}
            </div>
            <div className="qr-svg aspect-square w-[70mm]" role="img" aria-label={`${l.name} QR 코드`} dangerouslySetInnerHTML={{ __html: l.svg }} />
            <div>
              <p className="text-heading">작업 전 꼭 확인하세요</p>
              <p className="text-caption">휴대폰 카메라로 찍고 카드를 확인한 뒤 서명하세요.</p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
