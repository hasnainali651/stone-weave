import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        swBlack: "#000000",
        swDark: "#050507",
        swGray: "#B8B8C2",
        swIndigo: "#4F46E5",
        swPurple: "#9333EA",
        swEmerald: "#10B981",
        swCream: "#FDFBF7",
      },
      backgroundImage: {
        'glow-gradient': 'radial-gradient(circle at center, rgba(147, 51, 234, 0.15) 0%, rgba(0, 0, 0, 0) 70%)',
      },
    },
  },
  plugins: [],
};
export default config;