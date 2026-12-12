import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper) / <alpha-value>)',
        mist: 'rgb(var(--mist) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        slate: 'rgb(var(--slate) / <alpha-value>)',
        faint: 'rgb(var(--faint) / <alpha-value>)',
        teal: 'rgb(var(--teal) / <alpha-value>)',
        'teal-soft': 'rgb(var(--teal-soft) / <alpha-value>)',
        amber: 'rgb(var(--amber) / <alpha-value>)',
        rose: 'rgb(var(--rose) / <alpha-value>)',
        ghost: 'rgb(var(--ghost) / <alpha-value>)',
        // Theme-aware tokens (landing + login): values live in index.css per data-theme.
        night: 'rgb(var(--night) / <alpha-value>)',
        'night-2': 'rgb(var(--night-2) / <alpha-value>)',
        'night-3': 'rgb(var(--night-3) / <alpha-value>)',
        fg: 'rgb(var(--fg) / <alpha-value>)',
        edge: 'var(--edge)',
        glow: 'rgb(var(--glow) / <alpha-value>)',
        'glow-2': 'rgb(var(--glow-2) / <alpha-value>)',
        haze: 'rgb(var(--haze) / <alpha-value>)',
      },
      fontFamily: {
        sans: ["'Instrument Sans Variable'", 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', "'JetBrains Mono'", 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(26,29,33,.06), 0 8px 24px rgba(26,29,33,.06)',
      },
      borderRadius: {
        control: '8px',
        panel: '16px',
        hero: '20px',
      },
      keyframes: {
        shimmer: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        shimmer: 'shimmer 6s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config
