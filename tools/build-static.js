// Usage: node tools/build-static.js
// Writes a plain-HTML copy of everything on each map (people, what the sources say about them, their connections) into the page,
// inside <noscript>. Search engines and social-media crawlers that do not run scripts read it, and so do visitors with JavaScript off.
// tools/map-shell.html is the master page of a map. Every map's page (maps/<id>.html) is generated from it: same shell, that person's data file, description and text copy.
// index.html, the home page, is the tutorial: a made-up map (data/tutorial.js) built like the others, with an intro above its hub (site.js).
// Rerun this after changing a data file, people.js, tools/map-shell.html or index.html; `node tools/check.js` fails if a page is out of date.
const fs = require('fs');
const { loadData, PAGES, TEXT_FIELDS, eolOf } = require('./data-loader');
const PEOPLE = require('../people');
const { TAGLINE, TUTORIAL, INTRO } = require('../site');

const SHELL = 'tools/map-shell.html';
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
    ['Summary', n.hook], ['Story', n.story], ...TEXT_FIELDS.map(([key, label]) => [label, n[key]]), ['Power', n.gov && n.gov.text],
  ].filter(([, v]) => v).map(([k, v]) => `<br>${k}: ${esc(String(v).replace(/\[\[(?:badge|line):\w+\]\]/g, '').replace(/ {2,}/g, ' ').replace(/\{\{([^|}]*)\|([^}]*)\}\}/g, '$1 or $2'))}`).join(''); // the tutorial's {{computer|touch}} text reads "computer or touch" here

  const person = n => {
    const name = n.wiki ? `<a href="${esc(n.wiki)}">${esc(n.name)}</a>` : esc(n.name);
    const line = n.sub.length ? n.sub : n.role ? [n.role] : [];
    const sub = line.length ? ` (${esc(line.join('; '))})` : '';
    const cons = consOf(n.id).map(e => `${esc(N[other(e, n.id)].name)} (${esc(e.label)})`).join('; ');
    return `<li><strong>${name}</strong>${sub}${facts(n)}${cons ? `<br>Connected to: ${cons}` : ''}</li>`;
  };

  const out = [
    '<div class="nojs">',
    `<h2>${esc(N[HUB].name)}'s Corruptograph™</h2>`,
    '<p>This map is interactive and needs JavaScript. Without it, this page lists everything on the map as text.</p>',
    `<h3>${esc(N[HUB].name)}</h3>`,
    `<ul>${person(N[HUB])}</ul>`,
  ];
  for (const [cat] of SECTIONS) {
    const ids = Object.keys(N).filter(id => N[id].cat === cat);
    if (ids.length) out.push(`<h3>${esc(CAT[cat])}</h3>`, `<ul>${ids.map(id => person(N[id])).join('\n')}</ul>`);
  }
  out.push('<h3>Other maps</h3>', `<ul>${PEOPLE.filter(p => p.hub !== HUB).map(p => `<li><a href="${esc(p.href)}">${esc(p.name)}'s Corruptograph™</a></li>`).join('')}</ul>`); // so a crawler reaches every map from every page
  out.push('</div>');
  return out.join('\n');
}

// Replaces whatever sits between the two markers in the page.
function inject(html, block) {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('the page has no static-content markers');
  return html.slice(0, a + START.length) + '\n' + block + '\n' + html.slice(b);
}

// The page for one person: the master page with this person's data file, address, description and text copy.
function pageFor(master, page, data) {
  const home = page.html === 'index.html'; // the home page is the site's own address and its person is made up
  const setContent = (html, tag, value) => { // sets the content="" of the <meta> that starts with tag
    const at = html.indexOf(tag);
    if (at < 0) throw new Error('index.html has no ' + tag);
    const from = at + tag.length, to = html.indexOf('"', from);
    return html.slice(0, from) + value.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + html.slice(to);
  };
  const siteUrl = master.match(/<meta property="og:url" content="([^"]*)"/)[1];
  let html = master.split(PAGES[0].data + '?v=').join(page.data + '?v=');
  if (page.html.includes('/')) html = html.replace('<meta charset="utf-8">', () => '<meta charset="utf-8">\n<base href="' + '../'.repeat(page.html.split('/').length - 1) + '">'); // a page in a folder finds styles.css, the scripts, data/ and img/ at the site's root
  const brand = ' | Corruptography™', title = data.pageTitle.length + brand.length <= 72 ? data.pageTitle + brand : data.pageTitle; // the keywords first, the brand after them when it fits
  const url = home ? siteUrl : siteUrl + page.html;
  html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + title.replace(/&/g, '&amp;') + '</title>');
  html = setContent(html, '<meta property="og:title" content="', title);
  html = setContent(html, '<meta name="description" content="', data.description);
  html = setContent(html, '<meta property="og:description" content="', data.description);
  html = setContent(html, '<meta name="twitter:title" content="', title);
  html = setContent(html, '<meta name="twitter:description" content="', data.description);
  html = setContent(html, '<meta property="og:url" content="', url);
  html = html.replace(/<link rel="canonical" href="[^"]*">/, () => '<link rel="canonical" href="' + url + '">');
  html = html.replace(/(<h1><a href="\.\/">Corruptography™<\/a>)<span class="vh">[^<]*<\/span>/, (_, a) => a + '<span class="vh"> ' + data.pageTitle.split(':')[0].replace(/&/g, '&amp;') + '</span>'); // the heading names the map, for readers who cannot see it
  // structured data: the site, this page, and the person the page is about
  const hub = data.nodes[data.hub], last = data.updates && data.updates[0] && data.updates[0].date;
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', '@id': siteUrl + '#site', url: siteUrl, name: 'Corruptography' },
    { '@type': 'WebPage', '@id': url + '#page', url, name: title, description: data.description, inLanguage: 'en', isPartOf: { '@id': siteUrl + '#site' }, ...(last ? { dateModified: last } : {}), ...(home ? {} : { about: { '@type': 'Person', name: hub.name, ...(hub.wiki ? { sameAs: hub.wiki } : {}) } }) },
  ] };
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/, '');
  html = html.replace('</head>', () => '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n</head>');
  return inject(html, render(data));
}

// The tagline (site.js) as HTML: the {figure} in the money green.
const renderTagline = () => esc(TAGLINE).replace(/\{([^}]+)\}/, '<span class="money">$1</span>');

// The home page: the tutorial map's page, with the intro (the tagline and a line on what the maps are) above its hub, in the slot the shell leaves for it.
function homePage(master, page, data) {
  const html = pageFor(master, page, data), S = '<!-- intro:start -->', E = '<!-- intro:end -->', a = html.indexOf(S), b = html.indexOf(E);
  if (a < 0 || b < a) throw new Error('the shell has no intro markers');
  return html.slice(0, a + S.length) + `\n<section class="intro" aria-label="Introduction"><p class="lead">${renderTagline()}</p><p>${esc(INTRO)}</p></section>\n` + html.slice(b);
}

// sitemap.xml: the home page and every map's address, each map with the date of its latest update
function sitemap() {
  const siteUrl = fs.readFileSync(SHELL, 'utf8').match(/<meta property="og:url" content="([^"]*)"/)[1];
  const urls = [`  <url><loc>${siteUrl}</loc></url>`].concat(PAGES.map(p => {
    const d = loadData(p.data), last = d.updates && d.updates[0] && d.updates[0].date;
    return `  <url><loc>${siteUrl + p.html}</loc>${last ? `<lastmod>${last}</lastmod>` : ''}</url>`;
  }));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n';
}

module.exports = { render, inject, pageFor, homePage, sitemap, SHELL, TUTORIAL };

if (require.main === module) {
  const raw = fs.readFileSync(SHELL, 'utf8');
  const eol = eolOf(raw);
  const master = inject(raw.replace(/\r\n/g, '\n'), render(loadData(PAGES[0].data))); // the master first, so the others copy its fresh shell
  for (const page of PAGES) {
    const html = pageFor(master, page, loadData(page.data));
    fs.mkdirSync(require('path').dirname(page.html), { recursive: true });
    fs.writeFileSync(page.html, eol === '\n' ? html : html.replace(/\n/g, eol));
    console.log(`wrote ${page.html} (${html.length} characters)`);
  }
  { const html = homePage(master, TUTORIAL, loadData(TUTORIAL.data)); fs.writeFileSync(TUTORIAL.html, eol === '\n' ? html : html.replace(/\n/g, eol)); console.log(`wrote ${TUTORIAL.html} (${html.length} characters)`); }
  fs.writeFileSync('static/sitemap.xml', sitemap());
  console.log('wrote static/sitemap.xml');
}
