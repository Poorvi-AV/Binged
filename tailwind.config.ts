import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0F0D24',
        surface: '#1C1940',
        'surface-2': '#262257',
        border: '#3A3580',
        text: '#F4F2FF',
        muted: '#A9A4D6',
        pink: '#FF5C7A',
        teal: '#3EE0C4',
        'chart-1': '#FF5C7A',
        'chart-2': '#3EE0C4',
        'chart-3': '#7C77E6',
        'chart-4': '#FFD166',
        'chart-5': '#FF8A5C',
        'chart-6': '#A9A4D6',
        'chart-other': '#D1CEEE',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'sans-serif'],
        sans: ['"DM Sans"', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '24px' }],
        lg: ['20px', { lineHeight: '28px' }],
        xl: ['28px', { lineHeight: '36px' }],
        '2xl': ['40px', { lineHeight: '44px' }],
      },
      borderRadius: {
        btn: '4px',
        poster: '8px',
        card: '12px',
      },
    },
  },
  plugins: [],
};

export default config;
