import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFFFF',
        mist: '#F5F6F4',
        line: '#E3E5E1',
        ink: '#1A1D21',
        slate: '#5B626B',
        faint: '#8D939A',
        teal: '#0F6E68',
        'teal-soft': '#E3F1EF',
        amber: '#B7791F',
        rose: '#B4402F',
        ghost: '#A7ADB3',
      },
      fontFamily: {
        sans: ["'Instrument Sans Variable'", 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(26,29,33,.06), 0 8px 24px rgba(26,29,33,.06)',
      },
      borderRadius: {
        control: '6px',
        panel: '12px',
        hero: '20px',
      },
    },
  },
  plugins: [],
} satisfies Config
