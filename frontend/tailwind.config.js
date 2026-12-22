/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: {
          light: '#F8FAFC',
          dark: '#09090B',
        },
        panel: {
          light: '#FFFFFF',
          dark: '#111114',
        },
        hairline: {
          light: '#E2E8F0',
          dark: '#27272A',
        },
        brand: {
          DEFAULT: '#3B82F6',
          hover: '#2563EB',
        },
      },
    },
  },
  plugins: [],
};
