# Crimson Stream

The P389 music page. It plays the artist's own tracks from audio URLs, with cover art and track details.

## Files

- `music.json`: the artist profile and the track list. Each track has an `audioUrl`, a `cover` path and its details.
- `covers/tracks/`: one cover image for each track.
- `covers/avatar.jpg` and `covers/default-cover.jpg`: the artist image and the fallback cover.
- `studio.html`: the page source. Edit this file, never `index.html`.
- `index.html`: the listener page, generated from `studio.html` by the build.
- `tailwind.config.js` and `src/input.css`: the colours and the theme rules.
- `tools/`: the build scripts and the checks.

## Commands

- `npm run check`: checks the media data, the pages and the contrast.
- `npm run build`: writes `index.html`, the manifest and `dist/`.
- `npm run studio`: starts the local server and opens `studio.html`.
- `npm run css`: rebuilds `assets/tailwind.css`.
