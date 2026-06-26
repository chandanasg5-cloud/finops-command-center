import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { mono: ["var(--font-mono)", "monospace"] },
      colors: {
        ink: "#05070d",
        panel: "rgba(18,24,38,0.6)",
        accent: { cyan: "#22d3ee", emerald: "#34d399", amber: "#fbbf24", rose: "#fb7185" },
      },
    },
  },
  plugins: [],
};
export default config;
