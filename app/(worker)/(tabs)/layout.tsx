import BottomNav from "@/components/BottomNav";
import { requireUser } from "@/lib/current-user";

export default async function TabsLayout({ children }: { children: React.ReactNode }) {
  await requireUser(); // 로그인 + 최초 설정 완료 확인 (각 페이지도 다시 확인한다)
  return (
    <>
      <div className="mx-auto min-h-screen max-w-md pb-28">{children}</div>
      <BottomNav />
    </>
  );
}
