import OfflineClient from "./OfflineClient";

export const metadata = { title: "오프라인 · 냉연 안전 3분" };

/**
 * 오프라인 화면 — 서비스워커가 설치 때 받아 두고, 전파가 없을 때 대신 보여 준다.
 * 서버 데이터를 쓰지 않는 정적 화면이다 (내용은 모두 기기 저장소에서 읽음).
 */
export default function OfflinePage() {
  return <OfflineClient />;
}
