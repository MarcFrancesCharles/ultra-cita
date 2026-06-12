/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        uc: {
          bg: '#111111',       // Fondo principal
          card: '#1A1A1A',     // Fondo de tarjetas
          gold: '#C5A880',     // Acentos dorados/botones
          text: '#FFFFFF',     // Texto principal
          muted: '#888888',    // Texto secundario
        }
      }
    },
  },
  plugins: [],
}