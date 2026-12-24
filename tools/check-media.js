// Checks music.json and the cover files in this project.
// Run it with "npm run check". A problem stops the check with exit code 1.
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

function isText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

const musicPath = path.join(root, 'music.json');
let music;
try {
  music = JSON.parse(fs.readFileSync(musicPath, 'utf8'));
  ok('music.json is valid JSON');
} catch (e) {
  fail('music.json is missing or not valid JSON: ' + e.message);
}

let tracks = [];
if (music) {
  if (music.artist && isText(music.artist.name) && isText(music.artist.bio)) {
    ok('artist has a name and a bio');
  } else {
    fail('artist needs a name and a bio');
  }

  if (Array.isArray(music.tracks) && music.tracks.length > 0) {
    tracks = music.tracks;
    ok('music.json holds ' + tracks.length + ' tracks');
  } else {
    fail('music.json has no tracks');
  }
}

const seenIds = new Set();
for (const track of tracks) {
  const name = isText(track.id) ? track.id : '(no id)';
  const bad = [];

  if (!isText(track.id)) bad.push('id is missing');
  else if (seenIds.has(track.id)) bad.push('id is used more than once');
  else seenIds.add(track.id);

  if (!isText(track.title)) bad.push('title is missing');
  if (!isText(track.album)) bad.push('album is missing');
  if (!isText(track.genre)) bad.push('genre is missing');

  if (typeof track.duration !== 'number' || !Number.isFinite(track.duration) || track.duration <= 0) {
    bad.push('duration must be a number of seconds above 0');
  }

  if (!isText(track.cover)) {
    bad.push('cover path is missing');
  } else if (!fs.existsSync(path.join(root, track.cover))) {
    bad.push('cover file not found: ' + track.cover);
  }

  if (track.audioType !== 'url') bad.push('audioType must be "url"');

  if (!isText(track.audioUrl)) {
    bad.push('audioUrl is missing');
  } else {
    try {
      const url = new URL(track.audioUrl);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') bad.push('audioUrl must start with http or https');
    } catch (e) {
      bad.push('audioUrl is not a valid link');
    }
  }

  if (bad.length > 0) fail(name + ': ' + bad.join('; '));
}

if (tracks.length > 0 && problems.length === 0) {
  ok('every track has metadata, an audio URL and a cover file');
}

if (problems.length > 0) {
  console.error('check: ' + problems.length + ' problem(s) found');
  process.exit(1);
}
console.log('check: all checks passed');
