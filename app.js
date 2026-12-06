// Network map behaviour. Content lives in data.js, styling in styles.css.
// To add a badge/detail type or a filter chip, add one entry to facets.js (and, for a chip, to BAR below). The kinds of government reach (govKinds) are in data.js.
(() => {
  'use strict';
  const { nodes: N, edges: E, cats: CAT, sections: SECTIONS, govKinds: GOV, people: PEOPLE, portraits: PICS } = DATA;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

  // ---------- configuration ----------
  const HUB = DATA.hub; // id of the central card, set in data.js
  const HUB_SHORT = DATA.hubShort || DATA.nodes[HUB].name; // how the central person is named in running text ("Thiel")
  const BEND = { max: 120, ratio: .25 };   // how far connection lines curve
  const STORE = { theme: 'corruptographyTheme', details: 'corruptographyDetails', text: 'corruptographyText', compact: 'corruptographyCompact', contrast: 'corruptographyContrast', motion: 'corruptographyMotion', names: 'corruptographyNames' }; // keep in step with the inline script in index.html
  const REPO = DATA.repo; // where corrections are reported
  const WIKI = 'https://en.wikipedia.org/';
  const NEW_TAB = ' (opens in a new tab)';
  const EXT = '&#8599;'; // the north-east arrow that marks a link out

  // GOV (the kinds of government reach, in display order) comes from data.js; colour names map to .c-<colour> classes in styles.css.
  const GOV_BY_KEY = Object.fromEntries(GOV.map(g => [g.key, g]));
  const govSpec = g => ({ label: g.pill, color: g.color, icon: g.icon, f: `gov:${g.key}`, title: g.title });

  // ---------- small helpers ----------
  const storage = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: ignore */ } },
  };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const other = (e, id) => e.a === id ? e.b : e.a;
  const isHub = id => id === HUB;
  const edgeCat = e => N[isHub(e.a) ? e.b : e.a].cat; // a connection takes the colour of its non-hub end: the hub's own colour is near-black
  const arrow = (e, id) => e.kind === 'plain' ? '&harr;' : (e.a === id ? '&rarr;' : '&larr;');
  const countWhere = test => Object.values(N).filter(test).length;
  const extLink = (cls, href, label, attrs = '') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener" ${attrs}>${label}</a>`;

  // adjacency, built once: node id -> its edges
  const EDGES_OF = {};
  E.forEach(e => { (EDGES_OF[e.a] ||= []).push(e); (EDGES_OF[e.b] ||= []).push(e); });
  const consOf = id => EDGES_OF[id] || [];
  const mapConsOf = consOf; // the map draws every connection
  // how each node relates to the hub: the label of its first edge to or from it
  const rel = {};
  consOf(HUB).forEach(e => { const o = other(e, HUB); if (!(o in rel)) rel[o] = e.label; });

  // text formatting: escape, then optionally add Wikipedia links, then wrap money amounts
  const MONEY = /\$\d[\d,]*(?:\.\d+)?(?:\s?(?:billion|million|thousand)|[KMB])?\+?/g;
  const ENT = DATA.ent || {};
  const ENTRE = new RegExp('(?<![A-Za-z0-9])(' + Object.keys(ENT).sort((a, b) => b.length - a.length)
    .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9])', 'g');
  const linkNames = s => s.replace(ENTRE, m => extLink('wk', ENT[m], m, `title="${ENT[m].startsWith(WIKI) ? 'Wikipedia' : 'Source'}: ${m}"`));
  // Figures get a colour of their own: money in green, every other number (counts, percentages, months) in amber. Years, days after a month name and numbers inside names (H200, 10b5-1) are left alone, and so is a number joined to a name by a no-break space (Hut 8).
  const NUMBERS = new RegExp(MONEY.source + '|' + String.raw`(?<![A-Za-z0-9$#.,/ -])(?<!\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.? )(?!(?:1[5-9]|20)\d\d(?!\d))\d(?:[\d,]*\d)?(?:\.\d+)?%?(?![A-Za-z0-9-])`, 'g');
  const money = s => s.split(/(<[^>]*>)/).map((t, i) => i % 2 ? t : t.replace(NUMBERS, m => m[0] === '$' ? `<span class="money">${m}</span>` : `<span class="fig">${m}</span>`)).join('');
  // A block of prose as bullets: one per sentence and per semicolon clause (a sentence ends after a lowercase letter, digit or closing mark, so "U.S. Army" stays whole, but never after a title or other abbreviation, so "Sen. Jon Tester" does too); `commas` splits a list of names instead.
  const SENTENCE_END = /(?<=[a-z0-9)"'%][.!?])(?<!\b(?:Sens?|Reps?|Gov|Gen|Fr|Dr|Mr|Mrs|Ms|Jr|Sr|St|Inc|Bros|incl|vs)\.)\s+/;
  const bulletList = (text, commas, render) => {
    const parts = commas ? String(text).split(/,\s+(?![^(]*\))/) : String(text).split(SENTENCE_END).flatMap(t => t.split(/;\s+/));
    return `<ul class="blist">${parts.map(p => `<li>${render(p)}</li>`).join('')}</ul>`;
  };
  const fmt = s => money(linkNames(esc(s)));         // body text: links + money
  const plain = s => money(esc(s));             // no links (source titles, facts, text inside buttons)

  // ---------- icons, badges and detail blocks ----------
  // Line icons (24x24 grid, drawn with currentColor) shared by badges, dialog headings and chips.
  const ICON_PATHS = {
    fund: '<path d="M12 2.5v19M19 7c0-1.8-3-3-7-3s-7 1.2-7 3.2 3 2.8 7 3.3 7 1.3 7 3.3-3 3.2-7 3.2-7-1.2-7-3"/>',
    cos: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2"/>',
    contractor: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
    official: '<path d="M12 3 3 8.5h18zM5 11v7M9.7 11v7M14.3 11v7M19 11v7M3 21h18M4 18h16"/>',
    influence: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM16 8.5a5 5 0 0 1 0 7"/>',
    gop: '<path d="M9 6h6.5A4.5 4.5 0 0 1 20 10.5V17h-3v-3.5M9 6C6.5 6 5 7.7 5 10v8H3.5a1 1 0 0 1-1-1v-5M9 17v-3.5M12 14h3M9 17H6.5"/><circle cx="10" cy="10" r="1.7"/><path d="M20 11.5l1.5 2"/>', // an elephant
    dem: '<path d="M8.5 9.5 11 3M12.5 8 15 3.5"/><path d="M8.5 9.5C6 10 3.5 12.5 3 16c-.2 1.5.8 2.5 2 2.5h3L12 15.5V22M12.5 8c3 .5 5.5 3 5.5 6.5V22"/><circle cx="10.5" cy="12" r=".7"/>', // a donkey
    politics: '<path d="M5 21V4M5 5h12l-2.5 4 2.5 4H5"/>', // a flag
    filter: '<path d="M3 5h18l-7 8.5V20l-4-2v-4.5z"/>', // a funnel
    dropped: '<path d="M3 6h7l2 2h9v11H3z"/><path d="M9.5 11.5l5 4M14.5 11.5l-5 4"/>', // a closed case file
    pardon: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3M9 14l2 2 4-4"/>', // a signed document
    settle: '<path d="M12 4v16M7 20h10M5 8h14M5 8l-2.5 6a2.8 2.8 0 0 0 5 0zM19 8l-2.5 6a2.8 2.8 0 0 0 5 0z"/>', // scales
    abroad: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3.2 3.5 14.8 0 18M12 3c-3.5 3.2-3.5 14.8 0 18"/>',
  };
  const icon = name => `<svg class="ic${name === 'gop' || name === 'dem' ? ' party' : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
  const iconed = (name, html) => (name ? icon(name) : '') + html;

  // A badge. With `f` a click filters the map. `compact` is the card form: icon only, with the words in the tooltip and
  // screen-reader label; it is for display only (the filter chips are the route to the same filters).
  function pill(label, color, { icon: ic, f = '', title = '', compact = false } = {}) {
    const cls = `pill c-${color}${compact ? ' only' : ''}`;
    if (compact) return `<span class="${cls}" role="img" aria-label="${esc(label)}" title="${esc(title || label)}">${iconed(ic, '')}</span>`;
    const tip = title ? ` title="${esc(title)}"` : '';
    return f ? `<button type="button" class="${cls}" data-f="${f}"${tip}>${iconed(ic, esc(label))}</button>` : `<span class="${cls}"${tip}>${iconed(ic, esc(label))}</span>`;
  }
  // Do the sections of a card's details start open? Closed unless the reader chose otherwise in Options.
  const detailsOpen = () => storage.get(STORE.details) === 'open';
  // A section of the details view: collapsible; `extra` (badges) sits beside the heading. It opens when `open` is set or the reader's option says so.
  // Colour stays on the icon (it matches the badge and the filter) and nowhere else, so the headings and bars are one neutral.
  const block = (color, head, body, ic, extra = '', open = false) => `<details class="dsec c-${color}"${open || detailsOpen() ? ' open' : ''}><summary class="h">${iconed(ic, head)}${extra}</summary>${body}</details>`;

  // Facets: one entry per kind of badge / detail block / filter chip. Most are plain data in facets.js (key, label, colour, icon, heading, chip name);
  // the few that need code (their own test or text) have it in FACET_LOGIC below. Fields of a facet:
  //   key + color + icon       identity (key is also the filter id and, by default, the node field it reads)
  //   label, desc              badge text and its legend description
  //   has(n), text(n)          whether a node gets the badge/block, and the text shown (default: n[key])
  //   head                     card dialog heading (string or fn); no head: no panel block
  //   lead                     show the badges inside the block heading too (government)
  //   chip                     the filter's name; chipId/chipTest make it a filter of its own
  //   filter(n)                what the filter matches (default: has)
  const facet = def => {
    const f = { has: n => n[def.key], text: n => n[def.key], ...def };
    if (f.label && def.badge !== false) {
      f.specs ||= [{ label: f.label, color: f.color, icon: f.icon, f: f.key, title: f.desc }];
      f.badges ||= n => f.has(n) ? f.specs : [];
    }
    return f;
  };
  const FACET_LOGIC = {
    gov: { has: n => n.gov, text: n => n.gov.text, specs: GOV.map(govSpec), badges: n => n.gov ? n.gov.kinds.map(k => govSpec(GOV_BY_KEY[k])) : [] },
    gop: { has: n => n.party === 'gop' || n.party === 'both', text: n => n.partyNote || 'Republican', partyBadge: true },
    dem: { has: n => n.party === 'dem' || n.party === 'both', text: n => n.partyNote || 'Democrat', partyBadge: true, inPanel: n => n.party === 'dem' },
  };
  // The order of the badges and of the blocks of a card's details: money first, then power, then politics, then the rest alphabetically (the order of facets.js).
  const FACETS = FACET_DEFS.map(d => facet({ ...d, ...FACET_LOGIC[d.key] }));

  // Filters: one per facet that has a chip and one per kind of government reach.
  const FILTERS = {};
  FACETS.filter(f => f.chip).forEach(f => {
    FILTERS[f.chipId || f.key] = { test: f.chipTest || f.filter || f.has, name: f.chip || f.label, color: f.color, icon: f.icon };
  });
  GOV.forEach(g => { FILTERS[`gov:${g.key}`] = { test: n => n.gov && n.gov.kinds.includes(g.key), name: g.reach, color: g.color, icon: g.icon }; });
  // The filter bar, left to right. A filter on its own is a chip; a group is a dropdown of checkboxes. Within a group any chosen option matches; a card must match every group that has a choice.
  const BAR = [
  // `fixed` filters are on every person's map; the others only appear when the person's map has at least one card that matches.
    { fixed: true, keys: ['fund'] },
    { fixed: true, id: 'power', name: 'Power', color: 'navy', icon: 'official', keys: GOV.map(g => `gov:${g.key}`) },
    { fixed: true, id: 'politics', name: 'Politics', color: 'slate', icon: 'politics', keys: ['gop', 'dem'] },
    { keys: ['pardon'] }, { keys: ['dropped'] }, { keys: ['foreign'] }, { keys: ['settle'] },
  ];

  const facetHtml = {
    pills: (n, only = () => true) => [...FACETS.filter(only)].sort((a, b) => !!b.partyBadge - !!a.partyBadge).flatMap(f => f.badges ? f.badges(n) : []).map(s => pill(s.label, s.color, { icon: s.icon, f: s.f, title: s.title, compact: true })).join(''),
    panel: n => FACETS.filter(f => f.head && f.has(n) && (!f.inPanel || f.inPanel(n))).map(f => { // a card marked for both parties shows one Party block
      const lead = f.lead ? f.badges(n).map(s => pill(s.label, s.color, { icon: s.icon, title: s.title })).join(' ') : '';
      return block(f.color, typeof f.head === 'function' ? f.head(n) : f.head, `<div class="body">${bulletList(f.text(n), f.commas, fmt)}</div>`, f.icon, lead);
    }).join(''),
  };

  // ---------- state ----------
  const stage = $('#stage'), ov = $('#ov'), cardDlg = $('#card'), cardBody = $('#cardBody'), searchBox = $('#q'), searchClear = $('#qClear');
  const els = {}; // node id -> card element
  let pinned = null, term = '', resizeFrame = 0;
  let pathTo = null, pathAvoid = true, currentPath = null, currentPaths = null; // 'how is A connected to B' state

  // ---------- help panel ----------
  const NARROW = matchMedia('(max-width: 700px)');
  const TOUCH = matchMedia('(hover: none)'); // no pointer to hover with: a tap has to do the reading
  let armed = null; // the bubble in the connection graph that a first tap has already read
  // where focus was when a dialog opened, so it can go back there when the dialog closes
  const openers = new Map();
  const remember = d => { if (!d.open) openers.set(d, document.activeElement); };
  const openModal = d => { remember(d); if (!d.open) d.showModal(); };
  // The help panel opens beside the map on a wide screen (the map makes room for it) and as a modal on a phone; a card's details open as a panel too.
  const openPanel = d => { remember(d); if (!d.open) { if (NARROW.matches) d.showModal(); else d.show(); } };
  const helpPanel = $('#helpPanel');
  const toggleHelp = () => { if (helpPanel.open) helpPanel.close(); else openPanel(helpPanel); };

  // ---------- legend and filter chips ----------
  // Arrowhead for each kind of connection: a filled triangle, an outlined triangle, an open line arrow, or none (plain = mutual).
  const HEAD = { strong: 'solid', normal: 'hollow', weak: 'line', plain: null };
  const arrowPath = { solid: 'M0,0 L10,5 L0,10 z', line: 'M1.5,1 L8.5,5 L1.5,9', hollow: 'M1.5,1 L8.5,5 L1.5,9 z' };
  // An arrowhead as an SVG marker. It scales with the line's stroke width, so a close tie's head is twice the size of a tie's.
  const markerSvg = (id, head, cat) => `<marker id="${id}" class="cat-${cat} ${head}" viewBox="0 0 10 10" refX="${head === 'solid' ? 8 : 9}" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="${arrowPath[head]}"/></marker>`;
  // a small drawing of one connection style for the legend, built from the same markers and CSS as the map so it always matches
  const sampleLine = kind => {
    const head = HEAD[kind], id = `lg-${kind}`;
    return `<svg class="ln" viewBox="0 0 48 20" aria-hidden="true">${head ? `<defs>${markerSvg(id, head, 'oth')}</defs>` : ''}`
      + `<path class="edge ${kind} cat-oth" d="M2,10 H${kind === 'strong' ? 42 : 46}"${head ? ` marker-end="url(#${id})"` : ''}/></svg>`;
  };
  function renderLegend() {
    const row = (title, items) => `<div class="lrow"><b>${title}</b><div class="litems">${items.join('')}</div></div>`;
    const lg = (mark, desc) => `<span class="lg">${mark}${desc}</span>`;
    $('#legend').innerHTML =
      row('Marks', [
        lg('<span class="wk">underlined</span>', 'Link for a name in the text'),
      ]) +
      row('Lines', [
        lg(sampleLine('strong'), 'Close tie: founder, funder, mentor'),
        lg(sampleLine('normal'), 'Tie: influence, support or role'),
        lg(sampleLine('weak'), 'Looser or critical tie'),
        lg(sampleLine('plain'), 'Mutual or peer tie (no arrow)'),
      ]);
  }
  // the person picker: the current person's portrait and name, and a menu of everyone with a map (each is a page of its own)
  const picker = () => {
    // listed by last name (a "Jr." does not count), then by full name, so the Trump family sit together; people.js keeps its own order because the first entry is the home page
    const last = p => p.name.replace(/\s+(Jr|Sr)\.?$/, '').split(' ').pop();
    const who = (typeof DIRECTORY === 'undefined' ? [] : [...DIRECTORY]).sort((a, b) => last(a).localeCompare(last(b)) || a.name.localeCompare(b.name)), me = who.find(p => p.hub === HUB) || { name: N[HUB].name };
    const item = p => `<a class="opt" href="${esc(p.href)}"${p === me ? ' aria-current="page"' : ''}>${p.pic ? `<img class="pic" src="img/${esc(p.hub)}.webp" alt="" width="24" height="24" loading="lazy">` : `<span class="pic mono" aria-hidden="true">${esc(initials(p.name))}</span>`}<span>${esc(p.name)}</span></a>`;
    return `<div class="dd who"><button type="button" class="btn chip parent who-btn" data-dd="who" aria-expanded="false" aria-controls="dd-who" title="Choose whose network to show"><span>${esc(me.name)}</span></button>`
      + `<div class="ddmenu" id="dd-who" role="group" aria-label="Person" hidden>${who.map(item).join('')}</div></div>`;
  };
  // A key to the badges on the cards: the same coloured badges, with their words, for the ones this map uses (in the order a card shows them).
  function renderKey() {
    const seen = new Set(), specs = [];
    FACETS.forEach(f => Object.values(N).forEach(n => (f.badges ? f.badges(n) : []).forEach(sp => { if (!seen.has(sp.label)) { seen.add(sp.label); specs.push(sp); } })));
    $('#key').innerHTML = '<span class="kt">Badges on cards:</span> ' + specs.map(sp => pill(sp.label, sp.color, { icon: sp.icon, title: sp.title })).join(' ');
  }
  function renderChips() {
    const chip = k => `<button class="btn chip tinted c-${FILTERS[k].color}" data-f="${k}">${iconed(FILTERS[k].icon, esc(FILTERS[k].name))}</button>`;
    const option = k => `<label class="opt c-${FILTERS[k].color}"><input type="checkbox" data-f="${k}">${iconed(FILTERS[k].icon, `<span>${esc(FILTERS[k].name)}</span>`)}<span class="fig">${countWhere(FILTERS[k].test)}</span></label>`;
    const dropdown = g => `<div class="dd c-${g.color}"><button type="button" class="btn chip tinted parent" data-dd="${g.id}" aria-expanded="false" aria-controls="dd-${g.id}">${iconed(g.icon, esc(g.name))}<span class="dd-n"></span></button>`
      + `<div class="ddmenu" id="dd-${g.id}" role="group" aria-label="${esc(g.name)}" hidden>${g.keys.map(option).join('')}</div></div>`;
    // the funnel button in the header is only shown on a phone, where it opens and closes the chips (see styles.css)
    $('#helpBtn').insertAdjacentHTML('beforebegin', `<button type="button" class="btn ftoggle" id="fToggle" aria-expanded="false" aria-controls="filters" aria-label="Filters" title="Filters">${icon('filter')}<span class="dd-n" aria-hidden="true"></span></button>`);
    // the person picker comes first, then the fixed filters, then the ones that suit this person; a thin rule (a line break on a phone) separates the three groups
    const sep = '<span class="sep" aria-hidden="true"></span>';
    const shown = BAR.filter(g => g.fixed || g.keys.some(k => countWhere(FILTERS[k].test)));
    const fixed = shown.filter(g => g.fixed), tailored = shown.filter(g => !g.fixed), part = g => g.id ? dropdown(g) : chip(g.keys[0]);
    $('#filters').insertAdjacentHTML('beforeend', picker() + sep + fixed.map(part).join('') + (tailored.length ? sep + tailored.map(part).join('') : '') + '<span id="count" class="count" aria-live="polite"></span>');
  }
  // The chosen filters: any number. Everything that sets a filter (chips, checkboxes, badges, counts) shows which ones are active.
  const sel = new Set();
  const matchesSet = (n, set) => BAR.every(g => { const on = g.keys.filter(k => set.has(k)); return !on.length || on.some(k => FILTERS[k].test(n)); });
  const matchesFilters = n => matchesSet(n, sel);
  // a filter that would leave no cards, given the others already chosen, is greyed (it can still be chosen)
  const leavesNone = k => !Object.values(N).some(n => matchesSet(n, new Set([...sel, k])));
  const syncButtons = () => {
    $$('[data-f]').forEach(b => {
      const on = sel.has(b.dataset.f);
      b.classList.toggle('on', on);
      if (b.type === 'checkbox') b.checked = on;
      else if (b.classList.contains('chip')) b.setAttribute('aria-pressed', on);
      const none = !on && sel.size > 0 && leavesNone(b.dataset.f);
      (b.closest('.opt') || b).classList.toggle('none', none);
      (b.closest('.opt') || b).title = none ? 'No cards match with the filters already chosen' : '';
    });
    $('#fToggle .dd-n').textContent = sel.size || '';
    $('#fToggle').setAttribute('aria-label', sel.size ? `Filters (${sel.size} on)` : 'Filters');
    BAR.filter(g => g.id).forEach(g => { // a dropdown's button shows how many of its options are on
      const n = g.keys.filter(k => sel.has(k)).length, btn = $(`[data-dd="${g.id}"]`);
      btn.classList.toggle('on', n > 0);
      btn.classList.toggle('none', !n && sel.size > 0 && g.keys.every(k => leavesNone(k)));
      btn.querySelector('.dd-n').textContent = n ? `(${n})` : '';
    });
  };
  // open the named dropdown, or close it if it is open; no name closes them all
  const menuOpen = () => $('.ddmenu:not([hidden])');
  function toggleMenu(id) {
    $$('.ddmenu').forEach(m => {
      const open = m.hidden && m.id === `dd-${id}`;
      m.hidden = !open;
      $(`[data-dd="${m.id.slice(3)}"]`).setAttribute('aria-expanded', open);
    });
  }

  // ---------- cards and sections ----------
  // A person's portrait: a round photo when a freely licensed one exists, otherwise their initials in the card's colour.
  const PERSON = new Set(PEOPLE);
  const initials = name => name.replace(/^(Lord|Fr\.|Dr\.)\s+/, '').split(/\s+/).filter(w => /^\p{L}/u.test(w)).map((w, i, a) => i === 0 || i === a.length - 1 ? w[0] : '').join('');
  const avatar = (id, cls = '', size = 36, extra = 'loading="lazy"') => PICS[id]
    ? `<img class="pic${cls}" src="img/${id}.webp" alt="" width="${size}" height="${size}" ${extra}>`
    : `<span class="pic mono${cls}" aria-hidden="true">${esc(initials(N[id].name))}</span>`;
  const portrait = n => PERSON.has(n.id) ? avatar(n.id, '', 112, `${n.id === HUB ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"`) : '';
  // The small round links of a card: the Wikipedia "W", then the card's own link. `cls` places them (corner of the card, or beside the name in the dialog).
  const cornerLink = (url, mark, title, cls) => extLink(`wp${cls ? ' ' + cls : ''}`, url, mark, `title="${esc(title)}" aria-label="${esc(title)}${NEW_TAB}"`);
  const cornerLinks = (n, cls = '') => (n.wiki ? cornerLink(n.wiki, 'W', `Wikipedia article: ${n.name}`, cls) : '')
    + (n.link ? cornerLink(n.link.u, EXT, n.link.l, cls || (n.wiki ? 'alt' : '')) : '');
  // A card's relationship line leaves out the dates the details view keeps: a parenthesised date or range, "in 2018" or "since Nov 2025", and a bare range like 2025-26.
  const BRIEF = [/\s*\((?:[A-Z][a-z]{2}\s)?\d{4}(?:[-–]\d{2,4})?\)/g, /\s+(?:in|since)\s+(?:[A-Z][a-z]{2}\s)?\d{4}(?=[;,.)]|\s|$)/g, /\s+\d{4}[-–]\d{2,4}(?=[;,.]|$)/g];
  const brief = text => BRIEF.reduce((t, re) => t.replace(re, ''), text).replace(/\s+([;,])/g, '$1').trim();
  const subText = n => fmt(n.sub.join(' · '));
  function card(n, { cls = '', tail = '' } = {}) {
    const flags = cls || '';
    const hero = cls.includes('hero'); // the hub card has no row of badges: its portrait sits beside the name, its companies under it
    const pills = hero ? '' : facetHtml.pills(n), party = hero ? facetHtml.pills(n, f => f.partyBadge) : ''; // badges along the bottom, the party badge first; the hub shows only its party badge, in its corner
    const title = `<div class="t"><button type="button" class="n">${esc(n.name)}</button>` + (n.sub.length ? `<div class="s">${plain(n.sub.join(' · '))}</div>` : '') + (hero && n.cos ? `<div class="r">${plain(n.cos)}</div>` : '') + '</div>';
    const badges = pills ? `<div class="pills">${pills}</div>` : '';
    return `<div class="card cat-${n.cat} ${flags}" data-id="${esc(n.id)}">`
      + (hero ? `<button type="button" id="overviewBtn" class="netbtn" title="Every card and link on this map at once (O)" aria-haspopup="dialog"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M12 7l-6 9M12 7l6 9M7 18h10"/></svg>${esc(DATA.hubShort || n.name)}'s network</button>` : '')
      + (hero && PICS[n.id] ? `<img class="herobg" src="img/${n.id}-lg.webp" alt="" width="240" height="240" fetchpriority="high" decoding="async">` : '')
      + `<div class="hd">${portrait(n)}${title}${party ? `<span class="party">${party}</span>` : ''}</div>`
      + (n.hook || rel[n.id] ? `<div class="r">${plain(n.hook || brief(rel[n.id]))}</div>` : '') // the card's one-line hook; a card without one shows its tie to the hub
      + badges
      + tail + '</div>';
  }
  const stat = (g, count) => `<button class="stat" data-f="gov:${g.key}"><b>${count}</b> ${g.reach.toLowerCase()}</button>`;

  function renderStage() {
    const totals = N[HUB].totals ? `<p class="totals">${N[HUB].totals.map(([label, text]) => `<span class="rh">${esc(label)}</span> ${plain(text).replace(/\d[\d,.]*%/g, '<b>$&</b>')}`).join(' <span class="arr" aria-hidden="true">&rarr;</span> ')}</p>` : ''; // spending, then what came back
    const reach = `<p class="reach"><span class="rh">${esc(DATA.reachLabel || 'Reach into government')}:</span> `
      + GOV.map(g => stat(g, countWhere(FILTERS[`gov:${g.key}`].test))).join(' <span aria-hidden="true">&middot;</span> ')
      + `</p>`;
    const hub = N[HUB];
    const groups = SECTIONS.map(([k]) => [k, Object.values(N).filter(n => n.cat === k)]).filter(([, ns]) => ns.length);
    // One grid of equal cards, no boxes around the groups (placeTabs names each group on its first card).
    const cells = groups.flatMap(([, ns]) => ns.map(n => card(n))).join('');
    stage.insertAdjacentHTML('afterbegin', card(hub, { cls: 'hero', tail: totals + reach }) + cells);
    $$('.card').forEach(c => { els[c.dataset.id] = c; });
    placeTabs();
  }
  // A group's name is a tab on the top edge of its first card that is showing, so a filter keeps a name above each run of cards.
  function placeTabs() {
    const first = {};
    $$('#stage .card:not(.gone)').forEach(c => { const k = N[c.dataset.id].cat; if (k !== N[HUB].cat && !first[k]) first[k] = c; });
    $$('.glabel').forEach(t => { if (first[t.dataset.cat] !== t.parentElement) t.remove(); });
    Object.entries(first).forEach(([k, c]) => { if (!c.querySelector(':scope > .glabel')) c.insertAdjacentHTML('afterbegin', `<span class="glabel" data-cat="${k}" title="${esc(CAT[k])}">${esc(CAT[k])}</span>`); });
  }

  // ---------- connection lines ----------
  // Each line is a quadratic curve between two cards' centres, trimmed so it starts and ends on the cards' borders.
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const inside = (r, [x, y]) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  // Binary-search the parameter where the curve crosses a card's border. `from` is the t known to be inside the card
  // and `to` a t outside it; returns the t nearest the border on the outside.
  function crossing(point, rect, from, to) {
    for (let i = 0; i < 18; i++) {
      const mid = (from + to) / 2;
      if (inside(rect, point(mid))) from = mid; else to = mid;
    }
    return to;
  }
  // the arrowhead marker an edge needs (one per head shape and colour), and the <defs> content for a list of edges
  const headId = e => HEAD[e.kind] && `${HEAD[e.kind]}-${edgeCat(e)}`;
  const markerDefs = (list, prefix = '') => [...new Set(list.map(headId).filter(Boolean))].map(id => markerSvg(prefix + id, ...id.split('-'))).join('');
  function edgeSvg(e, i, boxOf) {
    const cat = edgeCat(e), ra = boxOf(e.a), rb = boxOf(e.b);
    const A = [ra.x + ra.w / 2, ra.y + ra.h / 2], B = [rb.x + rb.w / 2, rb.y + rb.h / 2];
    const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(BEND.max, len * BEND.ratio) * (i % 2 ? 1 : -1); // alternate curve direction so parallel lines don't overlap
    const C = [(A[0] + B[0]) / 2 - dy / len * bend, (A[1] + B[1]) / 2 + dx / len * bend];
    const point = t => lerp(lerp(A, C, t), lerp(C, B, t), t);
    // keep only the part of the curve between the two borders (the whole curve if the cards overlap)
    let t0 = crossing(point, ra, 0, 1), t1 = 1 - crossing(t => point(1 - t), rb, 0, 1); // searched over the whole curve: the Thiel card is big enough to hold its midpoint
    if (t0 >= t1) { t0 = 0; t1 = 1; }
    const P0 = point(t0), P2 = point(t1);
    const P1 = lerp(P0, lerp(C, B, t0), (t1 - t0) / (1 - t0)); // control point of the trimmed segment
    const marker = headId(e) ? ` marker-end="url(#${headId(e)})"` : '';
    return `<path class="edge ${e.kind} cat-${cat}" d="M${P0[0]},${P0[1]} Q${P1[0]},${P1[1]} ${P2[0]},${P2[1]}"${marker}/>`;
  }
  // The hub has dozens of connections; drawn all at once they are a tangle nobody can read. Its card spotlights its neighbours without lines,
  // and each neighbour draws its own line to the hub when hovered or selected.
  const draw = id => { offFor = { id, list: isHub(id) ? [] : mapConsOf(id).filter(e => shown(other(e, id))) }; refreshLines(); };
  // `targets` maps a card id to another element the line should end at instead (the pill that stands in for a card scrolled out of view)
  function drawEdges(list, targets = {}) {
    ov.setAttribute('width', stage.scrollWidth); ov.setAttribute('height', stage.scrollHeight);
    // read every position first (one stage rect, one rect per card), then build the markup
    const origin = stage.getBoundingClientRect(), boxes = {};
    const boxOf = nid => boxes[nid] ||= (r => ({ x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height }))((targets[nid] || els[nid]).getBoundingClientRect());
    const paths = list.map((e, i) => edgeSvg(e, i, boxOf));
    ov.innerHTML = `<defs>${markerDefs(list)}</defs>${paths.join('')}`; // every line runs over the cards so it is easy to see
  }

  // While a card's connections are drawn, the ones whose cards have scrolled out of view are named in a strip at the top or bottom of the page,
  // with an arrow showing which way the tie runs (these are cues only: they ignore the pointer).
  let offFor = null;
  const viewEl = $('#view'), offUp = $('#offUp'), offDown = $('#offDown');
  const OFF_MAX = 6;
  const offPill = (e, id, up) => {
    const o = other(e, id), n = N[o];
    const toward = e.kind === 'plain' ? '&#8597;' : (e.a === id) === up ? '&#8593;' : '&#8595;'; // the arrow points the way the tie runs
    return `<span class="offpill cat-${n.cat}" data-pill="${esc(o)}">${avatar(o, ' sm', 34, '')}<b>${esc(n.name)}</b><i>${toward}</i></span>`;
  };
  function showOffscreen() {
    const up = [], down = [];
    if (offFor && !pinned) { // a pinned card has its dialog open: no strips behind it
      const v = viewEl.getBoundingClientRect();
      offFor.list.forEach(e => {
        const el = els[other(e, offFor.id)];
        if (!el) return;
        const r = (el.querySelector('.n') || el).getBoundingClientRect(); // the name, not the whole card: a card whose name has scrolled away counts as off screen
        if (r.bottom < v.top) up.push(e); else if (r.top > v.bottom) down.push(e);
      });
    }
    const fill = (box, list, isUp) => {
      box.innerHTML = list.slice(0, OFF_MAX).map(e => offPill(e, offFor.id, isUp)).join('') + (list.length > OFF_MAX ? `<span class="offpill more">+${list.length - OFF_MAX} more</span>` : '');
      box.hidden = !list.length;
    };
    fill(offUp, up, true); fill(offDown, down, false);
    const pills = {};
    [offUp, offDown].forEach(box => box.querySelectorAll('[data-pill]').forEach(p => { pills[p.dataset.pill] = p; }));
    return pills;
  }
  // the lines of the card being previewed: those to cards out of view end at their pills, so redraw whenever the page scrolls
  function refreshLines() {
    const pills = showOffscreen();
    if (offFor) drawEdges(offFor.list, pills);
  }
  let offQueued = false;
  viewEl.addEventListener('scroll', () => { if (offFor && !offQueued) { offQueued = true; requestAnimationFrame(() => { offQueued = false; refreshLines(); }); } }, { passive: true });

  // ---------- dimming, filtering, pinning ----------
  // The hub never dims: the government counts inside its card are controls and must stay readable.
  // `hide` removes the others from the layout (filters and search, so the matches close up at the top); otherwise they are only greyed.
  const setDim = (show, hide = false) => {
    Object.entries(els).forEach(([id, el]) => {
      const out = !!show && !show.has(id) && !isHub(id);
      el.classList.toggle('gone', out && hide);
      el.classList.toggle('dim', out && !hide);
    });
    placeTabs();
  };
  // Hovering greys the cards outside the spotlight but never moves anything (a card that moved from under the pointer would flicker); cards a filter hid stay hidden.
  const dimOthers = show => Object.entries(els).forEach(([id, el]) => el.classList.toggle('dim', !!show && !show.has(id) && !isHub(id) && !el.classList.contains('gone')));
  const shown = id => els[id] && !els[id].classList.contains('gone');
  function neighbours(id) { const s = new Set([id]); mapConsOf(id).forEach(e => s.add(other(e, id))); return s; }
  // everything a search can match on a card, including its connection labels and badge names
  const HAYSTACKS = {};
  const haystack = n => HAYSTACKS[n.id] ||= [n.name, n.hook, n.story, n.sub.join(' '), rel[n.id], ...consOf(n.id).map(e => e.label),
    ...FACETS.filter(f => f.has(n)).map(f => f.text(n)), ...FACETS.flatMap(f => f.badges ? f.badges(n).map(s => s.label) : [])].filter(Boolean).join(' ').toLowerCase();
  const TOTAL = Object.keys(N).length;
  const showCount = k => {
    const name = sel.size ? `${[...sel].map(f => esc(FILTERS[f].name)).join(' + ')} · ` : '';
    // the matches are shown by the cards themselves, so only "no matches" is written on screen; a screen reader hears the count
    $('#count').innerHTML = k === null ? '' : `<span class="${k ? 'sr' : ''}">${name}${k ? `${k} of ${TOTAL} shown` : 'No matches'}</span> <button type="button" class="linkbtn" data-clear>Clear</button>`;
  };
  function applyFilter() {
    if (pinned) return;
    const t = term.trim().toLowerCase();
    if (!sel.size && !t) { setDim(null); showCount(null); return; }
    const hits = Object.values(N).filter(n => matchesFilters(n) && (!t || haystack(n).includes(t))).map(n => n.id);
    setDim(new Set(hits), true);
    showCount(hits.length);
  }
  const reset = () => { ov.innerHTML = ''; offFor = null; showOffscreen(); applyFilter(); };
  function unpin() {
    pinned = pathTo = currentPath = currentPaths = null;
    $$('.card.sel').forEach(c => { c.classList.remove('sel'); c.querySelector('.n').removeAttribute('aria-pressed'); });
  }
  function clearSelection() { unpin(); if (cardDlg.open) cardDlg.close(); reset(); syncUrl(); }
  const setFilter = k => { if (!sel.delete(k)) sel.add(k); syncButtons(); clearSelection(); }; // a filter is switched on or off and the rest stay as they were
  function resetAll() { sel.clear(); setTerm(''); syncButtons(); clearSelection(); } // Clear: no filters, no search
  function setTerm(value) { term = value; searchBox.value = value; searchClear.hidden = !value; } // the search text and its box, kept in step
  function pin(id) {
    unpin();
    pinned = id;
    els[id].classList.add('sel');
    els[id].querySelector('.n').setAttribute('aria-pressed', 'true');
    showCount(null);
    paintSelection();
    showDetails(id);
    openPanel(cardDlg);
    syncUrl();
  }
  // Spotlight what is selected: the chosen path between two cards, or one card's connections.
  function paintSelection() {
    if (!pinned) return;
    if (currentPath) { setDim(new Set(currentPath.nodes)); offFor = null; showOffscreen(); drawEdges(currentPath.edges); return; }
    setDim(neighbours(pinned));
    draw(pinned);
  }
  // hover or keyboard focus on a card: spotlight it and draw its connections (unless something is pinned)
  function previewCard(id) { dimOthers(neighbours(id)); draw(id); } // the filter's count stays put while a card is hovered

  // ---------- how is A connected to B ----------
  // Breadth-first search over the connections, ignoring their direction; optionally refusing to route through the hub.
  function findPath(from, to, avoidHub) {
    const prev = { [from]: null }, queue = [from];
    for (let i = 0; i < queue.length && !(to in prev); i++) {
      for (const e of consOf(queue[i])) {
        const o = other(e, queue[i]);
        if (o in prev || (avoidHub && isHub(o) && o !== to)) continue;
        prev[o] = { id: queue[i], e };
        queue.push(o);
      }
    }
    if (!(to in prev)) return null;
    const nodes = [to], edges = [];
    for (let id = to; prev[id]; id = prev[id].id) { nodes.unshift(prev[id].id); edges.unshift(prev[id].e); }
    return { nodes, edges };
  }
  const pathsFor = (a, b) => ({ any: findPath(a, b, false), avoid: isHub(a) || isHub(b) ? null : findPath(a, b, true) });
  function computePath() {
    currentPath = currentPaths = null;
    if (!pinned || !pathTo) return;
    currentPaths = pathsFor(pinned, pathTo);
    currentPath = (pathAvoid && currentPaths.avoid) || currentPaths.any;
  }
  function renderPath() {
    const box = $('#pathResult');
    if (!box) return;
    if (!currentPath) { box.innerHTML = pathTo ? '<p class="hint">No connection found.</p>' : ''; return; }
    const { any, avoid } = currentPaths;
    const steps = n => `${n} step${n === 1 ? '' : 's'}`;
    const viaHub = any.nodes.slice(1, -1).includes(HUB);
    const choice = (via, text, on) => `<button class="btn${on ? ' on' : ''}" data-via="${via}">${text}</button>`;
    const choices = avoid && viaHub
      ? `<div class="via">${choice('avoid', `Without ${HUB_SHORT} · ${steps(avoid.edges.length)}`, pathAvoid)}${choice('any', `Shortest · ${steps(any.edges.length)}, via ${HUB_SHORT}`, !pathAvoid)}</div>`
      : (viaHub ? `<p class="hint">Every route between them runs through ${HUB_SHORT}.</p>` : '');
    const hop = (e, from) => `<div class="hop">${arrow(e, from)} ${plain(e.label || 'connected')}</div>`;
    const list = currentPath.nodes.map((id, i) =>
      `<button class="btn con cat-${N[id].cat}" data-go="${esc(id)}"><b>${esc(N[id].name)}</b></button>` + (i < currentPath.edges.length ? hop(currentPath.edges[i], id) : '')).join('');
    box.innerHTML = `${choices}<p class="hint">${steps(currentPath.edges.length)}</p>${list}`;
  }
  function setPath(to) {
    pathTo = to || null;
    computePath();
    paintSelection();
    renderPath();
    const select = $('#pathSel');
    if (select) select.value = pathTo || '';
    syncUrl();
  }
  const pathBox = n => block('accent', `How is ${esc(n.name)} connected to…`,
    `<select id="pathSel" aria-label="Find the connection to another card"><option value="">Choose a card</option>`
    + Object.values(N).filter(x => x.id !== n.id).sort((x, y) => x.name.localeCompare(y.name)).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')
    + `</select><div id="pathResult"></div>`, undefined, '', !!pathTo);

  // ---------- the address bar mirrors the view, so any view can be shared ----------
  function syncUrl() {
    const p = new URLSearchParams();
    if (pinned) p.set('card', pinned);
    if (pathTo) { p.set('to', pathTo); if (!pathAvoid) p.set('via', 'any'); }
    if (sel.size) p.set('filter', [...sel].join(','));
    if (term.trim()) p.set('q', term.trim());
    const h = p.toString();
    history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : ''));
  }
  function applyHash() {
    const p = new URLSearchParams(location.hash.slice(1)), card = p.get('card'), to = p.get('to');
    sel.clear();
    (p.get('filter') || '').split(',').filter(k => FILTERS[k]).forEach(k => sel.add(k));
    setTerm(p.get('q') || '');
    pathAvoid = p.get('via') !== 'any';
    syncButtons();
    clearSelection();
    if (card && els[card]) { pin(card); if (to && els[to] && to !== card) setPath(to); }
  }

  // ---------- card dialog ----------
  const sourcesHtml = n => n.sources && n.sources.length
    ? block('accent', 'Sources',
      `<ul class="blist">${n.sources.map(s => '<li>' + extLink('srcl', s.u, `${plain(s.l)}<span class="ext" aria-hidden="true">${EXT}</span>`
        + `<span class="sr">${NEW_TAB}</span>`) + '</li>').join('')}</ul>`
      + `<div class="hint fine">Some links may require an account.</div>`)
    : '';

  // The connections of one card as a star: the card in the middle, each connected card on an ellipse around it.
  // Written by hand (a star needs no layout engine, and the strict policy rules out a library loaded from elsewhere).
  const GRAPH = { w: 880, h: 500, rx: 270, ry: 180, r: 21, rc: 38, maxNodes: DATA.graphMax || 16 }; // size, ellipse radii, bubble radii, most bubbles on the ring (a card with more is shown grouped instead; a data file can set graphMax)
  const nameLines = name => {
    if (name.length <= 14 || !name.includes(' ')) return [name];
    const mid = name.length / 2, spaces = [...name].map((c, i) => c === ' ' ? i : -1).filter(i => i >= 0);
    const at = spaces.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    return [name.slice(0, at), name.slice(at + 1)];
  };
  const bubble = (id, x, y, r) => {
    const face = PICS[id]
      ? `<clipPath id="gc-${id}"><circle cx="${x}" cy="${y}" r="${r - 2}"/></clipPath><image href="img/${id}.webp" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#gc-${id})"/>`
      : ''; // no initials: text inside the link would have to be part of its accessible name
    return `<circle class="bub" cx="${x}" cy="${y}" r="${r}"/>${face}<circle class="rim" cx="${x}" cy="${y}" r="${r}"/>`;
  };
  // Initials for a person with no photo. Kept out of the link itself (text inside a link must be part of its accessible name), so the outer ones sit in their own aria-hidden layer that ignores the pointer.
  const mono = (id, x, y, cls = '') => PICS[id] || !PERSON.has(id) ? '' : `<text class="ini ${cls}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${esc(initials(N[id].name))}</text>`;
  const GRAPH_HINT = TOUCH.matches ? 'Tap a bubble to see how it connects; tap it again to open its card.' : 'Hover or focus a bubble to see how it connects; select it to open its card.';
  function connectionGraph(id) {
    const cons = consOf(id), k = cons.length, { r, rc, w, h } = GRAPH, cx = w / 2, cy = h / 2;
    const spots = cons.map((e, i) => {
      const a = k === 1 ? 0 : -Math.PI / 2 + 2 * Math.PI * i / k;
      return { e, a, x: cx + GRAPH.rx * Math.cos(a), y: cy + GRAPH.ry * Math.sin(a) };
    });
    const lines = spots.map(({ e, x, y }) => {
      const cat = edgeCat(e);
      // the line runs from the one acting to the other, trimmed to the bubble edges
      const from = e.a === id ? [cx, cy, rc] : [x, y, r], to = e.a === id ? [x, y, r] : [cx, cy, rc];
      const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      return `<path class="edge ${e.kind} cat-${cat}" d="M${from[0] + ux * (from[2] + 2)},${from[1] + uy * (from[2] + 2)} L${to[0] - ux * (to[2] + 2)},${to[1] - uy * (to[2] + 2)}"${headId(e) ? ` marker-end="url(#dg-${headId(e)})"` : ''}/>`;
    }).join('');
    const nodes = spots.map(({ e, a, x, y }) => {
      const o = other(e, id), n = N[o], s = Math.sin(a), c = Math.cos(a), parts = nameLines(n.name);
      const below = s > .7, above = s < -.7, side = !below && !above;
      const lx = side ? x + (c > 0 ? 1 : -1) * (r + 8) : x, ly = (below ? y + r + 17 : above ? y - r - 8 - 18 * (parts.length - 1) : y - 9 * (parts.length - 1));
      const anchor = side ? (c > 0 ? 'start' : 'end') : 'middle';
      const label = parts.map((t, i) => `<tspan x="${lx}" dy="${i ? 18 : 0}">${esc(t)}${i < parts.length - 1 ? ' ' : ''}</tspan>`).join(''); // the space the name was split at stays in the text, so a screen reader and the name check read "Donald Trump Jr." and not "Donald TrumpJr."
      const cap = `${arrow(e, id)} ${esc(n.name)}: ${plain(e.label || '')}`;
      return `<g class="gnode cat-${n.cat}" data-go="${esc(o)}" data-cap="${esc(cap)}" tabindex="0" role="link" aria-label="${esc(n.name)}: ${esc(e.label || '')}">${bubble(o, x, y, r)}<text class="lbl" aria-hidden="true" x="${lx}" y="${ly}" text-anchor="${anchor}" dominant-baseline="middle">${label}</text></g>`;
    }).join('');
    return `<svg class="graph cat-${N[id].cat}" viewBox="0 0 ${w} ${h}" role="group" aria-label="Connections of ${esc(N[id].name)}"><defs>${markerDefs(cons, 'dg-')}</defs>${lines}<g class="gnode centre" aria-hidden="true">${bubble(id, cx, cy, rc)}${mono(id, cx, cy, 'big')}</g>${nodes}<g class="inis" aria-hidden="true">${spots.map(({ e, x, y }) => mono(other(e, id), x, y)).join('')}</g></svg>`
      + `<div class="gcap" aria-hidden="true" data-idle="${GRAPH_HINT}">${GRAPH_HINT}</div>`;
  }
  // A crowd of connections (the hub has dozens) is grouped by the kind of tie instead, money first: a star chart stops being readable past about 16.
  const EDGE_TYPES = DATA.edgeTypes || [];
  const KIND_ORDER = { strong: 0, normal: 1, weak: 2, plain: 3 };
  const tile = (e, id) => {
    const o = other(e, id), n = N[o];
    return `<button class="btn tile k-${e.kind} cat-${n.cat}" data-go="${esc(o)}">${avatar(o, ' sm')}<span class="tx"><b>${esc(n.name)}</b><span>${arrow(e, id)} ${plain(e.label || '')}</span></span></button>`;
  };
  const groupedConnections = id => {
    const by = {};
    consOf(id).forEach(e => (by[e.type || 'other'] ||= []).push(e));
    return '<div class="groups">' + [...EDGE_TYPES, ['other', 'Other connections']].filter(([k]) => by[k]).map(([k, label]) =>
      `<section class="grp"><h3>${esc(label)} <span class="n">(${by[k].length})</span></h3><div class="tiles">${
        by[k].sort((p, q) => KIND_ORDER[p.kind] - KIND_ORDER[q.kind] || N[other(p, id)].name.localeCompare(N[other(q, id)].name)).map(e => tile(e, id)).join('')}</div></section>`).join('') + '</div>';
  };
  // the graph for a card with a handful of connections (its bubbles are links, reachable by keyboard); a crowd is grouped
  const connectionsHtml = id => {
    const cons = consOf(id);
    if (cons.length > GRAPH.maxNodes) return groupedConnections(id);
    return cons.length ? connectionGraph(id) : '';
  };
  // the larger portrait in the card dialog, with its credit (the licences ask for one)
  const portraitCredit = id => {
    const c = PICS[id];
    return c ? `<figure class="dpic cat-${N[id].cat}"><img src="img/${id}-lg.webp" alt="" width="240" height="240">`
      + `<figcaption>Photo: ${c[2] ? extLink('', c[2], `${esc(c[0])}<span class="sr">${NEW_TAB}</span>`) : esc(c[0])}${c[1] ? ', ' + esc(c[1]) : ''}</figcaption></figure>` : '';
  };
  // a person with a map of their own, or a card on another person's map, links across (the other map's hub opens its home page)
  const alsoLink = n => [].concat(n.also || []).map(id => (typeof DIRECTORY === 'undefined' ? [] : DIRECTORY).find(p => p.id === id)).filter(Boolean)
    .map(o => `<div class="also"><a href="${esc(o.hub === n.id ? o.href : `${o.href}#card=${n.id}`)}">Also on the ${esc(o.name)} map</a></div>`).join('');
  function showDetails(id) {
    armed = null;
    const n = N[id], cons = consOf(id);
    const links = cornerLinks(n, 'inline'); // the same round links as on the card, beside the name, in the hub's plain style
    // the portrait gets a column of its own beside the name, the line under it and the hook; the story runs the full width below, so no text wraps round the photo
    const pic = portraitCredit(id) || (PERSON.has(id) ? `<figure class="dpic cat-${n.cat}"><span class="pic mono big" aria-hidden="true">${esc(initials(n.name))}</span></figure>` : ''); // no freely licensed photo: the initials in a circle, as on the card
    cardBody.innerHTML = `<div class="dhead${pic ? ' haspic' : ''}">${pic}<div class="dtext"><div class="dtitle"><h2 id="cardTitle">${esc(n.name)}</h2>${facetHtml.pills(n, f => f.partyBadge)}${n.id === HUB ? '' : `<span class="cat cat-${n.cat}">${CAT[n.cat] || ''}</span>`}${links}</div>`
      + (n.sub.length ? `<div class="hint">${subText(n)}</div>` : '')
      + (n.hook ? `<p class="dhook">${fmt(n.hook)}</p>` : '')
      + alsoLink(n)
      + '</div></div>'
      + (n.story ? `<p class="story">${fmt(n.story)}</p>` : '')
      + '<div class="dtools"><span class="dlabel">Details</span><button type="button" class="linkbtn" data-toggleall>Collapse all</button></div>'
      + facetHtml.panel(n)
      + pathBox(n)
      + block('mute', `Connections (${cons.length})`, connectionsHtml(id))
      + sourcesHtml(n)
      + extLink('wl', `${REPO}/issues/new?title=${encodeURIComponent('Correction: ' + n.name)}`, `Report a correction for this card ${EXT}`);
    cardBody.scrollTop = 0;
    syncToggleAll();
  }
  // "Collapse all" / "Expand all": the button offers whichever applies to the sections as they stand now
  const sections = () => [...cardBody.querySelectorAll('details.dsec')];
  const syncToggleAll = () => { const b = cardBody.querySelector('[data-toggleall]'); if (b) b.textContent = sections().some(d => d.open) ? 'Collapse all' : 'Expand all'; };
  cardBody.addEventListener('toggle', syncToggleAll, true); // `toggle` does not bubble, so listen while it travels down

  // ---------- start up ----------
  $('#ver').textContent = `Updated ${DATA.updates[0].date}`; // the date of the newest entry in the updates log (YYYY-MM-DD); the ?v= in index.html is only a cache-buster now
  // the version opens the log of data added, by date
  $('#updatesBody').innerHTML = `<h2 id="updatesTitle">Data updates</h2>` + DATA.updates.map(u => `<h3>${esc(new Date(u.date + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }))}</h3><ul>${u.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('');
  $('#ver').addEventListener('click', () => openModal($('#updates')));

  renderLegend();
  renderChips();
  renderKey();
  renderStage();
  syncButtons();

  // the dialogs: native <dialog> gives Esc-to-close and focus handling; a modal also closes on a click on its backdrop
  // A panel beside the map is not modal (the legend must stay usable), so the browser does not keep Tab inside it: wrap it round by hand.
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  function trapTab(e, d) {
    if (e.key !== 'Tab' || d.matches(':modal')) return;
    const items = [...d.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length), first = items[0], last = items[items.length - 1], at = document.activeElement;
    if (!first) return;
    if (!d.contains(at)) { first.focus(); e.preventDefault(); }
    else if (e.shiftKey && at === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && at === last) { first.focus(); e.preventDefault(); }
  }
  // ---------- overview: every card and link on one page ----------
  // One dot per card on a ring, grouped by category, with every link as a thin line (the hub's own links are fainter, there are dozens).
  // Hovering or focusing a dot draws its links bold and names its neighbours; selecting it opens the card. Dots the filters or the search leave out are faded.
  const overview = $('#overview'), ovMap = $('#ovMap'), ovCap = $('#ovCap');
  const OV = { size: 720, cx: 360, cy: 360, ring: 262, inner: 214 };
  const OV_BASE = { x: -40, y: 40, w: OV.size + 80, h: OV.size - 80 }, OV_ZMAX = 8; // the whole drawing in its own units, and the most the reader can zoom in
  let ovPos = {}, ovRank = {}, ovView = { z: 1, x: OV_BASE.x + OV_BASE.w / 2, y: OV_BASE.y + OV_BASE.h / 2 }, ovFrame = 0, ovDrag = null, ovSuppress = false;
  const OV_IDLE = ''; // the caption names the dot under the pointer, and is empty otherwise (the how-to is in the folded help)
  const f1 = x => x.toFixed(1);
  function renderOverview() {
    const cats = Object.keys(CAT).filter(c => c !== 'center'), ids = Object.keys(N).filter(id => !isHub(id));
    const order = cats.flatMap(c => ids.filter(id => N[id].cat === c)).concat(ids.filter(id => !cats.includes(N[id].cat)));
    const gap = 1.6, step = 2 * Math.PI / (order.length + gap * cats.length);
    const pos = { [HUB]: { x: OV.cx, y: OV.cy, a: 0 } };
    let slot = 0, last = null;
    order.forEach((id, i) => {
      if (N[id].cat !== last) { if (last !== null) slot += gap; last = N[id].cat; }
      const a = -Math.PI / 2 + (slot++) * step, r = order.length > 36 && i % 2 ? OV.inner : OV.ring; // a crowded ring alternates between two radii
      pos[id] = { x: OV.cx + r * Math.cos(a), y: OV.cy + r * Math.sin(a), a };
    });
    const t = term.trim().toLowerCase(), active = sel.size > 0 || !!t;
    const hit = n => !active || (matchesFilters(n) && (!t || haystack(n).includes(t)));
    const edges = E.map(e => {
      const hub = isHub(e.a) || isHub(e.b), into = hub && e.flow === 'in' && isHub(e.b) ? 'b' : hub && e.flow === 'in' ? 'a' : null;
      const A = pos[into === 'a' ? e.b : e.a], B = pos[into === 'a' ? e.a : e.b]; // a money line is drawn from the payer to the central figure
      const d = hub ? `M${f1(A.x)},${f1(A.y)} L${f1(B.x)},${f1(B.y)}`
        : `M${f1(A.x)},${f1(A.y)} Q${f1(OV.cx + (A.x + B.x - 2 * OV.cx) * .22)},${f1(OV.cy + (A.y + B.y - 2 * OV.cy) * .22)} ${f1(B.x)},${f1(B.y)}`; // a link bends toward the middle so it does not cross the dots
      const arrow = into ? `<path class="ovarr" data-a="${esc(e.a)}" data-b="${esc(e.b)}" data-x="${f1(A.x + (B.x - A.x) * .68)}" data-y="${f1(A.y + (B.y - A.y) * .68)}" data-t="${Math.atan2(B.y - A.y, B.x - A.x).toFixed(3)}"/><text class="ovusd" data-a="${esc(e.a)}" data-b="${esc(e.b)}" x="${f1(A.x + (B.x - A.x) * .42)}" y="${f1(A.y + (B.y - A.y) * .42)}" text-anchor="middle" dominant-baseline="central">$</text>` : ''; // a line arrow toward the central figure, and a dollar sign on the line
      return `<path class="ovedge ${e.kind}${hub ? ' hub' : ''}${into ? ' flow' : ''}" data-a="${esc(e.a)}" data-b="${esc(e.b)}" d="${d}"/>${arrow}`;
    }).join('');
    // the names show a few at a time, the best connected first; zooming in shows more (ovApply)
    ovPos = pos; ovRank = {};
    [...order].sort((a, b) => mapConsOf(b).length - mapConsOf(a).length).forEach((id, i) => { ovRank[id] = i; });
    const dot = id => {
      const n = N[id], p = pos[id], right = Math.cos(p.a) >= 0, hubDot = isHub(id), k = mapConsOf(id).length;
      const label = `<text class="ovlbl" x="${f1(p.x)}" y="${f1(p.y)}" text-anchor="${hubDot ? 'middle' : right ? 'start' : 'end'}">${esc(n.name)}</text>`;
      return `<g class="ovn cat-${n.cat}${hit(n) ? '' : ' off'}" data-id="${esc(id)}" tabindex="0" role="button" aria-label="${esc(n.name)}, ${k} connection${k === 1 ? '' : 's'}"><circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="8"/>${label}</g>`;
    };
    ovMap.innerHTML = `<svg role="group" aria-label="Every card and link on the map"><g>${edges}</g>${[HUB, ...order].map(dot).join('')}</svg>`;
    ovView = { z: 1, x: OV_BASE.x + OV_BASE.w / 2, y: OV_BASE.y + OV_BASE.h / 2 };
    ovApply();
    $('#ovKey').innerHTML = [...cats, 'center'].filter(c => CAT[c]).map(c => `<span class="cat-${c}"><i></i>${esc(CAT[c])}</span>`).join('')
      + (E.some(e => e.flow === 'in') ? '<span class="flowkey"><svg viewBox="0 0 26 10" aria-hidden="true"><path d="M1,5 H22"/><path d="M17,1.5 L22.5,5 L17,8.5"/><text x="9" y="8.3" text-anchor="middle">$</text></svg>Money to the central figure</span>' : '');
    $('#ovHelp').open = detailsOpen(); // the how-to follows the Options choice for the details
    $('#ovLegend').open = detailsOpen() || !matchMedia('(max-width: 640px)').matches; // the legend is a column beside the map, always open on a wide screen and following the Options choice on a phone // the how-to and the legend follow the Options choice for the details
    ovMap.classList.remove('focus'); ovCap.textContent = OV_IDLE;
  }
  // Zoom and pan: the view is a window on the drawing (its centre and a zoom from 1 to 8). Dots, names and lines keep a steady size on the screen,
  // and the more the reader zooms in, the more names are shown.
  const ovZoomEl = $('#ovZoom');
  const ovSvg = () => ovMap.querySelector('svg');
  const ovScale = () => { const svg = ovSvg(), r = svg.getBoundingClientRect(); return Math.min(r.width / (OV_BASE.w / ovView.z), r.height / (OV_BASE.h / ovView.z)) || 1; }; // screen pixels per drawing unit
  function ovApply() {
    const svg = ovSvg(); if (!svg) return;
    const v = ovView, w = OV_BASE.w / v.z, h = OV_BASE.h / v.z;
    v.x = Math.min(Math.max(v.x, OV_BASE.x + w / 2), OV_BASE.x + OV_BASE.w - w / 2); // the view stays on the drawing
    v.y = Math.min(Math.max(v.y, OV_BASE.y + h / 2), OV_BASE.y + OV_BASE.h - h / 2);
    svg.setAttribute('viewBox', `${f1(v.x - w / 2)} ${f1(v.y - h / 2)} ${f1(w)} ${f1(h)}`);
    const k = ovScale(), r = Math.min(18, 6 + 2.2 * (v.z - 1)) / k, fs = 12 / k;
    // Names are placed best connected first, and one is skipped if it would sit over a name already placed or over a dot, so a wider view shows few names and a close one shows many.
    // A name also waits its turn: a quarter of them at the start, all of them from 3x zoom.
    const rect = svg.getBoundingClientRect(), nodes = [...svg.querySelectorAll('.ovn')], rpx = r * k;
    const scr = p => ({ x: (p.x - v.x) * k + rect.width / 2, y: (p.y - v.y) * k + rect.height / 2 }); // a drawing point on the screen
    const everyName = on('names'), total = nodes.length, allowed = everyName ? total : Math.ceil(total * Math.min(1, .25 + (v.z - 1) * .375));
    const taken = nodes.map(g => { const s = scr(ovPos[g.dataset.id]); return { x0: s.x - rpx, x1: s.x + rpx, y0: s.y - rpx, y1: s.y + rpx }; }); // every dot is in the way
    const clash = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    const byRank = [...nodes].sort((a, b) => ovRank[a.dataset.id] - ovRank[b.dataset.id]), keep = new Set();
    byRank.forEach(g => {
      const id = g.dataset.id, p = ovPos[id], s = scr(p), hubDot = isHub(id), rr = (hubDot ? 1.7 : 1) * rpx, wd = g.querySelector('text').textContent.length * 6.6 + 6;
      const right = Math.cos(p.a) >= 0, box = hubDot ? { x0: s.x - wd / 2, x1: s.x + wd / 2, y0: s.y + rr, y1: s.y + rr + 14 }
        : { x0: right ? s.x + rr + 3 : s.x - rr - 3 - wd, x1: right ? s.x + rr + 3 + wd : s.x - rr - 3, y0: s.y - 7, y1: s.y + 7 };
      const onScreen = box.x1 > 0 && box.x0 < rect.width && box.y1 > 0 && box.y0 < rect.height;
      if (hubDot || (onScreen && keep.size < allowed && (everyName || !taken.some((o, i) => nodes[i] !== g && clash(box, o))))) { keep.add(g); taken.push(box); }
    });
    nodes.forEach(g => {
      const id = g.dataset.id, p = ovPos[id], hubDot = isHub(id), rr = hubDot ? r * 1.7 : r, t = g.querySelector('text');
      g.querySelector('circle').setAttribute('r', f1(rr));
      t.setAttribute('font-size', f1(fs)); t.setAttribute('stroke-width', f1(3 / k));
      if (hubDot) { t.setAttribute('x', f1(p.x)); t.setAttribute('y', f1(p.y + rr + fs * 1.1)); }
      else { const right = Math.cos(p.a) >= 0; t.setAttribute('x', f1(p.x + (right ? 1 : -1) * (rr + 4 / k))); t.setAttribute('y', f1(p.y + fs * .35)); }
      g.classList.toggle('lbl', keep.has(g));
    });
    svg.querySelectorAll('.ovarr').forEach(a => { // an arrowhead keeps its size on the screen, pointing along its line toward the central figure
      const x = +a.dataset.x, y = +a.dataset.y, t = +a.dataset.t, s = 6 / k, c = Math.cos(t), n = Math.sin(t), P = (u, w) => `${f1(x + (u * c - w * n) * s)},${f1(y + (u * n + w * c) * s)}`;
      a.setAttribute('d', `M${P(-1, 1.1)} L${P(1, 0)} L${P(-1, -1.1)}`);
    });
    svg.querySelectorAll('.ovusd').forEach(t => { t.setAttribute('font-size', f1(15 / k)); t.setAttribute('stroke-width', f1(3 / k)); });
    ovZoomEl.value = v.z; ovZoomEl.setAttribute('aria-valuetext', `${Math.round(v.z * 100)} percent`);
  }
  const ovLater = () => { cancelAnimationFrame(ovFrame); ovFrame = requestAnimationFrame(ovApply); };
  const ovToDrawing = (cx, cy) => new DOMPoint(cx, cy).matrixTransform(ovSvg().getScreenCTM().inverse());
  // zoom to z, keeping the drawing point under (cx, cy) where it is (the mouse pointer); no point means zoom on the middle of the view
  function ovSetZoom(z, cx, cy) {
    z = Math.min(OV_ZMAX, Math.max(1, z));
    const at = cx === undefined ? null : ovToDrawing(cx, cy);
    ovView.z = z; ovApply();
    if (at) { const now = ovToDrawing(cx, cy); ovView.x += at.x - now.x; ovView.y += at.y - now.y; ovApply(); }
  }
  ovMap.addEventListener('wheel', e => { e.preventDefault(); ovSetZoom(ovView.z * Math.exp(-e.deltaY * (e.deltaMode === 1 ? .05 : .0015)), e.clientX, e.clientY); }, { passive: false });
  ovZoomEl.addEventListener('input', () => ovSetZoom(+ovZoomEl.value));
  $('#ovIn').addEventListener('click', () => ovSetZoom(ovView.z + .75));
  $('#ovOut').addEventListener('click', () => ovSetZoom(ovView.z - .75));
  $('#ovReset').addEventListener('click', () => { ovView = { z: 1, x: OV_BASE.x + OV_BASE.w / 2, y: OV_BASE.y + OV_BASE.h / 2 }; ovApply(); });
  // dragging moves a zoomed view; a drag that ends on a dot must not open it
  ovMap.addEventListener('pointerdown', e => { if (e.button === 0 && ovView.z > 1) ovDrag = { x: e.clientX, y: e.clientY, vx: ovView.x, vy: ovView.y, id: e.pointerId, moved: false }; });
  ovMap.addEventListener('pointermove', e => {
    if (!ovDrag) return;
    const dx = e.clientX - ovDrag.x, dy = e.clientY - ovDrag.y;
    if (!ovDrag.moved) { if (Math.hypot(dx, dy) < 5) return; ovDrag.moved = true; ovMap.setPointerCapture(ovDrag.id); ovMap.classList.add('drag'); }
    const k = ovScale(); ovView.x = ovDrag.vx - dx / k; ovView.y = ovDrag.vy - dy / k; ovLater();
  });
  const ovDragEnd = () => { if (ovDrag && ovDrag.moved) { ovSuppress = true; setTimeout(() => { ovSuppress = false; }, 0); } ovDrag = null; ovMap.classList.remove('drag'); };
  ['pointerup', 'pointercancel'].forEach(t => ovMap.addEventListener(t, ovDragEnd));
  new ResizeObserver(ovLater).observe(ovMap);
  function ovFocus(id) {
    const near = new Set([id]);
    ovMap.querySelectorAll('.ovedge, .ovarr, .ovusd').forEach(p => { const on = p.dataset.a === id || p.dataset.b === id; p.classList.toggle('hot', on); if (on) { near.add(p.dataset.a); near.add(p.dataset.b); } });
    ovMap.querySelectorAll('.ovn').forEach(g => { g.classList.toggle('hot', g.dataset.id === id); g.classList.toggle('nb', g.dataset.id !== id && near.has(g.dataset.id)); });
    ovMap.classList.toggle('focus', !!id);
    const n = id && N[id], k = id ? mapConsOf(id).length : 0;
    ovCap.innerHTML = n ? `<b>${esc(n.name)}</b>, ${k} connection${k === 1 ? '' : 's'}${n.sub && n.sub[0] ? `. ${esc(n.sub[0])}` : ''}` : OV_IDLE;
  }
  const ovNode = el => el && el.closest ? el.closest('.ovn') : null;
  ['mouseover', 'focusin'].forEach(t => ovMap.addEventListener(t, e => { const g = ovNode(e.target); if (g) ovFocus(g.dataset.id); }));
  ['mouseout', 'focusout'].forEach(t => ovMap.addEventListener(t, e => { if (ovNode(e.target) && !ovNode(e.relatedTarget)) ovFocus(null); }));
  const ovOpen = g => { overview.close(); pin(g.dataset.id); };
  ovMap.addEventListener('click', e => { const g = ovNode(e.target); if (g && !ovSuppress) ovOpen(g); });
  ovMap.addEventListener('keydown', e => { const g = ovNode(e.target); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ovOpen(g); } });
  const toggleOverview = () => { if (overview.open) overview.close(); else { renderOverview(); openModal(overview); } };
  $('#overviewBtn').addEventListener('click', toggleOverview);

  [cardDlg, $('#updates'), $('#options'), helpPanel, overview].forEach(d => {
    d.addEventListener('keydown', e => trapTab(e, d));
    d.addEventListener('close', () => { // focus returns to where it was, unless the reader has moved it elsewhere (a filter chip, say)
      const o = openers.get(d), at = document.activeElement;
      openers.delete(d);
      if (o && o.isConnected && (at === document.body || d.contains(at))) o.focus({ preventScroll: true });
    });
    d.addEventListener('click', e => { if (e.target === d && d.matches(':modal')) d.close(); });
    d.querySelector('.x').addEventListener('click', () => d.close());
  });
  addEventListener('click', e => { if (e.target === document.body && cardDlg.open && !cardDlg.matches(':modal')) cardDlg.close(); }); // a click on the scrim behind the card
  cardDlg.addEventListener('close', () => { if (pinned) clearSelection(); }); // closed by the reader (not reopened for another card)
  $('#helpBody').innerHTML = $('#howto').innerHTML.replace(/{hub}/g, esc(HUB_SHORT)); // the how-to text names this map's person
  $('#helpBtn').addEventListener('click', toggleHelp);

  // keyboard shortcuts (ignored while typing)
  const keyActions = { '?': toggleHelp, o: toggleOverview, '/': () => { searchBox.focus(); searchBox.select(); }, escape: () => { const m = menuOpen(); if (m) { toggleMenu(null); $(`[data-dd="${m.id.slice(3)}"]`).focus(); } else if (pinned) clearSelection(); else if (helpPanel.open) helpPanel.close(); } }; // Esc closes the card on top first (clearSelection closes its dialog)
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.activeElement.matches('textarea, input:not([type=checkbox])')) return;
    const act = keyActions[e.key.toLowerCase()];
    if (act) { e.preventDefault(); act(); }
  });

  // Pointer and keyboard focus both preview a card. These events also fire when moving between a card's own children,
  // so act only when the pointer or focus actually enters or leaves a card.
  const cardOf = node => node && node.closest ? node.closest('.card') : null;
  [['mouseover', 'focusin', previewCard], ['mouseout', 'focusout', reset]].forEach(([pointerEvt, focusEvt, handler]) => {
    [pointerEvt, focusEvt].forEach(type => document.addEventListener(type, e => {
      const c = cardOf(e.target);
      if (c && !pinned && c !== cardOf(e.relatedTarget)) handler(c.dataset.id);
    }));
  });

  document.addEventListener('change', e => { if (e.target.id === 'pathSel') setPath(e.target.value); });
  document.addEventListener('click', e => {
    if (e.target.closest('#overviewBtn')) return; // the network button opens the overview and nothing else, though it sits on the hub card
    const ft = e.target.closest('#fToggle');
    if (ft) { toggleMenu(null); ft.setAttribute('aria-expanded', $('#bar').classList.toggle('open')); return; }
    const dd = e.target.closest('[data-dd]');
    if (dd) { toggleMenu(dd.dataset.dd); return; }
    if (!e.target.closest('.ddmenu')) toggleMenu(null); // a click anywhere else closes an open dropdown
    if (e.target.closest('[data-clear]')) { resetAll(); return; }
    const via = e.target.closest('[data-via]');
    if (via) { pathAvoid = via.dataset.via === 'avoid'; computePath(); paintSelection(); renderPath(); syncUrl(); return; }
    const f = e.target.closest('[data-f]');
    if (f) { setFilter(f.dataset.f); return; }
    if (e.target.closest('[data-toggleall]')) { const open = !sections().some(d => d.open); sections().forEach(d => { d.open = open; }); syncToggleAll(); return; }
    const go = e.target.closest('[data-go]');
    if (go && TOUCH.matches && go.matches('.gnode') && armed !== go.dataset.go) { armed = go.dataset.go; capOf(go); cardBody.querySelectorAll('.gnode.armed').forEach(g => g.classList.remove('armed')); go.classList.add('armed'); return; } // touch: the first tap reads
    if (go) { armed = null; pin(go.dataset.go); return; }
    if (e.target.closest('a')) return; // external links
    const c = cardOf(e.target);
    if (c) pin(c.dataset.id);
  });
  // the connection graph: its caption follows the bubble under the pointer or focus; Enter or Space opens the card
  const capOf = el => { const g = el && el.closest ? el.closest('.gnode[data-cap]') : null, cap = cardBody.querySelector('.gcap'); if (cap) cap.innerHTML = g ? g.dataset.cap : cap.dataset.idle; };
  ['mouseover', 'mouseout', 'focusin', 'focusout'].forEach(t => cardBody.addEventListener(t, e => capOf(t.endsWith('out') ? null : e.target)));
  cardBody.addEventListener('keydown', e => { const g = e.target.closest ? e.target.closest('.gnode[data-go]') : null; if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pin(g.dataset.go); } });
  function setSearch(value) { setTerm(value); clearSelection(); }
  searchBox.addEventListener('input', () => setSearch(searchBox.value));
  searchClear.addEventListener('click', () => { setSearch(''); searchBox.focus(); });
  // Options: the theme (dark unless the reader chose light) and whether a card's details start open
  const root = document.documentElement, optionsDlg = $('#options');
  const isDark = () => root.dataset.theme !== 'light';
  const savedTheme = storage.get(STORE.theme);
  if (savedTheme === 'light' || savedTheme === 'dark') root.dataset.theme = savedTheme;
  // The display choices are saved on this device and applied as attributes on the page, which the stylesheet reads.
  const on = key => storage.get(STORE[key]) === 'on';
  const textSize = () => ['small', 'large'].includes(storage.get(STORE.text)) ? storage.get(STORE.text) : 'normal';
  const applyPrefs = () => {
    if (textSize() === 'normal') delete root.dataset.text; else root.dataset.text = textSize();
    root.toggleAttribute('data-compact', on('compact'));
    root.toggleAttribute('data-contrast', on('contrast'));
    root.toggleAttribute('data-motion', on('motion'));
  };
  applyPrefs();
  const syncOptions = () => {
    optionsDlg.querySelector(`[name=optTheme][value=${isDark() ? 'dark' : 'light'}]`).checked = true;
    optionsDlg.querySelector(`[name=optDetails][value=${detailsOpen() ? 'open' : 'closed'}]`).checked = true;
    optionsDlg.querySelector(`[name=optText][value=${textSize()}]`).checked = true;
    optionsDlg.querySelector('[name=optCompact]').checked = on('compact');
    optionsDlg.querySelector('[name=optContrast]').checked = on('contrast');
    optionsDlg.querySelector('[name=optMotion]').checked = on('motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    optionsDlg.querySelector('[name=optNames]').checked = on('names');
  };
  $('#optionsBtn').addEventListener('click', () => { syncOptions(); openModal(optionsDlg); });
  optionsDlg.addEventListener('change', e => {
    if (e.target.name === 'optTheme') { root.dataset.theme = e.target.value; storage.set(STORE.theme, e.target.value); }
    const flag = { optCompact: 'compact', optContrast: 'contrast', optMotion: 'motion', optNames: 'names' }[e.target.name];
    if (flag) { storage.set(STORE[flag], e.target.checked ? 'on' : 'off'); applyPrefs(); }
    if (e.target.name === 'optText') { storage.set(STORE.text, e.target.value); applyPrefs(); relayout(); }
    if (e.target.name === 'optDetails') { storage.set(STORE.details, e.target.value); sections().forEach(d => { d.open = e.target.value === 'open'; }); syncToggleAll(); } // an open card follows at once
  });
  const relayout = () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(paintSelection); };
  addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(viewEl); // the help panel makes the map narrower without a window resize

  $('#report').href = `${REPO}/issues/new`;
  addEventListener('hashchange', applyHash);
  applyHash(); // open the view named in the address, if any
  document.documentElement.classList.add('ready'); // reveals the main area (see styles.css)
})();
