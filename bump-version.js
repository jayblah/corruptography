// Usage: node bump-version.js <major|minor|patch|X.Y.Z>   e.g. node bump-version.js patch, or node bump-version.js 1.292.0
// Versions are major.minor.patch.
//   major  a redesign or a change to how the whole site works
//   minor  something new a reader can use: a feature, a map, a batch of new cards
//   patch  a correction or an addition to what is already there: sources, text, data fixes, small design changes
// Rewrites the ?v= suffix on the stylesheet and every script in index.html (build-static.js copies it to the other pages); app.js shows it in the footer.
const fs = require('fs');
const file = 'index.html';
const html = fs.readFileSync(file, 'utf8');
const current = (html.match(/styles\.css\?v=([\d.]+)/) || [])[1] || '0.0.0';
const [maj, min, pat] = current.split('.').map(n => +n || 0); // an older two-part version counts as X.Y.0
const arg = process.argv[2] || '';
const bumps = { major: [maj + 1, 0, 0], minor: [maj, min + 1, 0], patch: [maj, min, pat + 1] };
const version = bumps[arg] ? bumps[arg].join('.') : arg;
if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error('Give major, minor, patch or a version like 1.292.0 (now at ' + current + ')'); process.exit(1); }
const updated = html.replace(/([\w-]+\.(?:css|js)\?v=)[\d.]+/g, '$1' + version);
if (updated === html) { console.error('No ?v= suffixes changed (already at ' + version + '?)'); process.exit(1); }
fs.writeFileSync(file, updated);
console.log('index.html now at v' + version + ' (was ' + current + ')');
