// Usage: node tools/check.js
// Validates every map's data file and page: every connection points at a real card, no duplicates, nothing orphaned, and the fields have the shapes app.js expects.
// Exits with a non-zero status (and lists the problems) if anything is wrong. Needs no packages.
const fs = require('fs');
const crypto = require('crypto');
const { loadData, isWikipedia, PAGES, TEXT_FIELDS } = require('./data-loader');
const { render, inject, pageFor, tutorialPage, injectLanding, SHELL, LANDING, TUTORIAL } = require('./build-static');
const DIRECTORY = require('../people');

const appSource = fs.readFileSync('app.js', 'utf8');
const readPage = file => fs.readFileSync(file, 'utf8').split('\r\n').join('\n');
const problems = [];

// facets.js: each kind of fact has a key, colour, icon and label, keys are unique, and a field that app.js's facet() would read as code (has, text, filter...) is not used as data.
const FACET_DEFS = require('../facets');
FACET_DEFS.forEach((f, i) => {
  for (const k of ['key', 'color', 'icon', 'label']) if (!f[k]) problems.push(`facets.js: entry ${i} has no ${k}`);
  if (FACET_DEFS.findIndex(g => g.key === f.key) !== i) problems.push(`facets.js: key ${f.key} is used twice`);
  for (const k of ['has', 'text', 'filter', 'badges', 'specs', 'choiceTest', 'inPanel']) if (k in f) problems.push(`facets.js: ${f.key} sets ${k}, which is code and belongs in FACET_LOGIC in app.js`);
});

// Groups and colours (CLAUDE.md section 1). The shared groups mean the same on every map and keep a fixed name; `other` and `invest` are free to name.
// Adding a group or a colour needs the owner's approval: it is added here and in styles.css (`.cat-<key>` for a group, `.c-<colour>` for a badge) only once approved.
const GROUPS = { fam: 'Family', gov: 'Government', money: 'Money', foreign: 'Foreign Money', legal: 'Legal Favors', other: null, invest: null };
const styles = fs.readFileSync('styles.css', 'utf8');
const hasClass = cls => new RegExp(`\\.${cls}\\s*\\{`).test(styles);
for (const f of FACET_DEFS) if (!hasClass(`c-${f.color}`)) problems.push(`facets.js: ${f.key} uses colour "${f.color}", which styles.css does not define as .c-${f.color}`);
for (const k of Object.keys(GROUPS)) if (!hasClass(`cat-${k}`)) problems.push(`styles.css: group "${k}" has no .cat-${k} rule`);

// Checks one person's data file and the page generated for it.
function checkPage(page) {
const bad = msg => problems.push(`${page.data}: ${msg}`);
const DATA = loadData(page.data);
const { nodes: N, edges: E, cats: CAT, sections: SECTIONS, ent: ENT, govKinds, hub: HUB } = DATA;

const GOV_KEYS = new Set((govKinds || []).map(g => g.key));
const KINDS = new Set(['strong', 'normal', 'weak', 'plain']);
const EDGE_TYPES = new Set((DATA.edgeTypes || []).map(t => t[0]));

if (!GOV_KEYS.size) bad('no govKinds');
if (!DATA.pageTitle) bad('needs pageTitle: the page title, such as the person\'s name and "network"');
if (!N[HUB]) bad(`hub "${HUB}" is not a card`);
if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(DATA.repo || '')) bad('needs repo: the https://github.com/<owner>/<name> address of the repository');

// the data-updates log: dated, newest first, each with at least one line
const UPD = DATA.updates || [];
if (!UPD.length) bad('no updates log');
UPD.forEach((u, i) => { if (!/^\d{4}-\d\d-\d\d$/.test(u.date) || !u.items || !u.items.length) bad(`updates[${i}] needs a date (YYYY-MM-DD) and items`); if (i && u.date >= UPD[i - 1].date) bad(`updates[${i}] is not older than the one before it`); });

// the weekly digest's subjects
const ING = DATA.ingest || {};
for (const d of ING.donors || []) if (!d.name) bad('ingest.donors: every entry needs a name');
for (const c of ING.committees || []) if (!/^C\d{8}$/.test(c.id || '') || !(c.min > 0) || !c.name) bad('ingest.committees: every entry needs an FEC id (C and 8 digits), a name and a minimum amount');
for (const l of ING.lobbying || []) if (!(l.registrant || l.client)) bad('ingest.lobbying: every entry needs a registrant or a client name');
if (ING.contracts && !(ING.contracts.search && ING.contracts.parent && ING.contracts.label)) bad('ingest.contracts needs label, search and parent');

// categories and sections
for (const [k] of SECTIONS) if (!CAT[k]) bad(`section "${k}" is not in cats`);
for (const k of Object.keys(CAT)) if (k !== 'center' && !SECTIONS.some(([s]) => s === k)) bad(`category "${k}" has no section`);
for (const [k, label] of Object.entries(CAT)) {
  if (k === 'center') continue;
  if (!(k in GROUPS)) bad(`group "${k}" is not an approved group (${Object.keys(GROUPS).join(', ')}); a new group needs the owner's approval`);
  else if (GROUPS[k] && label !== GROUPS[k]) bad(`group "${k}" is named "${label}"; the shared name is "${GROUPS[k]}"`);
  if (!Object.values(N).some(n => n.cat === k)) bad(`group "${k}" has no cards`);
}
if (SECTIONS.some(([k]) => k === 'fam') && SECTIONS[0][0] !== 'fam') bad('the Family group must come first in sections');
// the hub's family: a card joined to the hub by a family connection is in `fam`, and `fam` holds only those
const kin = new Set(E.filter(e => e.type === 'fam').map(e => e.a === HUB ? e.b : e.b === HUB ? e.a : null).filter(Boolean));
for (const id of kin) if (N[id] && N[id].cat !== 'fam') bad(`card ${id} has a family connection to the hub, so it belongs in the Family group (cat "fam"), not "${N[id].cat}"`);
for (const [id, n] of Object.entries(N)) if (n.cat === 'fam' && !kin.has(id)) bad(`card ${id} is in the Family group but has no family connection (type "fam") to the hub`);

// cards
for (const [id, n] of Object.entries(N)) {
  const at = `card ${id}`;
  if (!n.name) bad(`${at}: no name`);
  // the one line a small card shows: a single role or relationship, short enough for a line (the longer line is `sub`, in the details)
  if (n.cat !== 'center') { if (!n.role) bad(`${at}: no role (the one line a small card shows)`); else if (n.role.length > 40 || /[;·]/.test(n.role)) bad(`${at}: role "${n.role}" must be one role of at most 40 characters, with no semicolon or middle dot`); }
  if (!CAT[n.cat]) bad(`${at}: unknown category "${n.cat}"`);
  for (const who of [].concat(n.also || [])) {
    const dir = DIRECTORY.find(p => p.id === who);
    if (!dir || dir.data === page.data) bad(`${at}: also must name another person's id from people.js`);
    else if (!loadData(dir.data).nodes[id]) bad(`${at}: also names ${who}, whose map has no card "${id}"`);
  }
  if (n.wiki && !isWikipedia(n.wiki)) bad(`${at}: wiki is not an English Wikipedia address`);
  if (n.link && !(n.link.u && n.link.l && /^https:\/\//.test(n.link.u))) bad(`${at}: link needs an https u and a label l`);
  if (n.gov) {
    if (!n.gov.text) bad(`${at}: gov has no text`);
    if (!Array.isArray(n.gov.kinds)) bad(`${at}: gov.kinds must be a list`);
    else for (const k of n.gov.kinds) if (!GOV_KEYS.has(k)) bad(`${at}: unknown gov kind "${k}"`);
  }
  for (const s of n.sources || []) {
    if (!s.l || !/^https?:\/\//.test(s.u || '')) bad(`${at}: a source needs a label l and an address u`);
    if (!['ok', 'blocked'].includes(s.s)) bad(`${at}: source state must be ok or blocked`);
  }
  if (n.party && !['gop', 'dem', 'both'].includes(n.party)) bad(`${at}: party must be "gop", "dem" or "both"`);
  for (const [f] of TEXT_FIELDS) if (n[f] === '') bad(`${at}: empty ${f} (leave empty fields out)`);
  // the hook: a short text that says why the card is here; the editor decides its wording, so only its shape is checked
  if (n.hook !== undefined) {
    if (typeof n.hook !== 'string' || !/[.!?"]$/.test(n.hook) || n.hook.length > 400) bad(`${at}: hook must be text that ends with a full stop and is at most 400 characters`);
  } else if (id !== DATA.hub) bad(`${at}: no hook (every card on this map has a line that says why it is here)`);
  if (n.story !== undefined && (typeof n.story !== 'string' || n.story.length < 20 || n.story.length > 1000)) bad(`${at}: story must be a short paragraph of 20 to 1000 characters (three to five sentences); a longer one needs trimming`);
}

// portraits: every credited person has both image files and a full credit
const PICS = DATA.portraits || {};
for (const id of Object.keys(N)) if (!PICS[id] && fs.existsSync(`img/${id}.webp`)) bad(`${id} has an image file but no portrait credit on this map (add it to portraits, or the card shows initials)`);
for (const [id, c] of Object.entries(PICS)) {
  if (!N[id]) bad(`portrait ${id}: no card "${id}"`);
  if (!Array.isArray(c) || c.length !== 3 || !c[0] || (c[1] && !/^https:\/\/commons\.wikimedia\.org\//.test(c[2])) || (c[2] && !/^https:\/\//.test(c[2]))) bad(`portrait ${id}: needs [photographer, licence, page address]; a licence needs a Commons address, and a credit with no licence may carry any https source link or none`);
  for (const f of [`img/${id}.webp`, `img/${id}-lg.webp`]) if (!fs.existsSync(f)) bad(`portrait ${id}: missing ${f}`);
}

// connections
const seen = new Set();
const degree = {};
E.forEach((e, i) => {
  const at = `connection ${i} (${e.a} to ${e.b})`;
  for (const end of [e.a, e.b]) { if (!N[end]) bad(`${at}: no card "${end}"`); degree[end] = (degree[end] || 0) + 1; }
  if (e.a === e.b) bad(`${at}: connects a card to itself`);
  if (!KINDS.has(e.kind)) bad(`${at}: unknown kind "${e.kind}"`);
  if (e.flow !== undefined) { // money: "in" is paid to the payee, "via" reaches the payee through a third party; the payee is the hub, or a card marked family (the hub's children), and the other end is the payer
    const payees = [e.a, e.b].filter(x => x === HUB || N[x].family);
    if (e.flow !== 'in' && e.flow !== 'via') bad(`${at}: flow must be "in" or "via"`);
    else if (payees.length !== 1) bad(`${at}: flow needs exactly one end that is the hub or a card marked family`);
  }
  if ((e.a === HUB || e.b === HUB) && !EDGE_TYPES.has(e.type)) bad(`${at}: a connection to the hub needs a type from edgeTypes`);
  else if (e.type && !EDGE_TYPES.has(e.type)) bad(`${at}: unknown type "${e.type}"`);
  if (!e.label) bad(`${at}: no label`);
  const key = [e.a, e.b].sort().join('|');
  if (seen.has(key)) bad(`${at}: duplicate of an earlier connection`);
  seen.add(key);
});
if (Object.keys(N).length > 1) for (const id of Object.keys(N)) if (!degree[id]) bad(`card ${id}: has no connections`); // a map with only its hub is one being started (new-map.js)

// the page's Content Security Policy: every inline script must be allowed by its hash, and inline style attributes are forbidden
const html = readPage(page.html);
for (const t of (DATA.nodes[DATA.hub].totals || [])) if (typeof t !== 'string' || (t.match(/\{[^}]+\}/g) || []).length < 1) bad(`a headline needs a {figure} in braces: ${JSON.stringify(t)}`);
const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1];
if (!csp) bad(`${page.html} has no Content-Security-Policy meta tag`);
else {
  const allowed = [...csp.matchAll(/'sha256-([^']+)'/g)].map(m => m[1]);
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const hash = crypto.createHash('sha256').update(m[1]).digest('base64');
    if (!allowed.includes(hash)) bad(`an inline script in ${page.html} has hash sha256-${hash}, which the Content-Security-Policy does not allow (update the meta tag)`);
  }
}
// the plain-text copy of the map (for crawlers and visitors without scripts) must match its data file
const master = inject(readPage(SHELL), render(loadData(PAGES[0].data)));
{
  const ti = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '', de = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  if (ti.length < 20 || ti.length > 75) bad(`${page.html}: the title is ${ti.length} characters, which search results cut off or ignore (aim for 30 to 70)`);
  if (de.length < 70 || de.length > 170) bad(`${page.html}: the description is ${de.length} characters (aim for 100 to 160)`);
  if (!/<link rel="canonical" href="https:\/\/[^"]+">/.test(html)) bad(`${page.html} has no canonical link`);
  if (!/<script type="application\/ld\+json">/.test(html)) bad(`${page.html} has no structured data`);
  if (page.html === PAGES[0].html && !(fs.existsSync('static/sitemap.xml') && fs.readFileSync('static/sitemap.xml', 'utf8') === require('./build-static').sitemap())) bad('static/sitemap.xml is out of date: run node tools/build-static.js');
}
if ((page === TUTORIAL ? tutorialPage : pageFor)(master, page, DATA) !== html) bad(`${page.html} is out of date (text copy, data file or description): run node tools/build-static.js`);
if (/\sstyle="/.test(html) || /style="/.test(appSource)) bad('inline style attributes are blocked by the Content-Security-Policy; set the property from script instead');

// text links: each must be a Wikipedia address or a source the map already cites (an essay, an article), and must actually be used somewhere in the text
const CITED = new Set(Object.values(N).flatMap(n => [...(n.sources || []).map(s => s.u), n.link && n.link.u].filter(Boolean)));
const allText = [];
(function collect(v) { if (typeof v === 'string') allText.push(v); else if (Array.isArray(v)) v.forEach(collect); else if (v && typeof v === 'object') Object.values(v).forEach(collect); })([N, E]);
const corpus = allText.join('\n');
const escapeRe = k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const [name, url] of Object.entries(ENT || {})) {
  if (!isWikipedia(url) && !CITED.has(url)) bad(`ent "${name}": not an English Wikipedia address or a source cited on a card`);
  if (!new RegExp('(?<![A-Za-z0-9])' + escapeRe(name) + '(?![A-Za-z0-9])').test(corpus)) bad(`ent "${name}": not mentioned anywhere in the text, so it can never link (remove it)`);
}

if (!problems.some(p => p.startsWith(page.data))) console.log(`${page.data} ok: ${Object.keys(N).length} cards, ${E.length} connections`);
}

PAGES.forEach(checkPage);
checkPage(TUTORIAL); // the sample map: checked for its shape like a map, and listed in no sitemap or menu
// the landing page (index.html): its list of maps is current, and it has what a page needs to be found, shared and kept safe
{
  const html = readPage(LANDING);
  if (injectLanding(html) !== html) problems.push(`${LANDING} is out of date (its tagline or list of maps): run node tools/build-static.js`);
  const ti = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '', de = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  if (ti.length < 20 || ti.length > 75) problems.push(`${LANDING}: the title is ${ti.length} characters (aim for 30 to 70)`);
  if (de.length < 70 || de.length > 170) problems.push(`${LANDING}: the description is ${de.length} characters (aim for 100 to 160)`);
  if (!/<link rel="canonical" href="https:\/\/[^"]+">/.test(html)) problems.push(`${LANDING} has no canonical link`);
  if (!/<script type="application\/ld\+json">/.test(html)) problems.push(`${LANDING} has no structured data`);
  if (!/http-equiv="Content-Security-Policy"/.test(html) || /<script>/.test(html)) problems.push(`${LANDING} needs a Content-Security-Policy and no inline script (its script is landing.js)`);
  if (/\sstyle="/.test(html)) problems.push(`${LANDING}: inline style attributes are blocked by the Content-Security-Policy`);
  const v = f => (readPage(f).match(/styles\.css\?v=([\d.]+)/) || [])[1];
  if (v(LANDING) !== v(SHELL)) problems.push(`${LANDING} is at version ${v(LANDING)} and ${SHELL} at ${v(SHELL)}: run node tools/bump-version.js`);
  for (const m of html.matchAll(/(?:href|src)="([^"#:?]+)(?:\?[^"]*)?"/g)) if (!fs.existsSync(m[1])) problems.push(`${LANDING} links to ${m[1]}, which does not exist`);
  console.log(`${LANDING} ok: ${DIRECTORY.length} maps listed`);
}
// every map's files are registered in people.js, and no file is left behind by a removed map
for (const f of fs.readdirSync('data')) if (!DIRECTORY.some(p => p.data === `data/${f}`) && `data/${f}` !== TUTORIAL.data) problems.push(`data/${f} is not listed in people.js (run node tools/new-map.js, or remove the file)`);
for (const f of fs.readdirSync('.')) {
  if (/\.html$/.test(f) && !/^(index|trump|google.*)\.html$/.test(f)) problems.push(`${f} should live in maps/ (the root keeps only the home page and its stubs)`);
}
for (const f of fs.readdirSync('maps')) if (!DIRECTORY.some(p => p.href === `./maps/${f}`) && `maps/${f}` !== TUTORIAL.html) problems.push(`maps/${f} is not a page listed in people.js (a removed map's page, or one added by hand)`);
// the source audit trail: every source on a card has a row in sources-log/, and none comes from an aggregator (see sources-log.js)
const sourcesLog = require('./sources-log');
sourcesLog.check().forEach(m => problems.push(m));
// the decision log: every map has an ingest-log/<map>.txt and every line in it is well formed (see ingest/log.js)
require('../ingest/log.js').problems(PAGES).forEach(m => problems.push(m));
const syndicated = sourcesLog.syndicationCount();
// the owner wants the money line in the hook: a card whose details carry a dollar figure should have one in its hook too (a note, not a failure)
const hookNoMoney = PAGES.flatMap(pg => { const D = loadData(pg.data); return Object.entries(D.nodes).filter(([id, n]) => id !== D.hub && /\$\d/.test([n.fund, n.settle, n.foreign, n.gov && n.gov.text, n.story].filter(Boolean).join(' ')) && !/\$\d|\d+%/.test(n.hook || '')).map(([id]) => `${pg.data.slice(5, -3)}:${id}`); });
if (hookNoMoney.length) console.log(`note: ${hookNoMoney.length} card(s) have a dollar figure in their details but none in the hook (the owner wants the money line in the hook): ${hookNoMoney.join(', ')}`);
if (syndicated) console.log(`note: ${syndicated} source(s) are Yahoo or AOL copies. The owner wants the original publisher cited instead.`);
if (problems.length) {
  console.error(`${problems.length} problem${problems.length === 1 ? '' : 's'}:\n- ` + problems.join('\n- '));
  process.exit(1);
}
