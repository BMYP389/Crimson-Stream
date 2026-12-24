// Measures the colour pairs the pages use and fails below the WCAG AA level.
// Body text needs 4.5:1 and large text needs 3:1. Colours come from
// tailwind.config.js, so a change there is measured here.
const path = require('path');

const root = path.resolve(__dirname, '..');
const config = require(path.join(root, 'tailwind.config.js'));
const colors = config.theme.extend.colors;
const light = colors.light;
const dark = colors.dark;
const slate = require(path.join(root, 'node_modules', 'tailwindcss', 'colors')).slate;

// Read "#rrggbb" or "rgba(r, g, b, a)". A see-through colour is laid over
// the colour behind it, so the result is the colour a visitor sees.
function parse(value, behind) {
  const text = String(value).trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (rgba) {
    const bits = rgba[1].split(',').map((v) => Number(v.trim()));
    const [r, g, b] = bits.slice(0, 3);
    const a = bits.length > 3 ? bits[3] : 1;
    if (a >= 1) return [r, g, b];
    const back = parse(behind, '#FFFFFF');
    return [0, 1, 2].map((i) => Math.round([r, g, b][i] * a + back[i] * (1 - a)));
  }
  throw new Error('cannot read colour: ' + value);
}

function luminance(rgb) {
  const lin = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function ratio(fg, bg) {
  const backRgb = parse(bg, '#FFFFFF');
  const a = luminance(parse(fg, bg));
  const b = luminance(backRgb);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

// The page turns text-slate-400 and text-slate-500 into these two colours in
// the light theme (src/input.css), so these are the colours a visitor sees.
const pairs = [
  ['light: body text on the page', light.text, light.page, 4.5],
  ['light: body text on a panel', light.text, light.panel, 4.5],
  ['light: muted text on a panel', light.muted, light.panel, 4.5],
  ['light: muted text on the page', light.muted, light.page, 4.5],
  ['light: muted text on a band', light.muted, light.band, 4.5],
  ['light: faint text on a panel', light.faint, light.panel, 4.5],
  ['light: faint text on a band', light.faint, light.band, 4.5],
  ['light: cobalt text on a panel', colors.cobalt[600], light.panel, 4.5],
  ['light: cobalt text on a tile', colors.cobalt[600], light.tile, 4.5],
  ['light: white text on a cobalt pill', '#FFFFFF', colors.cobalt[600], 4.5],
  ['light: player muted text on the bar', light.player.muted, light.player.bar, 4.5],
  ['light: player title on the bar', light.player.title, light.player.bar, 4.5],
  ['dark: body text on the page', dark.text, dark.page, 4.5],
  ['dark: body text on a panel', dark.text, dark.panel, 4.5],
  ['dark: slate-400 text on a panel', slate[400], dark.panel, 4.5],
  ['dark: slate-400 text on the page', slate[400], dark.page, 4.5],
  ['dark: cobalt-300 text on a panel', colors.cobalt[300], dark.panel, 4.5],
  ['dark: player muted text on a panel', dark.player.muted, dark.panel, 4.5],
  ['dark: player icon on a panel', dark.player.icon, dark.panel, 4.5],
  ['dark: white text on a cobalt-500 button', '#FFFFFF', colors.cobalt[500], 4.5]
];

let failed = 0;
let lowest = { name: '', value: 99 };
for (const [name, fg, bg, need] of pairs) {
  const value = ratio(fg, bg);
  if (value < lowest.value) lowest = { name, value };
  if (value < need) {
    failed += 1;
    console.error('contrast failed: ' + name + ' is ' + value.toFixed(2) + ':1, needs ' + need + ':1 (' + fg + ' on ' + bg + ')');
  }
}

if (lowest.value < 4.5) {
  console.log('contrast: lowest pair is ' + lowest.value.toFixed(2) + ':1 (' + lowest.name + ')');
} else {
  console.log('contrast: lowest pair is ' + lowest.value.toFixed(2) + ':1 (' + lowest.name + ')');
}

if (failed) {
  console.error('contrast: ' + failed + ' of ' + pairs.length + ' pairs are below AA');
  process.exit(1);
}
console.log('contrast: all ' + pairs.length + ' pairs meet AA');
