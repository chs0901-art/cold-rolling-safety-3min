import type { Metadata, Viewport } from "next";
import "./globals.css";
import OfflineStatus from "@/components/OfflineStatus";

export const metadata: Metadata = {
  title: "냉연 안전 3분",
  description: "작업 투입 전 3분 안전 확인",
  applicationName: "냉연 안전 3분",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "냉연 안전 3분", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1F2A44",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <OfflineStatus />
        {children}
      </body>
    </html>
  );
}
