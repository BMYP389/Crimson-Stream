// Build static share pages for every published track and playlist.
// Chat apps read the page tags, then the browser opens the listener page.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');

function fail(message) {
  console.error('share pages failed: ' + message);
  process.exit(1);
}

// The listener page and preview pages share one site address: the canonical link.
function readSiteBase() {
  const studioPath = path.join(root, 'studio.html');
  if (!fs.existsSync(studioPath)) fail('studio.html is missing');
  const html = fs.readFileSync(studioPath, 'utf8');
  const link = /<link\b[^>]*\brel=["']canonical["'][^>]*>/i.exec(html);
  const href = link && /\bhref=["']([^"']+)["']/i.exec(link[0]);
  if (!href) fail('studio.html needs a canonical link with an href');
  let url;
  try {
    url = new URL(href[1]);
  } catch (err) {
    fail('studio.html canonical link is not a full address: ' + href[1]);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    fail('studio.html canonical link must start with http:// or https://');
  }
  url.search = '';
  url.hash = '';
  if (/\.html?$/i.test(url.pathname)) url.pathname = url.pathname.replace(/[^/]*$/, '');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.origin + url.pathname;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeFileName(id, kind) {
  const name = String(id || '');
  if (!name || /[\\/]/.test(name) || name === '.' || name === '..') {
    fail(kind + ' id cannot be used in a share link: ' + name);
  }
  return name;
}

function encodedPath(value) {
  return String(value || '').replace(/^\.?\//, '').split('/').map(encodeURIComponent).join('/');
}

function imageFor(siteBase, cover, alt) {
  const value = String(cover || '').trim();
  let rel = value.replace(/^\.?\//, '');
  if (!rel || /^data:/i.test(rel) || /^preset:/i.test(rel)) rel = 'og-image.jpg';
  const ext = path.extname(rel).toLowerCase();
  const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return { url: siteBase + encodedPath(rel), type: type, alt: alt };
}

function sharePage(options) {
  const title = escapeHtml(options.title);
  const description = escapeHtml(options.description);
  const image = options.image;
  const shareUrl = options.shareUrl;
  const listenerPath = options.listenerPath;
  const linkLabel = options.kind === 'playlist' ? 'Open playlist in the player' : 'Open track in the player';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${shareUrl}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Crimson Stream">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${shareUrl}">
  <meta property="og:image" content="${image.url}">
  <meta property="og:image:type" content="${image.type}">
  <meta property="og:image:alt" content="${escapeHtml(image.alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${image.url}">
  <meta name="twitter:image:alt" content="${escapeHtml(image.alt)}">
  <script>location.replace(${JSON.stringify(listenerPath)});</script>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: #090507;
      color: #F8F1F3;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      text-align: center;
    }
    main { max-width: 30rem; }
    .brand { margin: 0 0 12px; color: #FB7185; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    h1 { margin: 0; font-size: 1.35rem; line-height: 1.25; }
    p { margin: 10px 0 18px; color: #D6B3BC; font-size: 0.9rem; line-height: 1.5; }
    a { display: inline-block; padding: 10px 18px; border-radius: 999px; background: #BE123C; color: #fff; font-size: 0.875rem; font-weight: 600; text-decoration: none; }
    a:hover { background: #D81E45; }
  </style>
</head>
<body>
  <main>
    <p class="brand">Crimson Stream</p>
    <h1>${title}</h1>
    <p>${description}</p>
    <a href="${listenerPath}">${linkLabel}</a>
  </main>
</body>
</html>
`;
}

function main() {
  if (!fs.existsSync(dist)) fail('the dist folder is missing: run build-dist first');

  let music;
  try {
    music = JSON.parse(fs.readFileSync(path.join(root, 'music.json'), 'utf8'));
  } catch (err) {
    fail('music.json is not valid JSON');
  }

  const siteBase = readSiteBase();
  const artist = (music.artist && music.artist.name) || 'P389';
  const tracks = Array.isArray(music.tracks) ? music.tracks : [];
  const playlists = Array.isArray(music.playlists) ? music.playlists : [];
  const trackById = new Map();
  const tracksDir = path.join(dist, 'tracks');
  const playlistsDir = path.join(dist, 'playlists');
  fs.mkdirSync(tracksDir, { recursive: true });
  fs.mkdirSync(playlistsDir, { recursive: true });

  const trackIds = [];
  for (const track of tracks) {
    const id = safeFileName(track && track.id, 'track');
    if (trackIds.includes(id)) fail('a track id is used more than once: ' + id);
    trackIds.push(id);
    trackById.set(id, track);
    const title = (track.title || 'Track') + ' — ' + artist;
    const album = track.album ? ' from "' + track.album + '"' : '';
    const description = 'Listen to "' + (track.title || 'this track') + '"' + album + ' by ' + artist + ' on Crimson Stream.';
    const page = sharePage({
      kind: 'track',
      title: title,
      description: description,
      shareUrl: siteBase + 'tracks/' + encodeURIComponent(id) + '.html',
      listenerPath: '../?track=' + encodeURIComponent(id),
      image: imageFor(siteBase, track.cover, (track.title || 'Track') + ' cover art')
    });
    fs.writeFileSync(path.join(tracksDir, id + '.html'), page);
  }
  fs.writeFileSync(path.join(tracksDir, 'share-pages.json'), JSON.stringify({ ids: trackIds }, null, 2) + '\n');

  const playlistIds = [];
  for (const playlist of playlists) {
    const id = safeFileName(playlist && playlist.id, 'playlist');
    if (playlistIds.includes(id)) fail('a playlist id is used more than once: ' + id);
    playlistIds.push(id);
    const name = String(playlist.name || 'Playlist').trim() || 'Playlist';
    const listTracks = (Array.isArray(playlist.trackIds) ? playlist.trackIds : [])
      .map((trackId) => trackById.get(String(trackId)))
      .filter(Boolean);
    const count = listTracks.length;
    const cover = listTracks[0] && listTracks[0].cover ? listTracks[0].cover : 'og-image.jpg';
    const custom = typeof playlist.description === 'string' ? playlist.description.trim() : '';
    const countText = count + ' track' + (count === 1 ? '' : 's');
    const description = custom
      ? custom + ' — ' + countText + ' by ' + artist + ' on Crimson Stream.'
      : 'Listen to the playlist "' + name + '" by ' + artist + ' on Crimson Stream. ' + countText + '.';
    const page = sharePage({
      kind: 'playlist',
      title: name + ' — ' + artist,
      description: description,
      shareUrl: siteBase + 'playlists/' + encodeURIComponent(id) + '.html',
      listenerPath: '../?playlist=' + encodeURIComponent(id),
      image: imageFor(siteBase, cover, name + ' playlist cover art')
    });
    fs.writeFileSync(path.join(playlistsDir, id + '.html'), page);
  }

  console.log('share pages written: ' + trackIds.length + ' track(s), ' + playlistIds.length + ' playlist(s)');
}

main();
