import type { Config } from "tailwindcss";

// Дизайн токен: docs/../Хүснэгт 15 (UX дизайн 4.3)
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#0F766E", light: "#F0FDFA", dark: "#115E59" },
        viewer: { bg: "#0B1220", panel: "#0F172A", line: "#1E293B", canvas: "#020617" },
        lesion: { DEFAULT: "#E11D48", light: "#FB7185", bg: "#2A0F1A" },
        ai: { DEFAULT: "#7C3AED", bg: "#2E1065", text: "#DDD6FE" },
      },
      fontFamily: { sans: ["Inter", "Noto Sans", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
