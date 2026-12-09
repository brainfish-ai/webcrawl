/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: 'var(--ink)',
          2: 'var(--ink-2)',
          3: 'var(--ink-3)',
        },
        paper: 'var(--bg)',
        card: 'var(--card)',
        sunk: 'var(--sunk)',
        line: {
          DEFAULT: 'var(--line)',
          strong: 'var(--line-strong)',
        },
        lime: {
          DEFAULT: 'var(--lime)',
          d: 'var(--lime-d)',
          soft: 'var(--lime-soft)',
        },
        olive: {
          DEFAULT: 'var(--olive)',
          d: 'var(--olive-d)',
        },
        danger: {
          DEFAULT: 'var(--danger)',
          soft: 'var(--danger-soft)',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      maxWidth: {
        site: '1080px',
      },
      boxShadow: {
        nav: '0 1px 2px rgba(17,18,15,.04), 0 8px 24px -14px rgba(17,18,15,.14)',
        pop: '0 16px 40px -18px rgba(17,18,15,.28)',
      },
    },
  },
  plugins: [],
}
