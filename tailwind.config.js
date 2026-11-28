/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#effaf3',
          100: '#d8f3e2',
          200: '#b4e6c9',
          300: '#82d2a8',
          400: '#4fb884',
          500: '#2d9d69',
          600: '#1f7f54',
          700: '#1a6646',
          800: '#175139',
          900: '#144330',
          950: '#0a251b',
        },
        ink: {
          50: '#f7f8f7',
          100: '#eef0ee',
          200: '#dfe3e0',
          300: '#c3c9c5',
          400: '#9aa39d',
          500: '#727c76',
          600: '#565f59',
          700: '#3f4742',
          800: '#272d2a',
          850: '#1c211e',
          900: '#141815',
          950: '#0b0d0c',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(16,24,20,0.04), 0 4px 16px -4px rgba(16,24,20,0.08)',
        lift: '0 2px 4px rgba(16,24,20,0.05), 0 12px 32px -8px rgba(16,24,20,0.14)',
      },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'pop': { '0%': { transform: 'scale(0.96)', opacity: 0 }, '100%': { transform: 'scale(1)', opacity: 1 } },
      },
      animation: {
        'fade-up': 'fade-up 280ms cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop 200ms cubic-bezier(.2,.8,.2,1) both',
      },
    },
  },
  plugins: [],
};
