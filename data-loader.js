// Reads a map's data file for the Node tools (check.js, check-links.js, build-static.js). The page itself loads its data file with a <script> tag.
// PAGES: one entry per person's map: the page, its data file and the picker id (people.js lists the same people for the browser).
const PAGES = [
  { html: 'index.html', data: 'data.js' },
  { html: 'trump.html', data: 'data-trump.js' },
];
const fs = require('fs');
const vm = require('vm');

function loadData(file = 'data.js') {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(file, 'utf8') + '\nthis.DATA = DATA;', sandbox);
  return sandbox.DATA;
}

// Text links and card links go to English Wikipedia (or, for text links only, to a source the map already cites).
const WIKI_PREFIX = 'https://en.wikipedia.org/wiki/';
const isWikipedia = u => typeof u === 'string' && u.startsWith(WIKI_PREFIX);

module.exports = { loadData, isWikipedia, PAGES };
