import type { Config } from "tailwindcss";

// 디자인 원칙: 위험=빨강, 보호구=파랑, 완료=초록 (색 의미 고정). 본문 18px 이상.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#F5F6F8",
        surface: "#FFFFFF",
        text: "#111827",
        "text-sub": "#374151",
        border: "#9CA3AF",
        "border-soft": "#D1D5DB",
        primary: "#1F2A44",
        "primary-pressed": "#111827",
        danger: "#C62828",
        "danger-bg": "#FDECEC",
        "danger-text": "#8E1B1B",
        caution: "#F2B705",
        "caution-bg": "#FFF6D6",
        "caution-text": "#6B4E00",
        mandatory: "#1565C0",
        "mandatory-bg": "#E8F1FC",
        "mandatory-text": "#0D47A1",
        safe: "#2E7D32",
        "safe-bg": "#E8F5E9",
        "safe-text": "#1B5E20",
        disabled: "#E5E7EB",
      },
      borderRadius: { sm: "4px", DEFAULT: "12px", md: "12px", lg: "16px" },
      fontFamily: {
        sans: ['"Noto Sans KR"', '"Apple SD Gothic Neo"', '"Malgun Gothic"', "system-ui", "sans-serif"],
      },
      fontSize: {
        display: ["2rem", { lineHeight: "2.6rem", letterSpacing: "-0.02em", fontWeight: "800" }],
        title: ["1.5rem", { lineHeight: "2rem", letterSpacing: "-0.02em", fontWeight: "700" }],
        heading: ["1.25rem", { lineHeight: "1.75rem", letterSpacing: "-0.02em", fontWeight: "700" }],
        body: ["1.125rem", { lineHeight: "1.75rem", letterSpacing: "-0.01em" }],
        label: ["1.125rem", { lineHeight: "1.5rem", letterSpacing: "-0.01em", fontWeight: "700" }],
        caption: ["1rem", { lineHeight: "1.4rem", letterSpacing: "-0.01em" }],
      },
      minHeight: { touch: "56px" },
      height: { touch: "56px" },
    },
  },
  plugins: [],
};
export default config;
