import Link from "next/link";
import { requireUser } from "@/lib/current-user";
import Scanner from "./Scanner";

export const metadata = { title: "QR 스캔 · 냉연 안전 3분" };

export default async function ScanPage() {
  await requireUser();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 pt-3 pb-8">
      <Link href="/" className="-ml-1 flex min-h-touch w-fit items-center px-1 text-label text-mandatory">
        ← 홈
      </Link>
      <h1 className="text-title">QR 스캔</h1>
      <Scanner />
    </main>
  );
}
