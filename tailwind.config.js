/** @type {import('tailwindcss').Config} */

// Light theme colours. This object is the single source for both pages.
// The rules that use them live in src/input.css and build into
// assets/tailwind.css, which both pages link.
const light = {
  page: '#F4EDEF',
  panel: '#FCF8F9',
  field: '#EFE4E7',
  band: '#F1E7EA',
  line: '#DCC6CC',
  chip: '#E7D5DA',
  hover: '#F6E8EC',
  current: '#F9DDE3',
  currentHover: '#F5CEDA',
  navHover: '#F3E6EA',
  navPressed: '#EBD8DE',
  navActive: '#F9D9E1',
  tile: '#FBE3E9',
  text: '#1B1013',
  muted: '#5C4650',
  faint: '#6B5460',
  header: 'rgba(252, 248, 249, 0.88)',
  ring: 'rgba(120, 20, 50, 0.10)',
  shade: 'rgba(120, 20, 50, 0.08)',
  player: {
    bar: 'rgba(252, 248, 249, 0.96)',
    border: 'rgba(120, 20, 50, 0.14)',
    shadow: '0 -4px 24px rgba(120, 20, 50, 0.10)',
    title: '#1B1013',
    muted: '#6B5460',
    icon: '#6A4E59',
    track: '#E6D3D9',
    accent: '#BE123C'
  }
};

// Dark theme colours, in the same shape as the light ones above.
// Crimson neon: near-black warm base with deep crimson accents.
const dark = {
  page: '#090507',
  panel: '#140B0F',
  raised: '#1E1015',
  raisedHover: '#2A151C',
  line: 'rgba(255, 190, 200, 0.12)',
  lineStrong: '#3A1F27',
  text: '#F8F1F3',
  fieldText: '#FFF7F8',
  player: {
    bar: 'rgba(13, 6, 9, 0.82)',
    border: 'rgba(244, 63, 94, 0.28)',
    shadow: '0 -6px 32px rgba(0, 0, 0, 0.60)',
    title: '#FFF1F3',
    muted: '#D6B3BC',
    icon: '#F0C8D1',
    track: '#3B1D26',
    accent: '#FB7185',
    scroll: '#7F1D35'
  }
};

module.exports = {
  darkMode: 'class',
  content: ['./index.html', './studio.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Bebas Neue"', 'Inter', 'system-ui', 'sans-serif']
      },
      colors: {
        // Crimson accents. The name stays "cobalt" because every page class
        // already uses it; the values are the crimson neon look.
        cobalt: {
          50: '#FFF1F3',
          100: '#FFE0E6',
          200: '#FFC2CC',
          300: '#FF8FA3',
          400: '#FB5A76',
          500: '#D81E45',
          600: '#BE123C',
          700: '#9F0F33',
          800: '#7F0D2A',
          900: '#4A0C1A',
          950: '#2A060F'
        },
        // One cool accent, kept for the play buttons so they stand out.
        cool: {
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#2563EB',
          600: '#1D4ED8',
          700: '#1E40AF'
        },
        light,
        dark
      }
    }
  }
};
