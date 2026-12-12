// Usage: node tools/bump-version.js <patch|minor|MAJOR.MINOR.PATCH>   e.g. node tools/bump-version.js patch, or node tools/bump-version.js 0.53.0
// Semantic Versioning 2.0.0 (semver.org): MAJOR.MINOR.PATCH, plain numbers with no zero padding (0.53.0, 0.53.1, 0.54.0).
// The site is not public yet, so the major stays 0 (initial development: anything may change). Only the owner moves it: when the site is called ready, give the full version (1.0.0).
//   minor  something a reader can use or notice: a redesign, a feature, a map, a batch of new cards (the patch goes back to 0)
//   patch  a correction or an addition to what is already there: sources, text, data fixes, small design changes (one more than before)
// Each version also gets a section in CHANGELOG.md (Keep a Changelog 1.1.0, keepachangelog.com).
// Rewrites the ?v= suffix on the stylesheet and every script in tools/map-shell.html (build-static.js copies it to every map's page) (build-static.js writes the version into every page, the home page included); app.js shows it in the footer.
const fs = require('fs');
const FORMAT = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/; // no leading zeros, as SemVer requires
const LEGACY = /^\d+\.\d+\.\d+$/; // the old zero-padded form (0.52.100) can still be read as the starting point
const files = ['tools/map-shell.html']; // every page, the home page included, is built from the shell
const file = files[0];
const html = fs.readFileSync(file, 'utf8');
const current = (html.match(/styles\.css\?v=([\d.]+)/) || [])[1] || '';
const arg = process.argv[2] || '';
let version = arg;
if (arg === 'major') { console.error('The site is not public yet, so the major stays 0. Give the full version (1.0.0) only when the owner says it is ready.'); process.exit(1); }
if (['minor', 'patch'].includes(arg)) {
  if (!LEGACY.test(current)) { console.error(`The current version (${current || 'none'}) is not MAJOR.MINOR.PATCH, so give the next one in full, such as 0.53.0.`); process.exit(1); }
  const [maj, min, pat] = current.split('.').map(Number);
  version = (arg === 'minor' ? [maj, min + 1, 0] : [maj, min, pat + 1]).join('.');
}
if (!FORMAT.test(version)) { console.error(`Give minor, patch or a version like 0.53.0 (now at ${current}).`); process.exit(1); }
if (html.replace(/([\w-]+\.(?:css|js)\?v=)[\d.]+/g, '$1' + version) === html) { console.error(`No ?v= suffixes changed (already at ${version}?)`); process.exit(1); }
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, text.replace(/([\w-]+\.(?:css|js)\?v=)[\d.]+/g, '$1' + version));
}
console.log(`${files.join(' and ')} now at v${version} (was ${current})`);
