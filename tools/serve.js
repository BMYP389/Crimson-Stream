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
