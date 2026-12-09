import type { MetadataRoute } from "next";

// 홈 화면 설치용 웹 앱 정보 (/manifest.webmanifest)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "냉연 안전 3분",
    short_name: "안전 3분",
    description: "작업 투입 전 3분 안전 확인",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F6F8",
    theme_color: "#1F2A44",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
