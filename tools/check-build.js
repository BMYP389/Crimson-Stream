// Checks the two page sources and the built site.
// Runs on its own at the end of "npm run build", so a mistake stops the build
// instead of reaching the live page.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const problems = [];

function ok(message) {
  console.log('check ok: ' + message);
}

function fail(message) {
  problems.push(message);
  console.error('check failed: ' + message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function count(text, regex) {
  return (text.match(regex) || []).length;
}

const FLAG_FALSE = /^[ \t]*const PUBLIC_LISTENER_ONLY = false;[ \t]*$/gm;
const FLAG_TRUE = /^[ \t]*const PUBLIC_LISTENER_ONLY = true;[ \t]*$/gm;
const FLAG_ONE = /^([ \t]*)const PUBLIC_LISTENER_ONLY = false;[ \t]*$/m;

// 1. One whole flag line in each page, and no other copy of it.
const studio = read('studio.html');
const index = read('index.html');

if (count(studio, FLAG_FALSE) === 1) ok('studio.html has one listener flag line set to false');
else fail('studio.html must hold exactly one flag line "const PUBLIC_LISTENER_ONLY = false;", found ' + count(studio, FLAG_FALSE));

if (count(index, FLAG_TRUE) === 1 && count(index, FLAG_FALSE) === 0) ok('index.html has one listener flag line set to true');
else fail('index.html must hold exactly one flag line "const PUBLIC_LISTENER_ONLY = true;", found ' + count(index, FLAG_TRUE));

// 2. index.html is the studio page with the flag flipped, nothing else.
const expected = studio.replace(FLAG_ONE, '$1const PUBLIC_LISTENER_ONLY = true;');
if (index === expected) ok('index.html matches studio.html');
else fail('index.html is out of date: run npm run build');

// 3. The admin parts list is readable and the built page keeps none of it.
const partsTag = /<script[^>]*\bid="adminParts"[^>]*>([\s\S]*?)<\/script>/i.exec(studio);
let parts = [];
if (!partsTag) fail('the adminParts list is missing from studio.html');
else {
  try {
    parts = JSON.parse(partsTag[1]);
  } catch (e) {
    fail('the adminParts list is not valid JSON');
  }
  if (!Array.isArray(parts) || parts.length === 0) fail('the adminParts list is empty');
  else ok('studio.html lists ' + parts.length + ' admin parts');
}

const distPath = path.join(root, 'dist', 'index.html');
if (!fs.existsSync(distPath)) {
  console.log('check: dist/index.html is not built, so the built site was not checked');
} else {
  const dist = fs.readFileSync(distPath, 'utf8');

  if (count(dist, FLAG_TRUE) === 1 && count(dist, FLAG_FALSE) === 0) ok('dist/index.html has the listener flag set to true');
  else fail('dist/index.html does not hold one flag line set to true');

  const left = parts.map((s) => s.split('#')[1]).filter((id) => dist.includes('id="' + id + '"'));
  if (left.length === 0) ok('dist/index.html holds none of the ' + parts.length + ' admin parts');
  else fail('admin parts left in dist/index.html: ' + left.join(', '));

  const views = [...dist.matchAll(/id="(view-[a-z0-9-]+)"/g)].map((m) => m[1]);
  const allowed = ['view-home', 'view-playlists'];
  const extra = views.filter((v) => !allowed.includes(v));
  if (extra.length === 0) ok('dist/index.html keeps only the listener views');
  else fail('unexpected views in dist/index.html: ' + extra.join(', '));

  // The published page must work without another site. A plain link such as
  // rel="canonical" only names a page, so it does not count.
  const loads = [...dist.matchAll(/<(script|link)\b([^>]*)>/gi)]
    .filter((m) => !/rel="(canonical|alternate|dns-prefetch)"/i.test(m[2]))
    .map((m) => /(?:src|href)="(https?:\/\/[^"]+)"/i.exec(m[2]))
    .filter(Boolean)
    .map((m) => m[1]);
  const external = loads;
  if (external.length === 0) ok('dist/index.html loads no script or stylesheet from another site');
  else fail('dist/index.html loads from another site: ' + external.join(', '));

  if (/<a[^>]*href="#tracksList"[^>]*>/.test(dist)) ok('dist/index.html has a skip link to the track list');
  else fail('dist/index.html has no skip link to the track list');

  if (dist.includes('id="srStatus"')) ok('dist/index.html has the spoken status line');
  else fail('dist/index.html has no spoken status line');

  if (dist.includes('data-lucide-lib')) ok('dist/index.html loads the local icon script');
  else fail('dist/index.html does not load the local icon script');

  const embedPath = path.join(root, 'dist', 'embed.html');
  if (fs.existsSync(embedPath)) {
    const embed = fs.readFileSync(embedPath, 'utf8');
    const embedLoads = [...embed.matchAll(/<(script|link)\b([^>]*)>/gi)]
      .filter((m) => !/rel="(canonical|alternate|dns-prefetch)"/i.test(m[2]))
      .map((m) => /(?:src|href)="(https?:\/\/[^"]+)"/i.exec(m[2]))
      .filter(Boolean)
      .map((m) => m[1]);
    if (embedLoads.length === 0) ok('dist/embed.html loads no file from another site');
    else fail('dist/embed.html loads from another site: ' + embedLoads.join(', '));
    if (embed.includes('./music.json')) ok('dist/embed.html reads the local catalog');
    else fail('dist/embed.html does not read music.json');
  } else {
    fail('dist/embed.html is missing');
  }

  let music = { tracks: [], playlists: [] };
  try {
    music = JSON.parse(read('music.json'));
  } catch (e) {
    fail('music.json is not valid JSON');
  }
  const musicTracks = Array.isArray(music.tracks) ? music.tracks : [];
  const musicPlaylists = Array.isArray(music.playlists) ? music.playlists : [];
  const pages = [
    ...musicTracks.map((t) => ({ rel: 'tracks/' + t.id + '.html', query: '?track=', id: t.id })),
    ...musicPlaylists.map((p) => ({ rel: 'playlists/' + p.id + '.html', query: '?playlist=', id: p.id }))
  ];
  const missingPages = [];
  const badPages = [];
  for (const page of pages) {
    const file = path.join(root, 'dist', page.rel);
    if (!fs.existsSync(file)) {
      missingPages.push(page.rel);
      continue;
    }
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('property="og:title"') || !text.includes('property="og:image"') || !text.includes('name="twitter:card"') || !text.includes(page.query)) {
      badPages.push(page.rel);
    }
  }
  if (missingPages.length === 0) ok('dist has ' + musicTracks.length + ' track share page(s) and ' + musicPlaylists.length + ' playlist share page(s)');
  else fail('share pages missing: ' + missingPages.join(', '));
  if (badPages.length === 0) ok('share pages have preview tags and open the listener page');
  else fail('share pages are incomplete: ' + badPages.join(', '));

  const placeholderUses = [];
  if (studio.includes('music.yourstudio.com')) placeholderUses.push('studio.html');
  if (dist.includes('music.yourstudio.com')) placeholderUses.push('dist/index.html');
  if (fs.existsSync(embedPath) && fs.readFileSync(embedPath, 'utf8').includes('music.yourstudio.com')) placeholderUses.push('dist/embed.html');
  if (placeholderUses.length === 0) ok('no example share address remains');
  else fail('example share address remains in: ' + placeholderUses.join(', '));
}

// 4. The files the page needs are in place.
const needed = [
  'assets/lucide.min.js',
  'assets/fonts/inter-latin.woff2',
  'assets/fonts/inter-latin-ext.woff2'
];
for (const rel of needed) {
  if (fs.existsSync(path.join(root, rel))) ok(rel + ' is present');
  else fail(rel + ' is missing');
}

// 5. The stylesheet carries the font faces.
const css = read('assets/tailwind.css');
if (/@font-face/.test(css) && /inter-latin/.test(css)) ok('assets/tailwind.css has the Inter font faces');
else fail('assets/tailwind.css has no Inter font face: run npm run css');

// 6. The install colours equal the page colour in the config.
const config = require(path.join(root, 'tailwind.config.js'));
const manifest = JSON.parse(read('manifest.webmanifest'));
const darkPage = String(config.theme.extend.colors.dark.page).toUpperCase();
for (const key of ['theme_color', 'background_color']) {
  if (String(manifest[key]).toUpperCase() === darkPage) ok('manifest ' + key + ' is ' + darkPage);
  else fail('manifest ' + key + ' is ' + manifest[key] + ', expected ' + darkPage);
}

if (problems.length) {
  console.error('\ncheck: ' + problems.length + ' problem(s) found');
  process.exit(1);
}
console.log('check: all checks passed');
