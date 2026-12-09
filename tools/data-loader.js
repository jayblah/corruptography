// Reads a map's data file for the Node tools (check.js, check-links.js, build-static.js). The page itself loads its data file with a <script> tag.
// PAGES: one entry per person's map (the page and its data file), taken from people.js, which the browser reads too.
const PAGES = require('../people').map(p => ({ html: p.href === './' ? 'index.html' : p.href.slice(2), data: p.data }));
const fs = require('fs');
const vm = require('vm');

function loadData(file) {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(file, 'utf8') + '\nthis.DATA = DATA;', sandbox);
  return sandbox.DATA;
}

// Text links and card links go to English Wikipedia (or, for text links only, to a source the map already cites).
const WIKI_PREFIX = 'https://en.wikipedia.org/wiki/';
const isWikipedia = u => typeof u === 'string' && u.startsWith(WIKI_PREFIX);

// The plain-text fields a card may carry, taken from facets.js, in the order the text copy lists them: [field, label]. Used by build-static.js (the text copy) and check.js (no empty fields).
const TEXT_FIELDS = require('../facets').filter(f => f.textLabel).map(f => [f.field || f.key, f.textLabel]);

// The line ending a file already uses, so a script that rewrites it keeps its style (the repo has both).
const eolOf = text => (text.includes('\r\n') ? '\r\n' : '\n');

module.exports = { loadData, isWikipedia, PAGES, TEXT_FIELDS, eolOf };
