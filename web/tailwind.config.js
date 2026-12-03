/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#101B19",
        midnightSecondary: "#172522",
        cardSurface: "#1D2C28",
        elevatedSurface: "#253630",
        forestAccent: "#78A88A",
        softMint: "#A6D6B5",
        warmAmber: "#D9A65A",
        mainText: "#F0F4EF",
        secondaryText: "#A0B1A7",
        borderSubtle: "#31433B",
        coralAlert: "#D9786C"
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      }
    }
  },
  plugins: []
};
