// Usage: node bump-version.js <major|minor|patch|#.##.###>   e.g. node bump-version.js patch, or node bump-version.js 2.00.000
// A version has three parts: one digit for the major, two for the minor, three for the patch, always zero-padded (2.00.000, 2.01.007, 2.14.120).
//   major  a redesign or a change to how the whole site works (the minor and patch go back to zero)
//   minor  something new a reader can use: a feature, a map, a batch of new cards (the patch goes back to zero)
//   patch  a correction or an addition to what is already there: sources, text, data fixes, small design changes
// Rewrites the ?v= suffix on the stylesheet and every script in index.html (build-static.js copies it to the other pages); app.js shows it in the footer.
const fs = require('fs');
const FORMAT = /^\d\.\d{2}\.\d{3}$/;
const pad = ([maj, min, pat]) => `${maj}.${String(min).padStart(2, '0')}.${String(pat).padStart(3, '0')}`;
const file = 'index.html';
const html = fs.readFileSync(file, 'utf8');
const current = (html.match(/styles\.css\?v=([\d.]+)/) || [])[1] || '';
const arg = process.argv[2] || '';
let version = arg;
if (['major', 'minor', 'patch'].includes(arg)) {
  if (!FORMAT.test(current)) { console.error(`The current version (${current || 'none'}) is not in the #.##.### form, so give the next one in full, such as 2.00.000.`); process.exit(1); }
  const [maj, min, pat] = current.split('.').map(Number);
  const next = { major: [maj + 1, 0, 0], minor: [maj, min + 1, 0], patch: [maj, min, pat + 1] }[arg];
  if (next[0] > 9) { console.error('The major is one digit and is already 9.'); process.exit(1); }
  if (next[1] > 99) { console.error('The minor is two digits and is already 99: bump the major.'); process.exit(1); }
  if (next[2] > 999) { console.error('The patch is three digits and is already 999: bump the minor.'); process.exit(1); }
  version = pad(next);
}
if (!FORMAT.test(version)) { console.error(`Give major, minor, patch or a version like 2.00.000 (now at ${current}).`); process.exit(1); }
const updated = html.replace(/([\w-]+\.(?:css|js)\?v=)[\d.]+/g, '$1' + version);
if (updated === html) { console.error(`No ?v= suffixes changed (already at ${version}?)`); process.exit(1); }
fs.writeFileSync(file, updated);
console.log(`index.html now at v${version} (was ${current})`);
