// Builds the public site into dist/.
// The page comes from studio.html with the admin parts removed, so the
// published file holds no admin views, buttons or code.
// The list of parts lives in the page itself (#adminParts), so the browser
// export and this build always strip the same things.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');

// The only views a listener page may keep.
const LISTENER_VIEWS = ['view-home', 'view-various', 'view-submit', 'view-playlists'];

function fail(message) {
  console.error('build failed: ' + message);
  process.exit(1);
}

// Read the shared list of admin selectors from the page.
function readAdminParts(html) {
  const found = /<script[^>]*\bid="adminParts"[^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!found) fail('the adminParts list is missing from studio.html');
  let list;
  try {
    list = JSON.parse(found[1]);
  } catch (e) {
    fail('the adminParts list is not valid JSON');
  }
  if (!Array.isArray(list) || list.length === 0) fail('the adminParts list is empty');
  return list;
}

// Remove one element and its content. Selectors are "#id" or "tag#id".
function removePart(html, selector) {
  const parsed = /^([a-z0-9]*)#([\w-]+)$/i.exec(selector);
  if (!parsed) fail('bad selector in the adminParts list: ' + selector);
  const tag = parsed[1];
  const id = parsed[2];
  const open = tag
    ? new RegExp('<' + tag + '\\b[^>]*\\bid="' + id + '"[^>]*>', 'i')
    : new RegExp('<([a-z][a-z0-9-]*)\\b[^>]*\\bid="' + id + '"[^>]*>', 'i');
  const found = open.exec(html);
  if (!found) fail('admin part not found in studio.html: ' + selector);
  const tagName = tag || found[1];
  const token = new RegExp('<' + tagName + '\\b|</' + tagName + '\\s*>', 'gi');
  token.lastIndex = found.index;
  let depth = 0;
  let hit;
  while ((hit = token.exec(html))) {
    depth += hit[0][1] === '/' ? -1 : 1;
    if (depth === 0) {
      return html.slice(0, found.index) + html.slice(hit.index + hit[0].length);
    }
  }
  fail('no closing tag for ' + selector);
}

// Drop HTML comments, but keep everything inside <script> unchanged.
function stripComments(html) {
  let out = '';
  let i = 0;
  for (;;) {
    const start = html.indexOf('<script', i);
    if (start === -1) return out + html.slice(i).replace(/<!--[\s\S]*?-->/g, '');
    out += html.slice(i, start).replace(/<!--[\s\S]*?-->/g, '');
    const end = html.indexOf('</script>', start);
    if (end === -1) return out + html.slice(start);
    out += html.slice(start, end + 9);
    i = end + 9;
  }
}

const COPIES = [
  'favicon.png',
  'og-image.jpg',
  'robots.txt',
  'sitemap.xml',
  '404.html',
  'manifest.webmanifest',
  'sw.js',
  'music.json',
  'tracks/share-pages.json',
  'assets',
  'covers'
];

const source = path.join(root, 'studio.html');
if (!fs.existsSync(source)) fail('studio.html is missing');
if (!fs.existsSync(path.join(root, 'assets', 'tailwind.css'))) fail('assets/tailwind.css is missing');

let html = fs.readFileSync(source, 'utf8');

const parts = readAdminParts(html);
const flag = 'const PUBLIC_LISTENER_ONLY = false;';
if (!html.includes(flag)) fail('the listener flag is not false in studio.html');

html = html.replace(flag, 'const PUBLIC_LISTENER_ONLY = true;');
html = stripComments(html);
for (const selector of parts) html = removePart(html, selector);
html = html.replace(/\n{3,}/g, '\n\n');

const left = parts
  .map(selector => selector.split('#')[1])
  .filter(id => html.includes('id="' + id + '"'));
if (left.length) fail('admin parts left in the page: ' + left.join(', '));

const views = [...html.matchAll(/id="(view-[a-z0-9-]+)"/g)].map(m => m[1]);
const extraViews = views.filter(view => !LISTENER_VIEWS.includes(view));
if (extraViews.length) fail('a view is not in the strip list: ' + extraViews.join(', '));

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);

for (const name of COPIES) {
  const from = path.join(root, name);
  if (!fs.existsSync(from)) fail('missing file to copy: ' + name);
  fs.cpSync(from, path.join(dist, name), { recursive: true });
}

const size = (fs.statSync(path.join(dist, 'index.html')).size / 1024).toFixed(0);
console.log('dist/index.html written: ' + size + ' KB');
console.log('admin parts removed: ' + parts.length + ' (from the shared list)');
console.log('copied: ' + COPIES.join(', '));
