// Write the install colours in manifest.webmanifest from tailwind.config.js.
// The page colours live in that config only, so the manifest cannot drift.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const configPath = path.join(root, 'tailwind.config.js');
const manifestPath = path.join(root, 'manifest.webmanifest');

const config = require(configPath);
const colors = config && config.theme && config.theme.extend && config.theme.extend.colors;
const page = colors && colors.dark && colors.dark.page;

if (!page || !/^#[0-9a-f]{6}$/i.test(page)) {
  console.error('build-manifest: tailwind.config.js has no valid dark.page colour.');
  process.exit(1);
}

const before = fs.readFileSync(manifestPath, 'utf8');
let manifest;
try {
  manifest = JSON.parse(before);
} catch (err) {
  console.error('build-manifest: manifest.webmanifest is not valid JSON.');
  process.exit(1);
}

const next = { ...manifest, background_color: page, theme_color: page };
const text = JSON.stringify(next, null, 2) + '\n';

if (text === before) {
  console.log(`manifest.webmanifest: colours already ${page}`);
} else {
  fs.writeFileSync(manifestPath, text);
  console.log(`manifest.webmanifest: theme_color and background_color set to ${page}`);
}
