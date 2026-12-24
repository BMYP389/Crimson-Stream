/** @type {import('tailwindcss').Config} */

// Light theme colours. This object is the single source for both pages.
// The rules that use them live in src/input.css and build into
// assets/tailwind.css, which both pages link.
const light = {
  page: '#E4E7EC',
  panel: '#F3F4F6',
  field: '#DDE1E7',
  band: '#E8EBF0',
  line: '#C9D0DA',
  chip: '#D6DBE2',
  hover: '#E8EBF0',
  current: '#DAE0E8',
  currentHover: '#D2D9E3',
  navHover: '#E2E6ED',
  navPressed: '#D5DCE5',
  navActive: '#DFE9F8',
  tile: '#E2ECFA',
  text: '#15181D',
  muted: '#4E5765',
  faint: '#5B6573',
  header: 'rgba(243, 244, 246, 0.88)',
  ring: 'rgba(15, 23, 42, 0.07)',
  shade: 'rgba(15, 23, 42, 0.05)',
  player: {
    bar: 'rgba(243, 244, 246, 0.96)',
    border: 'rgba(15, 23, 42, 0.10)',
    shadow: '0 -4px 24px rgba(15, 23, 42, 0.08)',
    title: '#0F172A',
    muted: '#5B6573',
    icon: '#475569',
    track: '#CBD5E1',
    accent: '#0047AB'
  }
};

// Dark theme colours, in the same shape as the light ones above.
const dark = {
  page: '#0B0B0F',
  panel: '#141418',
  raised: '#1B1B20',
  raisedHover: '#26262E',
  line: 'rgba(255, 255, 255, 0.10)',
  lineStrong: '#33333C',
  text: '#F5F5F7',
  fieldText: '#F8FAFC',
  player: {
    bar: 'rgba(20, 20, 24, 0.92)',
    border: 'rgba(255, 255, 255, 0.08)',
    shadow: '0 -4px 28px rgba(0, 0, 0, 0.45)',
    title: '#F1F5F9',
    muted: '#94A3B8',
    icon: '#CBD5E1',
    track: '#1E293B',
    accent: '#3B82F6',
    scroll: '#1E3A8A'
  }
};

module.exports = {
  darkMode: 'class',
  content: ['./index.html', './studio.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif']
      },
      colors: {
        cobalt: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#2563EB',
          600: '#0047AB',
          700: '#003580',
          800: '#00265C',
          900: '#00183D'
        },
        light,
        dark
      }
    }
  }
};
