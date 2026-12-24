# Crimson Stream

The P389 music page. It plays the artist's own tracks from audio URLs, with cover art and track details.

## Files

- `music.json`: the artist profile and the track list. Each track has an `audioUrl`, a `cover` path and its details.
- `covers/tracks/`: one cover image for each track.
- `covers/avatar.jpg` and `covers/default-cover.jpg`: the artist image and the fallback cover.
- `tools/check-media.js`: checks the data and the cover files.

## Check

Run `npm run check`. It fails if a track has no title, album, genre, duration, audio URL or cover file.
