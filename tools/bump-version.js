// Usage: node tools/bump-version.js <minor|patch|#.##.###>   e.g. node tools/bump-version.js patch, or node tools/bump-version.js 0.40.000
// A version has three parts: one digit for the major, two for the minor, three for the patch, always zero-padded (0.40.000, 0.41.007).
// The site is not public yet, so the major stays 0. Only the owner moves it: when the site is called ready, give the full version (1.00.000).
//   minor  something a reader can use or notice: a redesign, a feature, a map, a batch of new cards (the patch goes back to zero)
//   patch  a correction or an addition to what is already there: sources, text, data fixes, small design changes. It jumps to the next hundred (0.50.006, then 0.50.100, then 0.50.200 and so on up to 0.50.900), and the one after 0.50.900 is the next minor (0.51.000), so the patch counts releases in hundreds as the site nears launch
// Rewrites the ?v= suffix on the stylesheet and every script in index.html (build-static.js copies it to the other pages); app.js shows it in the footer.
const fs = require('fs');
const FORMAT = /^\d\.\d{2}\.\d{3}$/;
const pad = ([maj, min, pat]) => `${maj}.${String(min).padStart(2, '0')}.${String(pat).padStart(3, '0')}`;
const file = 'index.html';
const html = fs.readFileSync(file, 'utf8');
const current = (html.match(/styles\.css\?v=([\d.]+)/) || [])[1] || '';
const arg = process.argv[2] || '';
let version = arg;
if (arg === 'major') { console.error('The site is not public yet, so the major stays 0. Give the full version (1.00.000) only when the owner says it is ready.'); process.exit(1); }
if (['minor', 'patch'].includes(arg)) {
  if (!FORMAT.test(current)) { console.error(`The current version (${current || 'none'}) is not in the #.##.### form, so give the next one in full, such as 0.40.000.`); process.exit(1); }
  const [maj, min, pat] = current.split('.').map(Number);
  const next = { minor: [maj, min + 1, 0], patch: [maj, min, (Math.floor(pat / 100) + 1) * 100] }[arg];
  if (next[2] > 999) { next[1] += 1; next[2] = 0; } // past 0.50.900 the patch rolls over into the next minor
  if (next[1] > 99) { console.error('The minor is two digits and is already 99: ask the owner whether the site is ready for 1.00.000.'); process.exit(1); }
  version = pad(next);
}
if (!FORMAT.test(version)) { console.error(`Give minor, patch or a version like 0.40.000 (now at ${current}).`); process.exit(1); }
const updated = html.replace(/([\w-]+\.(?:css|js)\?v=)[\d.]+/g, '$1' + version);
if (updated === html) { console.error(`No ?v= suffixes changed (already at ${version}?)`); process.exit(1); }
fs.writeFileSync(file, updated);
console.log(`index.html now at v${version} (was ${current})`);
