import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#111215",
        sidebar: "#18191d",
        card: "#1a1b20",
        surface: {
          DEFAULT: "#18191d",
          subtle: "#202229",
          border: "#262830",
        },
        accent: {
          DEFAULT: "#10b981",
          hover: "#0ea572",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
