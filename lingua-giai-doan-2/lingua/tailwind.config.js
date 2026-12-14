const c = (n) => `rgb(var(--${n}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { bg: c("bg"), surface: c("surface"), ink: c("ink"), muted: c("muted"), line: c("line"), brand: c("brand"), "brand-ink": c("brand-ink"), flame: c("flame") },
      fontFamily: { sans: ['"Be Vietnam Pro"', "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
