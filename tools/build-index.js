// Write index.html (the listener page) from studio.html (the admin page).
// The two pages differ in one line: the flag that hides the admin parts.
// Never edit index.html by hand. Change studio.html, then run npm run build.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
// Two optional paths make the script testable with throwaway files.
const studioPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'studio.html');
const indexPath = process.argv[3] ? path.resolve(process.argv[3]) : path.join(root, 'index.html');

// Match the whole line only. The studio page also mentions the same text
// inside the export code, and that line must stay as it is.
const FLAG_LINE_ANY = /^[ \t]*const PUBLIC_LISTENER_ONLY = false;[ \t]*$/gm;
const FLAG_LINE_ONE = /^([ \t]*)const PUBLIC_LISTENER_ONLY = false;[ \t]*$/m;

const source = fs.readFileSync(studioPath, 'utf8');
const flagCount = (source.match(FLAG_LINE_ANY) || []).length;

if (flagCount !== 1) {
  console.error(`build-index: studio.html must hold exactly one flag line "const PUBLIC_LISTENER_ONLY = false;", found ${flagCount}.`);
  process.exit(1);
}

const listener = source.replace(FLAG_LINE_ONE, '$1const PUBLIC_LISTENER_ONLY = true;');
fs.writeFileSync(indexPath, listener);
console.log(`index.html: written from studio.html (${Math.round(listener.length / 1024)} KB)`);
