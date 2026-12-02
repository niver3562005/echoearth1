/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#090D0C",
        charcoal: "#111716",
        canopy: "#17211F",
        emeraldAccent: "#22C55E",
        tealAccent: "#2DD4BF",
        amberReview: "#F59E0B",
        coralSignal: "#F87171"
      }
    }
  },
  plugins: []
};
