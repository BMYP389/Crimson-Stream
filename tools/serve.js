// Small static server for the admin studio page. No dependencies.
// Usage: npm run studio
// Stop: Ctrl+C. Set PORT to change the port, set NO_OPEN=1 to skip the browser.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BACKUP_DIR = path.join(ROOT, 'backups');
const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const MAX_PUBLISH_BYTES = 20 * 1024 * 1024;
const KEEP_BACKUPS = 20;
const WANTED_PORT = Number(process.env.PORT);
const START_PORT = Number.isInteger(WANTED_PORT) && WANTED_PORT > 0 ? WANTED_PORT : 4321;
const OPEN_BROWSER = process.env.NO_OPEN !== '1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

function send(res, status, filePath) {
  res.writeHead(status, {
    'Content-Type': TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  res.end(fs.readFileSync(filePath));
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

// Only the page on this machine may write a backup.
function isLocalCaller(req) {
  const host = String(req.headers.host || '');
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return false;
  const origin = req.headers.origin || req.headers.referer || '';
  if (!origin) return true; // A tool such as curl sends no origin.
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(origin);
}

function pruneBackups() {
  const files = fs.readdirSync(BACKUP_DIR).filter((name) => /^cobaltstream-backup-.*\.json$/.test(name)).sort();
  for (const old of files.slice(0, Math.max(0, files.length - KEEP_BACKUPS))) {
    try {
      fs.unlinkSync(path.join(BACKUP_DIR, old));
    } catch {
      // A file that cannot be removed is not worth failing the backup over.
    }
  }
}

function saveBackup(req, res) {
  if (!isLocalCaller(req)) return json(res, 403, { ok: false, error: 'this address may not write backups' });
  const chunks = [];
  let size = 0;
  let tooBig = false;
  req.on('data', (chunk) => {
    if (tooBig) return; // Drop the rest, but still answer the page.
    size += chunk.length;
    if (size > MAX_BACKUP_BYTES) {
      tooBig = true;
      chunks.length = 0;
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (tooBig) return json(res, 413, { ok: false, error: 'the backup is larger than 25 MB' });
    let data;
    try {
      data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return json(res, 400, { ok: false, error: 'the body is not JSON' });
    }
    try {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      const stamp = new Date().toISOString().slice(0, 23).replace('T', '_').replace(/[:.]/g, '-');
      const name = `cobaltstream-backup-${stamp}.json`;
      const file = path.join(BACKUP_DIR, name);
      const text = JSON.stringify(data, null, 2);
      fs.writeFileSync(file, text);
      fs.writeFileSync(path.join(BACKUP_DIR, 'latest.json'), text);
      pruneBackups();
      json(res, 200, { ok: true, file: `backups/${name}`, bytes: Buffer.byteLength(text) });
    } catch (err) {
      console.error('backup failed:', err.message);
      json(res, 500, { ok: false, error: 'the file could not be written' });
    }
  });
}

// Publish from the studio: write music.json and any new cover images into the
// project folder, so the artist can push them with GitHub Desktop.
const COVER_PATH = /^covers\/(?:tracks\/)?[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)$/;

function isText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function savePublish(req, res) {
  if (!isLocalCaller(req)) return json(res, 403, { ok: false, error: 'this address may not write site files' });
  const chunks = [];
  let size = 0;
  let tooBig = false;
  req.on('data', (chunk) => {
    if (tooBig) return;
    size += chunk.length;
    if (size > MAX_PUBLISH_BYTES) {
      tooBig = true;
      chunks.length = 0;
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (tooBig) return json(res, 413, { ok: false, error: 'the publish data is larger than 20 MB' });
    let data;
    try {
      data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return json(res, 400, { ok: false, error: 'the body is not JSON' });
    }
    const music = data && data.music;
    if (!music || !music.artist || !isText(music.artist.name) || !isText(music.artist.bio)) {
      return json(res, 400, { ok: false, error: 'music needs an artist name and bio' });
    }
    if (!Array.isArray(music.tracks) || music.tracks.length === 0) {
      return json(res, 400, { ok: false, error: 'music needs at least one track' });
    }
    const ids = new Set();
    for (const track of music.tracks) {
      if (!track || !isText(track.id) || !isText(track.title) || !isText(track.album) || !isText(track.genre)) {
        return json(res, 400, { ok: false, error: 'a track is missing its id, title, album or genre' });
      }
      if (ids.has(track.id)) return json(res, 400, { ok: false, error: 'a track id is used more than once: ' + track.id });
      ids.add(track.id);
      if (typeof track.duration !== 'number' || !Number.isFinite(track.duration) || track.duration <= 0) {
        return json(res, 400, { ok: false, error: 'track ' + track.id + ' needs a duration above 0' });
      }
      if (track.audioType !== 'url' || !isText(track.audioUrl) || !/^https?:\/\//.test(track.audioUrl)) {
        return json(res, 400, { ok: false, error: 'track ' + track.id + ' needs a public http(s) audio URL' });
      }
      if (!isText(track.cover) || !COVER_PATH.test(track.cover)) {
        return json(res, 400, { ok: false, error: 'track ' + track.id + ' needs a cover path under covers/' });
      }
    }
    if (music.playlists !== undefined && !Array.isArray(music.playlists)) {
      return json(res, 400, { ok: false, error: 'music playlists must be a list' });
    }
    const playlistIds = new Set();
    const cleanPlaylists = [];
    for (const playlist of Array.isArray(music.playlists) ? music.playlists : []) {
      if (!playlist || !isText(playlist.id) || !isText(playlist.name)) {
        return json(res, 400, { ok: false, error: 'a playlist is missing its id or name' });
      }
      if (playlistIds.has(playlist.id)) return json(res, 400, { ok: false, error: 'a playlist id is used more than once: ' + playlist.id });
      playlistIds.add(playlist.id);
      cleanPlaylists.push({
        id: playlist.id.trim(),
        name: playlist.name.trim(),
        description: typeof playlist.description === 'string' ? playlist.description.trim() : '',
        trackIds: Array.isArray(playlist.trackIds)
          ? playlist.trackIds.filter((id) => typeof id === 'string' && ids.has(id))
          : []
      });
    }
    const pending = new Map();
    for (const cover of Array.isArray(data.covers) ? data.covers : []) {
      if (!cover || !COVER_PATH.test(cover.path || '')) {
        return json(res, 400, { ok: false, error: 'a cover path is not allowed' });
      }
      const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(cover.dataUrl || ''));
      if (!match) return json(res, 400, { ok: false, error: 'a cover image is not a valid picture' });
      const bytes = Buffer.from(match[2], 'base64');
      if (bytes.length === 0 || bytes.length > 6 * 1024 * 1024) {
        return json(res, 400, { ok: false, error: 'a cover image is empty or larger than 6 MB' });
      }
      pending.set(cover.path, bytes);
    }
    for (const track of music.tracks) {
      if (!pending.has(track.cover) && !fs.existsSync(path.join(ROOT, track.cover))) {
        return json(res, 400, { ok: false, error: 'cover file not found and not uploaded: ' + track.cover });
      }
    }
    try {
      const written = [];
      for (const [rel, bytes] of pending) {
        const file = path.resolve(ROOT, rel);
        if (!file.startsWith(ROOT + path.sep)) return json(res, 400, { ok: false, error: 'bad cover path' });
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, bytes);
        written.push(rel);
      }
      const clean = {
        artist: { name: music.artist.name.trim(), bio: music.artist.bio.trim() },
        tracks: music.tracks.map((t) => ({
          id: t.id,
          title: t.title,
          album: t.album,
          genre: t.genre,
          duration: Math.round(t.duration),
          cover: t.cover,
          audioType: 'url',
          audioUrl: t.audioUrl
        })),
        playlists: cleanPlaylists
      };
      fs.writeFileSync(path.join(ROOT, 'music.json'), JSON.stringify(clean, null, 2) + '\n');
      json(res, 200, { ok: true, file: 'music.json', tracks: clean.tracks.length, covers: written });
    } catch (err) {
      console.error('publish failed:', err.message);
      json(res, 500, { ok: false, error: 'the files could not be written' });
    }
  });
}

function notFound(res) {
  const page = path.join(ROOT, '404.html');
  if (fs.existsSync(page)) return send(res, 404, page);
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

function resolveFile(pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return null; // Bad percent-encoding: treat it as a missing page.
  }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, '.' + rel);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null;
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return null;
  return file;
}

function openBrowser(target) {
  const cmd =
    process.platform === 'win32'
      ? { file: 'cmd', args: ['/c', 'start', '', target] }
      : process.platform === 'darwin'
        ? { file: 'open', args: [target] }
        : { file: 'xdg-open', args: [target] };
  try {
    const child = spawn(cmd.file, cmd.args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
  } catch {
    // The address is printed below, so a missing browser command is not fatal.
  }
}

function listen(port, triesLeft) {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    if (pathname === '/__backup') {
      if (req.method !== 'POST') {
        res.writeHead(405, { Allow: 'POST' });
        return res.end();
      }
      return saveBackup(req, res);
    }
    if (pathname === '/__publish') {
      if (req.method !== 'POST') {
        res.writeHead(405, { Allow: 'POST' });
        return res.end();
      }
      return savePublish(req, res);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD, POST' });
      return res.end();
    }
    const file = resolveFile(pathname);
    if (!file) return notFound(res);
    try {
      send(res, 200, file);
    } catch (err) {
      console.error('read failed:', file, err.message);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Read failed');
    }
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && triesLeft > 0) {
      return listen(port + 1, triesLeft - 1);
    }
    console.error('server error:', err.message);
    process.exit(1);
  });

  server.listen(port, '127.0.0.1', () => {
    const address = `http://127.0.0.1:${server.address().port}/studio.html`;
    console.log('');
    console.log('Crimson Stream studio is running.');
    console.log(`  Open: ${address}`);
    console.log('  Stop: Ctrl+C');
    console.log('');
    if (OPEN_BROWSER) openBrowser(address);
  });
}

listen(START_PORT, 10);
