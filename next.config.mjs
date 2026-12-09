/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  experimental: {
    // 제보 사진 3장(각 300KB 이하로 줄여서 보냄) + 여유
    serverActions: { bodySizeLimit: "2mb" },
  },
};
export default nextConfig;
