/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#060D16",
        midnightSecondary: "#0B1522",
        cardSurface: "#101E2E",
        elevatedSurface: "#16293E",
        forestAccent: "#10B981",
        softMint: "#34D399",
        cyanTelemetry: "#06B6D4",
        skyBeacon: "#38BDF8",
        bioViolet: "#8B5CF6",
        warmAmber: "#F59E0B",
        mainText: "#F1F5F9",
        secondaryText: "#94A3B8",
        borderSubtle: "#1E344B",
        coralAlert: "#FB7185"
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
