import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Tokens variáveis — invertem no tema escuro via [data-theme="dark"] em globals.css.
        sun: 'rgb(var(--color-sun) / <alpha-value>)',
        'sun-ink': 'rgb(var(--color-sun-ink) / <alpha-value>)',
        'sun-deep': 'rgb(var(--color-sun-deep) / <alpha-value>)',
        'sun-soft': 'rgb(var(--color-sun-soft) / <alpha-value>)',
        cream: 'rgb(var(--color-cream) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        'success-soft': 'rgb(var(--color-success-soft) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
        'danger-soft': 'rgb(var(--color-danger-soft) / <alpha-value>)',
        sky: 'rgb(var(--color-sky) / <alpha-value>)',
        lilac: 'rgb(var(--color-lilac) / <alpha-value>)',
        // Violeta Lumio — cor de destaque (CTAs, seleção, foco, progresso).
        brand: 'rgb(var(--color-brand) / <alpha-value>)',
        'brand-deep': 'rgb(var(--color-brand-deep) / <alpha-value>)',
        'brand-soft': 'rgb(var(--color-brand-soft) / <alpha-value>)',
        'brand-ink': 'rgb(var(--color-brand-ink) / <alpha-value>)',
        // Tokens fixos — painéis "sempre escuros" (marca) e tinta sobre o amarelo Lumio.
        panel: 'rgb(32 32 29 / <alpha-value>)',
        onpanel: '#F7F5EF',
        onsun: '#20201D',
      },
      boxShadow: {
        card: '0 2px 0 0 rgba(32,32,29,0.04), 0 12px 30px -18px rgba(32,32,29,0.3)',
        lift: '0 8px 0 0 #20201D',
        brand: '0 10px 26px -10px rgb(109 40 217 / 0.55)',
        soft: '0 8px 24px -12px rgba(32,32,29,0.25)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      fontFamily: {
        sans: ['Inter', 'Geist', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
