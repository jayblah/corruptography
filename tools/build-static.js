// Usage: node tools/build-static.js
// Writes a plain-HTML copy of everything on each map (people, what the sources say about them, their connections) into the page,
// inside <noscript>. Search engines and social-media crawlers that do not run scripts read it, and so do visitors with JavaScript off.
// tools/map-shell.html is the master page of a map. Every map's page (maps/<id>.html) is generated from it: same shell, that person's data file, description and text copy.
// index.html is the landing page, written by hand; this fills its tagline (site.js) and its list of maps (from people.js and the data files).
// Rerun this after changing a data file, people.js, tools/map-shell.html or index.html; `node tools/check.js` fails if a page is out of date.
const fs = require('fs');
const { loadData, PAGES, TEXT_FIELDS, eolOf } = require('./data-loader');
const PEOPLE = require('../people');
const { TAGLINE, TUTORIAL } = require('../site');

const SHELL = 'tools/map-shell.html';
const LANDING = 'index.html';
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
  ].filter(([, v]) => v).map(([k, v]) => `<br>${k}: ${esc(v)}`).join('');

  const person = n => {
    const name = n.wiki ? `<a href="${esc(n.wiki)}">${esc(n.name)}</a>` : esc(n.name);
    const line = n.sub.length ? n.sub : n.role ? [n.role] : [];
    const sub = line.length ? ` (${esc(line.join('; '))})` : '';
    const cons = consOf(n.id).map(e => `${esc(N[other(e, n.id)].name)} (${esc(e.label)})`).join('; ');
    return `<li><strong>${name}</strong>${sub}${facts(n)}${cons ? `<br>Connected to: ${cons}` : ''}</li>`;
  };

  const out = [
    '<div class="nojs">',
    `<h2>${esc(N[HUB].name)}'s Corruptograph</h2>`,
    '<p>This map is interactive and needs JavaScript. Without it, this page lists everything on the map as text.</p>',
    `<h3>${esc(N[HUB].name)}</h3>`,
    `<ul>${person(N[HUB])}</ul>`,
  ];
  for (const [cat] of SECTIONS) {
    const ids = Object.keys(N).filter(id => N[id].cat === cat);
    if (ids.length) out.push(`<h3>${esc(CAT[cat])}</h3>`, `<ul>${ids.map(id => person(N[id])).join('\n')}</ul>`);
  }
  out.push('<h3>Other maps</h3>', `<ul>${PEOPLE.filter(p => p.hub !== HUB).map(p => `<li><a href="${esc(p.href)}">${esc(p.name)}'s Corruptograph</a></li>`).join('')}</ul>`); // so a crawler reaches every map from every page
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
  const url = siteUrl + page.html;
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
    { '@type': 'WebPage', '@id': url + '#page', url, name: title, description: data.description, inLanguage: 'en', isPartOf: { '@id': siteUrl + '#site' }, ...(last ? { dateModified: last } : {}), about: { '@type': 'Person', name: hub.name, ...(hub.wiki ? { sameAs: hub.wiki } : {}) } },
  ] };
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/, '');
  html = html.replace('</head>', () => '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n</head>');
  return inject(html, render(data));
}

// The sample map's page: a map's page, with a title in place of the brand (it sits in a frame on the landing page, under the site's own header), its links opening in the whole window,
// and a note to search engines to leave it out.
function tutorialPage(master, page, data) {
  let html = pageFor(master, page, data);
  html = html.replace('<meta charset="utf-8">', () => '<meta charset="utf-8">\n<meta name="robots" content="noindex">');
  html = html.replace(/<base href="([^"]*)">/, (_, h) => `<base href="${h}" target="_top">`);
  html = html.replace(/<h1>[\s\S]*?<\/h1>/, '<h1>Sample map</h1>');
  html = html.replace(/<p class="tagline">[^<]*<\/p>/, '<p class="tagline">Made-up people, real controls. Try everything on this page.</p>');
  return html;
}

// The landing page's list of maps: a card for each person with a map, in the order of people.js (the headline under the name is the map's own, without its {$...} markers).
function renderMaps() {
  const plain = s => esc(s.replace(/\{(\$[^}]*)\}/g, '$1')).replace(/(\$[\d.,]+[KMBT]?\b)/g, '<span class="money">$1</span>');
  const items = PEOPLE.map(p => {
    const d = loadData(p.data), hub = d.nodes[d.hub], role = (hub.sub && hub.sub[0]) || hub.role || '', head = (hub.totals && hub.totals[0]) || hub.hook || '';
    const pic = p.pic ? `<img class="mp" src="img/${esc(p.hub)}.webp" alt="" width="56" height="56">` : `<span class="mp" aria-hidden="true">${esc(p.name.split(' ').map(w => w[0]).join('').slice(0, 2))}</span>`;
    return `<li><a class="mapcard" href="${esc(p.href.slice(2))}">${pic}<span class="mt"><b>${esc(p.name)}</b>${role ? `<span class="mr">${esc(role)}</span>` : ''}</span><span class="mh">${plain(head)}</span></a></li>`;
  });
  return `<ul class="maps">\n${items.join('\n')}\n</ul>`;
}

// The tagline (site.js) as HTML: the {figure} in the money green.
const renderTagline = () => esc(TAGLINE).replace(/\{([^}]+)\}/, '<span class="money">$1</span>');

// Fills the landing page's generated parts: the tagline and the list of maps, each between its own pair of markers.
function injectLanding(html) {
  const fill = (name, block, pad) => {
    const S = `<!-- ${name}:start -->`, E = `<!-- ${name}:end -->`, a = html.indexOf(S), b = html.indexOf(E);
    if (a < 0 || b < a) throw new Error(`index.html has no ${name} markers`);
    html = html.slice(0, a + S.length) + block + html.slice(b);
  };
  fill('tagline', renderTagline());
  fill('maps', '\n' + renderMaps() + '\n  ');
  return html;
}

// sitemap.xml: the landing page and every map's address, each map with the date of its latest update
function sitemap() {
  const siteUrl = fs.readFileSync(SHELL, 'utf8').match(/<meta property="og:url" content="([^"]*)"/)[1];
  const urls = [`  <url><loc>${siteUrl}</loc></url>`].concat(PAGES.map(p => {
    const d = loadData(p.data), last = d.updates && d.updates[0] && d.updates[0].date;
    return `  <url><loc>${siteUrl + p.html}</loc>${last ? `<lastmod>${last}</lastmod>` : ''}</url>`;
  }));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n';
}

module.exports = { render, inject, pageFor, tutorialPage, sitemap, injectLanding, SHELL, LANDING, TUTORIAL };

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
  { const html = tutorialPage(master, TUTORIAL, loadData(TUTORIAL.data)); fs.writeFileSync(TUTORIAL.html, eol === '\n' ? html : html.replace(/\n/g, eol)); console.log(`wrote ${TUTORIAL.html} (${html.length} characters)`); }
  const landing = fs.readFileSync(LANDING, 'utf8'), landingEol = eolOf(landing), landingHtml = injectLanding(landing.replace(/\r\n/g, '\n'));
  fs.writeFileSync(LANDING, landingEol === '\n' ? landingHtml : landingHtml.replace(/\n/g, landingEol));
  console.log(`wrote ${LANDING}`);
  fs.writeFileSync('static/sitemap.xml', sitemap());
  console.log('wrote static/sitemap.xml');
}
