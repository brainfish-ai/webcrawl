/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        lime: {
          DEFAULT: '#d4ff00',
          dark: '#b8e600',
        },
        bg: '#0a0a0a',
        surface: '#1a1a1a',
        border: '#2a2a2a',
      },
    },
  },
  plugins: [],
}
