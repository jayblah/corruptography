// Usage: node build-static.js
// Writes a plain-HTML copy of everything on each map (people, what the sources say about them, their connections) into the page,
// inside <noscript>. Search engines and social-media crawlers that do not run scripts read it, and so do visitors with JavaScript off.
// index.html is the master page (Donald Trump). Every other person's page is generated from it: same shell, their own data file, description and text copy.
// Rerun this after changing a data file or index.html; `node check.js` fails if a page is out of date.
const fs = require('fs');
const { loadData, PAGES, TEXT_FIELDS } = require('./data-loader');

const START = '<!-- static-content:start -->';
const END = '<!-- static-content:end -->';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The page's text as semantic HTML: a heading per section, a list of cards, each with its facts and connections.
function render(data) {
  const { nodes: N, edges: E, cats: CAT, sections: SECTIONS, hub: HUB } = data;
  const other = (e, id) => e.a === id ? e.b : e.a;
  const consOf = id => E.filter(e => e.a === id || e.b === id);
  const rel = id => { const e = consOf(id).find(x => other(x, id) === HUB); return e ? e.label : ''; };

  const facts = n => [
    ['Summary', n.hook], ['Story', n.story], ...TEXT_FIELDS.map(([key, label]) => [label, n[key]]), ['Core beliefs', n.beliefs && n.beliefs.join(' ')], ['Power', n.gov && n.gov.text],
  ].filter(([, v]) => v).map(([k, v]) => `<br>${k}: ${esc(v)}`).join('');

  const person = n => {
    const name = n.wiki ? `<a href="${esc(n.wiki)}">${esc(n.name)}</a>` : esc(n.name);
    const sub = n.sub.length ? ` (${esc(n.sub.join('; '))})` : '';
    const link = n.id !== HUB && rel(n.id) ? `<br>Connection to ${esc(data.hubShort || N[HUB].name)}: ${esc(rel(n.id))}` : '';
    const cons = consOf(n.id).map(e => `${esc(N[other(e, n.id)].name)} (${esc(e.label)})`).join('; ');
    return `<li><strong>${name}</strong>${sub}${link}${facts(n)}${cons ? `<br>Connected to: ${cons}` : ''}</li>`;
  };

  const out = [
    '<div class="nojs">',
    `<h2>${esc(N[HUB].name)}'s network</h2>`,
    '<p>This map is interactive and needs JavaScript. Without it, this page lists everything on the map as text.</p>',
    `<h3>${esc(N[HUB].name)}</h3>`,
    `<ul>${person(N[HUB])}</ul>`,
  ];
  for (const [cat] of SECTIONS) {
    const ids = Object.keys(N).filter(id => N[id].cat === cat);
    if (ids.length) out.push(`<h3>${esc(CAT[cat])}</h3>`, `<ul>${ids.map(id => person(N[id])).join('\n')}</ul>`);
  }
  out.push('</div>');
  return out.join('\n');
}

// Replaces whatever sits between the two markers in the page.
function inject(html, block) {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('index.html has no static-content markers');
  return html.slice(0, a + START.length) + '\n' + block + '\n' + html.slice(b);
}

// The page for one person: the master page with this person's data file, address, description and text copy.
function pageFor(master, page, data) {
  const setContent = (html, tag, value) => { // sets the content="" of the <meta> that starts with tag
    const at = html.indexOf(tag);
    if (at < 0) throw new Error('index.html has no ' + tag);
    const from = at + tag.length, to = html.indexOf('"', from);
    return html.slice(0, from) + value.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + html.slice(to);
  };
  const siteUrl = master.match(/<meta property="og:url" content="([^"]*)"/)[1];
  let html = master.split(PAGES[0].data + '?v=').join(page.data + '?v=');
  const title = 'Corruptography™: ' + data.pageTitle; // the home page (the master) is the site's own address
  html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + title.replace(/&/g, '&amp;') + '</title>');
  html = setContent(html, '<meta property="og:title" content="', title);
  html = setContent(html, '<meta name="description" content="', data.description);
  html = setContent(html, '<meta property="og:description" content="', data.description);
  if (page.html !== PAGES[0].html) html = setContent(html, '<meta property="og:url" content="', siteUrl + page.html);
  return inject(html, render(data));
}

module.exports = { render, inject, pageFor };

if (require.main === module) {
  const raw = fs.readFileSync(PAGES[0].html, 'utf8');
  const crlf = raw.includes('\r\n');
  const master = inject(raw.replace(/\r\n/g, '\n'), render(loadData(PAGES[0].data))); // the master first, so the others copy its fresh shell
  for (const page of PAGES) {
    const html = pageFor(master, page, loadData(page.data));
    fs.writeFileSync(page.html, crlf ? html.replace(/\n/g, '\r\n') : html);
    console.log(`wrote ${page.html} (${html.length} characters)`);
  }
}
