// Corruptograph behaviour. Content lives in the map's data file (data/<id>.js), styling in styles.css.
// To add a badge or detail type, add one entry to facets.js. A new filter choice goes in SLOTS (the sentence in the hub card) below. The kinds of government reach (govKinds) are in each data file.
(() => {
  'use strict';
  const { nodes: N, edges: E, cats: CAT, sections: SECTIONS, govKinds: GOV } = DATA;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

  // ---------- configuration ----------
  const HUB = DATA.hub; // id of the central card, set in the data file
  // The Trump map used to be the home page: an old link to one of its cards (#card=Carr) goes on to it from the tutorial, which has no such card.
  if (typeof TUTORIAL !== 'undefined' && HUB === TUTORIAL.hub) { const c = new URLSearchParams(location.hash.slice(1)).get('card'); if (c && !N[c]) { location.replace('maps/trump.html' + location.search + location.hash); return; } }
  const NET_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M12 7l-6 9M12 7l6 9M7 18h10"/></svg>'; // the Corruptograph button's icon, on the hub card and on every card's details
  const BEND = { max: 120, ratio: .25 };   // how far connection lines curve
  const STORE = { theme: 'corruptographyTheme', details: 'corruptographyDetails', text: 'corruptographyText', compact: 'corruptographyCompact', contrast: 'corruptographyContrast', motion: 'corruptographyMotion', names: 'corruptographyNames', plain: 'corruptographyPlain', palette: 'corruptographyPalette', notutorial: 'corruptographyNoTutorial', photos: 'corruptographyPhotos', panel: 'corruptographyPanel', readable: 'corruptographyReadable', remember: 'corruptographyRemember', filter: 'corruptographyFilter' }; // keep in step with the inline script in index.html
  const REPO = DATA.repo; // where corrections are reported
  const WIKI = 'https://en.wikipedia.org/';
  const NEW_TAB = ' (opens in a new tab)';
  const EXT = '&#8599;'; // the north-east arrow that marks a link out

  // GOV (the kinds of government reach, in display order) comes from the data file; colour names map to .c-<colour> classes in styles.css.
  const GOV_BY_KEY = Object.fromEntries(GOV.map(g => [g.key, g]));

  // ---------- small helpers ----------
  const storage = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: ignore */ } },
    remove: k => { try { localStorage.removeItem(k); } catch { /* storage blocked: ignore */ } },
  };
  const on = key => storage.get(STORE[key]) === 'on'; // a saved on/off choice from the Options dialog
  const textSize = () => ['small', 'large'].includes(storage.get(STORE.text)) ? storage.get(STORE.text) : 'normal';
  const PICS = storage.get(STORE.photos) === 'off' ? {} : DATA.portraits; // Options: hide photos shows initials everywhere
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
  const linkNames = s => !Object.keys(ENT).length ? s : s.replace(ENTRE, m => extLink('wk', ENT[m], m, `title="${ENT[m].startsWith(WIKI) ? 'Wikipedia' : 'Source'}: ${m}"`));
  // Only dollar amounts and percentages get a colour: money in green, percentages in amber. Counts, years and months are plain text.
  const NUMBERS = new RegExp(MONEY.source + '|' + String.raw`(?<![A-Za-z0-9$#.,/-])\d(?:[\d,]*\d)?(?:\.\d+)?%(?![A-Za-z0-9-])`, 'g');
  const money = s => s.split(/(<[^>]*>)/).map((t, i) => i % 2 ? t : t.replace(NUMBERS, m => m[0] === '$' ? `<span class="money">${m}</span>` : `<span class="fig">${m}</span>`)).join('');
  // A block of prose as bullets: one per sentence and per semicolon clause (a sentence ends after a lowercase letter, digit or closing mark, so "U.S. Army" stays whole, but never after a title or other abbreviation ("Sen. Jon Tester", "Acme Corp."), and never before a Roman numeral ("Corp. II")); `commas` splits a list of names instead.
  const SENTENCE_END = /(?<=[a-z0-9)"'%][.!?])(?<!\b(?:Sens?|Reps?|Gov|Gen|Fr|Dr|Mr|Mrs|Ms|Jr|Sr|St|Mt|Ft|Inc|Corp|Co|Cos|Ltd|Dept|Assn|Univ|Bros|incl|vs)\.)\s+(?!(?:II|III|IV|VI|VII|VIII)\b)/;
  const bulletList = (text, commas, render) => {
    const parts = commas ? String(text).split(/,\s+(?![^(]*\))/) : String(text).split(SENTENCE_END).flatMap(t => t.split(/;\s+/));
    return `<ul class="blist">${parts.map(p => `<li>${render(p)}</li>`).join('')}</ul>`;
  };
  // People are set in bold wherever the text names them: every card on this map, the central person of every map, and the names under `people` in the data file.
  const PEOPLE = [...new Set([...Object.values(N).map(n => n.name), ...(typeof DIRECTORY === 'undefined' ? [] : DIRECTORY.map(p => p.name)), ...(DATA.people || [])])].filter(nm => nm.includes(' ')).sort((a, b) => b.length - a.length);
  const PEOPLERE = PEOPLE.length ? new RegExp('(?<![A-Za-z0-9])(' + PEOPLE.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9])', 'g') : null;
  // The tutorial map's own text markup (data/tutorial.js): {{a|b}} shows a on a computer and b on a touch screen; the words under `bold` are set in bold and the words under `terms`
  // (the names of the parts of the page: badge, card, filter...) in the accent colour, so the glossary stands out wherever the text uses it.
  const device = s => s.replace(/\{\{([^|}]*)\|([^}]*)\}\}/g, '<span class="mouse">$1</span><span class="touch">$2</span>');
  const wordRe = list => (list || []).length ? new RegExp('(?<![A-Za-z0-9])((?:' + [...list].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ")(?:'s)?)(?![A-Za-z0-9])", 'gi') : null;
  const TERMRE = wordRe(DATA.terms), BOLDRE = wordRe(DATA.bold);
  const wrap = (s, re, open, close = '</b>') => re ? s.split(/(<[^>]*>)/).map((t, i) => i % 2 ? t : t.replace(re, open + '$1' + close)).join('') : s;
  const BLANKRE = wordRe(DATA.blanks);
  // [[line:strong]] draws the legend's sample of a connection line, [[badge:gov]] a badge as the key shows it (used by the tutorial's text)
  let inlineN = 0;
  const inline = s => s.replace(/\[\[(badge|line):(\w+)\]\]/g, (m, type, k) => type === 'line' && ['strong', 'normal', 'weak', 'plain'].includes(k) ? sampleLine(k, 'il' + ++inlineN)
    : type === 'badge' && BADGES[k] ? pill(BADGES[k].label, BADGES[k].color, { icon: BADGES[k].icon }).replace('class="pill ', 'class="pill ip ') : m);
  const rich = s => wrap(wrap(wrap(inline(device(s)), TERMRE, '<b class="term">'), BOLDRE, '<b>'), BLANKRE, '<span class="blankpill">', '</span>');
  const bold = s => wrap(rich(s), PEOPLERE, '<b class="pn">');
  const fmt = s => bold(money(linkNames(esc(s))));  // body text: links, money and people
  const plain = s => money(esc(s));             // no links (source titles, facts, text inside buttons)
  const plainb = s => bold(plain(s));           // card text with no links: money and people

  // ---------- icons, badges and detail blocks ----------
  // Line icons (24x24 grid, drawn with currentColor) shared by badges and dialog headings.
  const ICON_PATHS = {
    fund: '<path d="M12 2.5v19M19 7c0-1.8-3-3-7-3s-7 1.2-7 3.2 3 2.8 7 3.3 7 1.3 7 3.3-3 3.2-7 3.2-7-1.2-7-3"/>',
    cos: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2"/>',
    official: '<path d="M12 3 3 8.5h18zM5 11v7M9.7 11v7M14.3 11v7M19 11v7M3 21h18M4 18h16"/>',
    gop: '<path d="M9 6h6.5A4.5 4.5 0 0 1 20 10.5V17h-3v-3.5M9 6C6.5 6 5 7.7 5 10v8H3.5a1 1 0 0 1-1-1v-5M9 17v-3.5M12 14h3M9 17H6.5"/><circle cx="10" cy="10" r="1.7"/><path d="M20 11.5l1.5 2"/>', // an elephant
    dem: '<path d="M8.5 9.5 11 3M12.5 8 15 3.5"/><path d="M8.5 9.5C6 10 3.5 12.5 3 16c-.2 1.5.8 2.5 2 2.5h3L12 15.5V22M12.5 8c3 .5 5.5 3 5.5 6.5V22"/><circle cx="10.5" cy="12" r=".7"/>', // a donkey
    filter: '<path d="M3 5h18l-7 8.5V20l-4-2v-4.5z"/>', // a funnel
    dropped: '<path d="M3 6h7l2 2h9v11H3z"/><path d="M9.5 11.5l5 4M14.5 11.5l-5 4"/>', // a closed case file
    pardon: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3M9 14l2 2 4-4"/>', // a signed document
    abroad: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3.2 3.5 14.8 0 18M12 3c-3.5 3.2-3.5 14.8 0 18"/>',
    relief: '<path d="M7 3h8l4 4v14H7zM15 3v4h4M10 14l2 2 3-4"/>', // a document with a tick
    scales: '<path d="M12 4v16M7 20h10M5 8h14M5 8l-2.5 6a2.8 2.8 0 0 0 5 0zM19 8l-2.5 6a2.8 2.8 0 0 0 5 0z"/>', // scales
  };
  const icon = name => `<svg class="ic${name === 'gop' || name === 'dem' ? ' party' : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
  const iconed = (name, html) => (name ? icon(name) : '') + html;

  // A badge, for display only. `compact` is the card form: icon only, with the words in the tooltip and screen-reader label.
  function pill(label, color, { icon: ic, title = '', compact = false } = {}) {
    const cls = `pill c-${color}${compact ? ' only' : ''}`;
    if (compact) return `<span class="${cls}" role="img" aria-label="${esc(label)}" data-tip="${esc(title || label)}">${iconed(ic, '')}</span>`; // the words show at once in a bubble when the pointer rests on it (styles.css), not after the browser's delay
    const tip = title ? ` title="${esc(title)}"` : '';
    return `<span class="${cls}"${tip}>${iconed(ic, esc(label))}</span>`;
  }
  // Do the sections of a card's details start open? Closed unless the reader chose otherwise in Options.
  const detailsOpen = () => storage.get(STORE.details) === 'open';
  // A section of the details view: collapsible; `extra` (badges) sits beside the heading. It opens when `open` is set or the reader's option says so.
  // Colour stays on the icon (it matches the badge and the filter) and nowhere else, so the headings and bars are one neutral.
  const block = (color, head, body, ic, extra = '', open = false) => `<details class="dsec c-${color}"${open || detailsOpen() ? ' open' : ''}><summary class="h">${iconed(ic, head)}${extra}</summary>${body}</details>`;

  // Facets: one entry per kind of badge / detail block / filter choice. Most are plain data in facets.js (key, label, colour, icon, heading, choice name);
  // the few that need code (their own test or text) have it in FACET_LOGIC below. Fields of a facet:
  //   key + color + icon       identity (key is also the filter id and, by default, the node field it reads)
  //   label, desc              badge text and its legend description
  //   has(n), text(n)          whether a node gets the badge/block, and the text shown (default: n[key])
  //   head                     card dialog heading (string or fn); no head: no panel block
  //   badgeKind                which standard badge it earns (BADGES below); the card shows each badge once
  //   choice                   the name of its choice in the sentence's blanks; choiceId/choiceTest make it a choice of its own
  //   filter(n)                what the filter matches (default: has)
  // The badges are standard: one per group of favour, whatever the specific kind (a pardon, a dropped case and a rule eased all earn Legal Favors). The kind goes in the tooltip.
  const BADGES = {
    money: { label: 'Money', color: 'green', icon: 'fund', desc: 'Money given or paid, including a settlement' },
    foreign: { label: 'Foreign Money', color: 'lime', icon: 'abroad', desc: 'Money from a foreign government or its funds' },
    gov: { label: 'Government', color: 'blue', icon: 'official', desc: 'A government post or contract' },
    legal: { label: 'Legal Favors', color: 'orange', icon: 'scales', desc: 'A pardon, a dropped case or a rule eased' },
  };
  const badgeSpec = (kind, sub) => ({ ...BADGES[kind], kind, subs: [sub] });
  // a card's badges: each standard badge once, in the order above, its tooltip naming the specific kinds behind it
  const mergeBadges = specs => {
    const by = {};
    specs.forEach(s => { const m = by[s.kind] ||= { ...s, subs: [] }; s.subs.forEach(x => { if (!m.subs.includes(x)) m.subs.push(x); }); });
    return Object.keys(BADGES).filter(k => by[k]).map(k => { const m = by[k], more = m.subs.filter(x => x !== m.label); return { ...m, title: more.length ? `${m.label}: ${more.join(', ')}` : m.label }; });
  };
  const facet = def => {
    const f = { has: n => n[def.key], text: n => n[def.key], ...def };
    if (f.badgeKind && def.badge !== false) f.badges ||= n => f.has(n) ? [badgeSpec(f.badgeKind, f.label)] : [];
    return f;
  };
  const FACET_LOGIC = {
    gov: { has: n => n.gov, text: n => n.gov.text, badges: n => n.gov ? n.gov.kinds.map(k => badgeSpec('gov', GOV_BY_KEY[k].pill)) : [] },
    gop: { has: n => n.party === 'gop' || n.party === 'both', text: n => n.partyNote || 'Republican', partyBadge: true },
    dem: { has: n => n.party === 'dem' || n.party === 'both', text: n => n.partyNote || 'Democrat', partyBadge: true, inPanel: n => n.party === 'dem' },
  };
  // The order of the badges: money first, then power, then politics, then the rest (the order of facets.js). The blocks of a card's details lead with Companies, Money and Foreign Money (`detailRank`).
  const FACETS = FACET_DEFS.map(d => facet({ ...d, ...FACET_LOGIC[d.key] }));

  // Filter choices: one per facet that has a `choice` and one per kind of government reach. Each has a name and a test; SLOTS (below) puts them in the sentence.
  const FILTERS = {};
  FACETS.filter(f => f.choice).forEach(f => {
    FILTERS[f.choiceId || f.key] = { test: f.choiceTest || f.filter || f.has, name: f.choice || f.label };
  });
  FILTERS.fund.test = n => FACETS.find(f => f.key === 'fund').has(n) || FACETS.find(f => f.key === 'settle').has(n); // a settlement is money paid, so the Money filter takes it
  FILTERS.family = { test: n => n.cat === 'fam', name: 'Courted through family' }; // the Family group: value that went to the hub's relatives
  GOV.forEach(g => { FILTERS[`gov:${g.key}`] = { test: n => n.gov && n.gov.kinds.includes(g.key), name: g.menu || g.reach }; });
  // The filter is a sentence in the hub card: "<Person> [was given money] and these 23 people each got [a pardon]". Each blank is one choice (or anything), and the two combine:
  // a card must fit every blank that has a choice. A choice only appears when this person's map has at least one card that fits it, and a blank with no choices is left out.
  const SLOTS = [
    { id: 'given', keys: ['fund', 'foreign', 'family'], label: DATA.payer ? 'What this person gave' : 'What this person was given' },
    { id: 'got', keys: ['pardon', 'dropped', 'relief', ...GOV.map(g => `gov:${g.key}`)], label: 'What the people on this map each got' },
  ];
  const PHRASE = { fund: 'money', foreign: 'foreign money', pardon: 'a pardon', dropped: 'a dropped case', relief: 'regulatory relief', 'gov:official': 'a government post', 'gov:contractor': 'a government contract' };
  const phrase = k => PHRASE[k] || FILTERS[k].name.toLowerCase();
  // the first blank carries the whole predicate, so the verb fits the map: a hub who is paid "was given", one who pays "gave"
  const VERB = DATA.payer ? 'gave' : 'was given', POSS = DATA.possessive || 'their';
  const GIVEN = { fund: `${VERB} money`, foreign: `${VERB} foreign money`, family: `was courted through ${POSS} family` };

  const facetHtml = {
    pills: (n, only = () => true) => mergeBadges([...FACETS.filter(only)].flatMap(f => f.badges ? f.badges(n) : [])).map(s => pill(s.label, s.color, { icon: s.icon, title: s.title, compact: true })).join(''),
    panel: n => FACETS.filter(f => f.head && f.has(n) && (!f.inPanel || f.inPanel(n))).sort((a, b) => (a.detailRank || 99) - (b.detailRank || 99)).map(f => { // a card marked for both parties shows one Party block
      return block(f.color, typeof f.head === 'function' ? f.head(n) : f.head, `<div class="body">${bulletList(f.text(n), f.commas, fmt)}</div>`, f.icon);
    }).join(''),
  };

  // ---------- state ----------
  const stage = $('#stage'), ov = $('#ov'), cardDlg = $('#card'), cardBody = $('#cardBody'), searchBox = $('#q'), searchClear = $('#qClear');
  const els = {}; // node id -> card element
  let pinned = null, term = '', resizeFrame = 0;

  // ---------- help panel ----------
  const WIDE = matchMedia('(min-width: 1000px)'); // room for a side panel beside the map; below it the help and a card's details are modals
  const TOUCH = matchMedia('(hover: none)'); // no pointer to hover with: a tap has to do the reading
  // where focus was when a dialog opened, so it can go back there when the dialog closes
  const openers = new Map();
  const remember = d => { if (!d.open) openers.set(d, document.activeElement); };
  const openModal = d => { remember(d); if (!d.open) d.showModal(); };
  // The help panel opens beside the map on a wide screen (the map makes room for it) and as a modal on a phone; a card's details open as a panel too.
  // On a wide screen (WIDE) the help and a card's details are side panels (not modal: the map stays usable beside them), so opening one closes the other, since both dock on the right.
  // On a smaller screen, in the Options "Full window" choice, or over the Corruptograph (a modal), they are modals.
  const openPanel = d => {
    remember(d);
    if (d.open) return;
    if (!WIDE.matches || storage.get(STORE.panel) === 'window' || $('#overview').open) { d.showModal(); return; }
    [helpPanel, cardDlg].filter(o => o !== d && o.open && !o.matches(':modal')).forEach(o => o.close());
    d.show();
  };
  const helpPanel = $('#helpPanel');
  const toggleHelp = () => { if (helpPanel.open) helpPanel.close(); else openPanel(helpPanel); };
  // a window made too narrow for a side panel: the one that is open becomes a modal at once
  WIDE.addEventListener('change', () => {
    if (WIDE.matches) return;
    const id = pinned, help = helpPanel.open && !helpPanel.matches(':modal'), card = cardDlg.open && !cardDlg.matches(':modal');
    if (help) { helpPanel.close(); openPanel(helpPanel); }
    if (card) { if (id) cardDlg.addEventListener('close', () => pin(id), { once: true }); cardDlg.close(); } // reopened once the close has cleared the selection
  });

  // ---------- legend ----------
  // Arrowhead for each kind of connection: a filled triangle, an outlined triangle, an open line arrow, or none (plain = mutual).
  const HEAD = { strong: 'solid', normal: 'hollow', weak: 'line', plain: null };
  const arrowPath = { solid: 'M0,0 L10,5 L0,10 z', line: 'M1.5,1 L8.5,5 L1.5,9', hollow: 'M1.5,1 L8.5,5 L1.5,9 z' };
  // An arrowhead as an SVG marker. It scales with the line's stroke width, so a close tie's head is twice the size of a tie's.
  const markerSvg = (id, head, cat) => `<marker id="${id}" class="cat-${cat} ${head}" viewBox="0 0 10 10" refX="${head === 'solid' ? 8 : 9}" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="${arrowPath[head]}"/></marker>`;
  // a small drawing of one connection style for the legend, built from the same markers and CSS as the map so it always matches
  const sampleLine = (kind, tag = 'lg') => {
    const head = HEAD[kind], id = `${tag}-${kind}`;
    return `<svg class="ln" viewBox="0 0 48 20" aria-hidden="true">${head ? `<defs>${markerSvg(id, head, 'other')}</defs>` : ''}`
      + `<path class="edge ${kind} cat-other" d="M2,10 H${kind === 'strong' ? 42 : 46}"${head ? ` marker-end="url(#${id})"` : ''}/></svg>`;
  };
  // the key to the dots and money lines of the Corruptograph: beside the map, and in the help panel on a phone, where the map has the whole screen
  const ovKeyHtml = () => {
    const cats = Object.keys(CAT).filter(c => c !== 'center');
    return [...cats, 'center'].filter(c => CAT[c]).map(c => `<span class="cat-${c}"><i></i>${esc(CAT[c])}</span>`).join('')
      + (E.some(e => e.flow === 'in') ? '<span class="flowkey"><svg viewBox="0 0 26 10" aria-hidden="true"><path d="M1,5 H22"/></svg>Money paid to the central figure or their children</span>' : '')
      + (E.some(e => e.flow === 'via') ? '<span class="flowkey"><svg viewBox="0 0 26 10" aria-hidden="true"><path class="dash" d="M1,5 H22"/></svg>Money that reached them through a third party</span>' : '');
  };
  function renderLegend() {
    $('#helpOv').innerHTML = ovKeyHtml();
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
  // everyone with a map, for the name menu in the sentence: listed by last name (a "Jr." does not count), then by full name, so the Trump family sit together;
  // The tutorial (TUTORIAL in people.js) always comes first, unless the reader hid it in Options; on the tutorial itself it stays, so the menu can show where you are.
  const peopleList = () => {
    const last = p => p.name.replace(/\s+(Jr|Sr)\.?$/, '').split(' ').pop();
    const list = (typeof DIRECTORY === 'undefined' ? [] : [...DIRECTORY]).sort((a, b) => last(a).localeCompare(last(b)) || a.name.localeCompare(b.name));
    return typeof TUTORIAL !== 'undefined' && (!on('notutorial') || TUTORIAL.hub === HUB) ? [TUTORIAL, ...list] : list;
  };
  // the name menu in the sentence: one option per map, this one selected
  const whoHtml = () => { const people = peopleList(), me = people.find(p => p.hub === HUB); return people.map(p => `<option value="${esc(p.href)}"${p === me ? ' selected' : ''}>${esc(p.name)}</option>`).join(''); };
  // A key to the badges on the cards: the same coloured badges, with their words, for the ones this map uses (in the order a card shows them).
  function renderKey() {
    const used = new Set();
    FACETS.forEach(f => Object.values(N).forEach(n => (f.badges ? f.badges(n) : []).forEach(sp => used.add(sp.kind))));
    const pills = Object.keys(BADGES).filter(k => used.has(k)).map(k => pill(BADGES[k].label, BADGES[k].color, { icon: BADGES[k].icon, title: BADGES[k].desc })).join(' ');
    $('#key').innerHTML = '<span class="kt">Badges on cards:</span> ' + pills;
    $('#helpKey').innerHTML = pills; // the same badges in the help panel, for a phone, where the bar is hidden
  }
  // how the sentence names the people who match: none, one, or a number ("each" keeps the menu's "a pardon" right in the plural)
  const countPhrase = n => n === 0 ? 'no one got' : n === 1 ? 'this person got' : `these <b>${n}</b> people each got`; // the number is bold: it is the filter's answer
  // the sentence in the hub card; its blanks are native menus, so a keyboard and a screen reader work without extra code
  function sentence() {
    const slots = SLOTS.map(sl => ({ ...sl, options: sl.keys.filter(k => countWhere(FILTERS[k].test)) })).filter(sl => sl.options.length);
    const blank = sl => `<select class="slot" data-slot="${sl.id}" aria-label="${esc(sl.label)}"><option value="">${sl.id === 'given' ? `${VERB} something` : 'something'}</option>${sl.options.map(k => `<option value="${k}">${esc(sl.id === 'given' ? GIVEN[k] : phrase(k))}</option>`).join('')}</select>`;
    const given = slots.find(sl => sl.id === 'given'), got = slots.find(sl => sl.id === 'got');
    const people = peopleList(), me = people.find(p => p.hub === HUB);
    const who = people.length && me ? `<select class="slot who" data-who aria-label="Whose map to show">${whoHtml()}</select>` : `<span class="sname">${esc(N[HUB].name)}</span>`;
    // the people who match are counted in the sentence itself (see showCount): this person, these 23 people, no one
    const count = `<span class="scount" id="scount">${countPhrase(Object.keys(N).length - 1)}</span>`;
    return `<p class="sentence">${who}${given ? ' ' + blank(given) + ' and ' : ' is tied to '}${count}${got ? ' ' + blank(got) : ''}.</p>`;
  }
  // The chosen filters: at most one per blank of the sentence.
  const sel = new Set();
  const matchesSet = (n, set) => SLOTS.every(sl => { const on = sl.keys.filter(k => set.has(k)); return !on.length || on.some(k => FILTERS[k].test(n)); });
  const matchesFilters = n => matchesSet(n, sel);
  const syncButtons = () => {
    $$('select.slot:not([data-who])').forEach(m => { const sl = SLOTS.find(x => x.id === m.dataset.slot); m.value = sl.keys.find(k => sel.has(k)) || ''; m.classList.toggle('on', !!m.value); });
  };
  // ---------- cards and sections ----------
  // A person's portrait: a round photo when a freely licensed one exists, otherwise their initials in the card's colour.
  const initials = name => name.replace(/^(Lord|Fr\.|Dr\.)\s+/, '').split(/\s+/).filter(w => /^\p{L}/u.test(w)).map((w, i, a) => i === 0 || i === a.length - 1 ? w[0] : '').join('');
  const avatar = (id, cls = '', size = 36, extra = 'loading="lazy"', file = id) => PICS[id]
    ? `<img class="pic${cls}" src="img/${file}.webp" alt="" width="${size}" height="${size}" ${extra}>`
    : `<span class="pic mono${cls}" aria-hidden="true">${esc(initials(N[id].name))}</span>`;
  const portrait = n => n.id === HUB ? avatar(n.id, '', 144, 'fetchpriority="high" decoding="async"', `${n.id}-lg`) : avatar(n.id, '', 112, 'loading="lazy" decoding="async"'); // the hub's circle is large: its 240px photo
  // The small round links of a card: the Wikipedia "W", then the card's own link. `cls` places them (corner of the card, or beside the name in the dialog).
  const cornerLink = (url, mark, title, cls) => extLink(`wp${cls ? ' ' + cls : ''}`, url, mark, `title="${esc(title)}" aria-label="${esc(title)}${NEW_TAB}"`);
  const cornerLinks = (n, cls = '') => (n.wiki ? cornerLink(n.wiki, 'W', `Wikipedia article: ${n.name}`, cls) : '')
    + (n.link ? cornerLink(n.link.u, EXT, n.link.l, cls || (n.wiki ? 'alt' : '')) : '');
  // A card's relationship line leaves out the dates the details view keeps: a parenthesised date or range, "in 2018" or "since Nov 2025", and a bare range like 2025-26.
  const BRIEF = [/\s*\((?:[A-Z][a-z]{2}\s)?\d{4}(?:[-–]\d{2,4})?\)/g, /\s+(?:in|since)\s+(?:[A-Z][a-z]{2}\s)?\d{4}(?=[;,.)]|\s|$)/g, /\s+\d{4}[-–]\d{2,4}(?=[;,.]|$)/g];
  const brief = text => BRIEF.reduce((t, re) => t.replace(re, ''), text).replace(/\s+([;,])/g, '$1').trim();
  // A small card shows one role (`role`): the job they are best known for, or the relationship to the hub. The details keep the full line (`sub`), or the role when there is no more.
  const fullLine = n => n.sub.length ? n.sub : n.role ? [n.role] : [];
  const cosList = n => (n.cos || '').split(/,\s+(?![^(]*\))/).map(c => c.replace(/\s*\(.*\)$/, '').trim()).filter(Boolean);
  // the details' line under the name keeps the relationship and the title and leaves out the companies, which the Companies / Projects block lists
  const withoutCos = (line, n) => {
    let t = line;
    cosList(n).sort((x, y) => y.length - x.length).forEach(c => { t = t.replace(new RegExp('(?:,\\s+|\\s+(?:at|of|and|&)\\s+)(?<![A-Za-z0-9])' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s*(?:,|$|\\(|\\s(?:and|&)\\s))(?:\\s*\\([^)]*\\))?', 'g'), ''); });
    t = t.replace(/\s+(?:and|at|of|&)\s*(?=,|$)/g, '').replace(/,\s*(?:and\s*)?(?=,|$)/g, '').replace(/^\s*,\s*/, '').replace(/\s{2,}/g, ' ').trim();
    return t || line;
  };
  const subText = n => fmt(fullLine(n).map(l => withoutCos(l, n)).join(' · '));
  function card(n, { cls = '', tail = '' } = {}) {
    const flags = cls || '';
    const hero = cls.includes('hero'); // the hub card has no row of badges: its portrait sits above the name
    const pills = hero ? '' : facetHtml.pills(n), party = hero ? facetHtml.pills(n, f => f.partyBadge) : ''; // badges along the bottom, the party badge first; the hub shows only its party badge, in its corner
    const title = `<div class="t"><button type="button" class="n">${esc(n.name)}</button>` + ((hero ? n.sub.join(' · ') : n.role) ? `<div class="s">${plainb(hero ? n.sub.join(' · ') : n.role)}</div>` : '') + '</div>';
        const badges = pills ? `<div class="pills">${pills}</div>` : '';
    return `<div class="card cat-${n.cat} ${flags}" data-id="${esc(n.id)}">`
      + (hero ? `<button type="button" id="overviewBtn" class="netbtn" title="Every card and link on this map at once (O)" aria-haspopup="dialog">${NET_ICON}${esc(DATA.hubShort || n.name)}'s Corruptograph™</button>` : '')
      + `<div class="hd">${portrait(n)}${title}${party ? `<span class="party">${party}</span>` : ''}</div>`
      + (n.hook || rel[n.id] ? `<div class="r">${plainb(n.hook || brief(rel[n.id]))}</div>` : '') // the card's one-line hook; a card without one shows its tie to the hub
      + badges
      + tail + '</div>';
  }
  // the headline under the hub's name: plain sentences, each {figure} in braces picked out
  const headline = n => !n.totals ? '' : n.totals.map(t => `<p class="totals">${rich(device(esc(t)).replace(/\{([^}]*)\}/g, '<b class="fig">$1</b>').replace(/\([^)]*\)|[A-Z][a-z]{2} \d{1,2}, \d{4}/g, '<span class="nw">$&</span>'))}</p>`).join('');

  function renderStage() {
    const hub = N[HUB];
    const groups = SECTIONS.map(([k]) => [k, Object.values(N).filter(n => n.cat === k)]).filter(([, ns]) => ns.length);
    // One grid of equal cards, no boxes around the groups (placeTabs names each group on its first card).
    const cells = groups.flatMap(([, ns]) => ns.map(n => card(n))).join('');
    stage.insertAdjacentHTML('afterbegin', card(hub, { cls: 'hero', tail: headline(N[HUB]) + `<div class="heroend">${sentence()}<p id="count" class="count" aria-live="polite"></p></div>` }) + cells);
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
  const markerDefs = list => [...new Set(list.map(headId).filter(Boolean))].map(id => markerSvg(id, ...id.split('-'))).join('');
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
  // The page scrolls, with the header and badge key stuck to the top and the footer to the bottom: their heights go to the stylesheet (--top-h, --foot-h) for the fixed strips and the Back to top button,
  // and the strip of pills names a card as off screen when it is above the header's foot or below the footer's top.
  const topEl = $('.top'), footEl = $('footer');
  const syncChrome = () => { const s = document.documentElement.style; s.setProperty('--top-h', topEl.offsetHeight + 'px'); s.setProperty('--foot-h', footEl.offsetHeight + 'px'); };
  syncChrome();
  new ResizeObserver(syncChrome).observe(topEl); new ResizeObserver(syncChrome).observe(footEl);
  const OFF_MAX = 6;
  const offPill = (e, id, up) => {
    const o = other(e, id), n = N[o];
    const toward = e.kind === 'plain' ? '&#8597;' : (e.a === id) === up ? '&#8593;' : '&#8595;'; // the arrow points the way the tie runs
    return `<span class="offpill cat-${n.cat}" data-pill="${esc(o)}">${avatar(o, ' sm', 34, '')}<b>${esc(n.name)}</b><i>${toward}</i></span>`;
  };
  // a strip fades only at an end that has more pills beyond it, so the fade says which way to swipe (the CSS reads --fl and --fr)
  const fadeEnds = box => { const x = box.scrollLeft; box.style.setProperty('--fl', x > 2 ? '22px' : '0px'); box.style.setProperty('--fr', x + box.clientWidth < box.scrollWidth - 2 ? '22px' : '0px'); };
  // The Back to top button: it shows after about two screens of scrolling. Where the bottom strip is a full-width row to swipe (a phone), the button steps aside while it is up;
  // on a wide screen the pills are centred and the button sits in the corner, so it stays.
  const toTop = $('#toTop'), STRIP_ROW = matchMedia('(pointer: coarse), (max-width: 700px)');
  function syncToTop() { toTop.classList.toggle('show', scrollY > innerHeight * 1.5 && !(STRIP_ROW.matches && !offDown.hidden)); }
  addEventListener('scroll', syncToTop, { passive: true });
  toTop.addEventListener('click', () => {
    const calm = on('motion') || matchMedia('(prefers-reduced-motion: reduce)').matches; // Options: reduce motion
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    const first = viewEl.querySelector('.card .n'); if (first) first.focus({ preventScroll: true }); // the button hides, so focus moves to the first card
  });
  function showOffscreen() {
    const up = [], down = [];
    if (offFor && !pinned) { // a pinned card has its dialog open: no strips behind it
      const v = { top: topEl.getBoundingClientRect().bottom, bottom: footEl.getBoundingClientRect().top }; // the part of the page between the header and the footer
      offFor.list.forEach(e => {
        const el = els[other(e, offFor.id)];
        if (!el) return;
        const r = (el.querySelector('.n') || el).getBoundingClientRect(); // the name, not the whole card: a card whose name has scrolled away counts as off screen
        if (r.bottom < v.top) up.push(e); else if (r.top > v.bottom) down.push(e);
      });
    }
    const fill = (box, list, isUp) => {
      const x = box.scrollLeft; // a strip a reader has swiped keeps its place when the pills are rebuilt
      box.innerHTML = list.slice(0, OFF_MAX).map(e => offPill(e, offFor.id, isUp)).join('') + (list.length > OFF_MAX ? `<span class="offpill more">+${list.length - OFF_MAX} more</span>` : '');
      box.hidden = !list.length;
      box.scrollLeft = x;
      fadeEnds(box);
    };
    fill(offUp, up, true); fill(offDown, down, false);
    syncToTop();
    const pills = {};
    [offUp, offDown].forEach(box => box.querySelectorAll('[data-pill]').forEach(p => { pills[p.dataset.pill] = p; }));
    return pills;
  }
  // the lines of the card being previewed: those to cards out of view end at their pills, so redraw whenever the page scrolls
  let offPills = {};
  function refreshLines() {
    offPills = showOffscreen();
    if (offFor) drawEdges(offFor.list, offPills);
  }
  let offQueued = false;
  addEventListener('scroll', () => { if (offFor && !offQueued) { offQueued = true; requestAnimationFrame(() => { offQueued = false; refreshLines(); }); } }, { passive: true });
  // on a small screen a strip is one row the reader can swipe, and the lines follow the pills as they slide
  [offUp, offDown].forEach(box => box.addEventListener('scroll', () => { fadeEnds(box); if (offFor && !offQueued) { offQueued = true; requestAnimationFrame(() => { offQueued = false; drawEdges(offFor.list, offPills); }); } }, { passive: true }));

  // ---------- dimming, filtering, pinning ----------
  // The hub never dims: the sentence inside its card is the control and must stay readable.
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
  const unmark = s => (s || '').replace(/\[\[(?:badge|line):\w+\]\]/g, '').replace(/\{\{([^|}]*)\|([^}]*)\}\}/g, '$1 $2'); // the tutorial's markup is not text to search
  const haystack = n => HAYSTACKS[n.id] ||= [n.name, unmark(n.hook), unmark(n.story), n.sub.join(' '), n.role, rel[n.id], ...consOf(n.id).map(e => e.label),
    ...FACETS.filter(f => f.has(n)).map(f => f.text(n)), ...FACETS.filter(f => f.has(n) && f.label).map(f => f.label), ...FACETS.flatMap(f => f.badges ? f.badges(n).map(s => s.label) : [])].filter(Boolean).join(' ').toLowerCase();
  const TOTAL = Object.keys(N).length;
  const showCount = (k, ids = []) => {
    const named = ids.filter(id => id !== HUB);
    $('#scount').innerHTML = countPhrase(k === null ? TOTAL - 1 : named.length);
    // the result line: a Reset link whenever a filter or a search is on (the cards themselves show the matches), and a note when nothing matches
    $('#count').innerHTML = k === null ? '' : `${named.length ? '' : '<span>No matches. Choose something in a blank, or change the search.</span> '}<button type="button" class="linkbtn rst" data-resetfilter>Reset</button>`;
  };
  const filterActive = () => sel.size > 0 || !!term.trim();
  function applyFilter() {
    if (pinned && !filterActive()) return; // a card's connections are spotlit instead
    const t = term.trim().toLowerCase();
    if (!sel.size && !t) { setDim(null); showCount(null); return; }
    const hits = Object.values(N).filter(n => matchesFilters(n) && (!t || haystack(n).includes(t))).map(n => n.id);
    setDim(new Set(pinned ? [...hits, pinned] : hits), true); // the open card stays on the page even when it is not one of the matches
    showCount(hits.length, hits);
  }
  const reset = () => { ov.innerHTML = ''; offFor = null; showOffscreen(); applyFilter(); };
  function unpin() {
    pinned = null;
    $$('.card.sel').forEach(c => { c.classList.remove('sel'); c.querySelector('.n').removeAttribute('aria-pressed'); });
  }
  function clearSelection() { unpin(); if (cardDlg.open) cardDlg.close(); reset(); syncUrl(); }
  function setTerm(value) { term = value; searchBox.value = value; searchClear.hidden = !value; } // the search text and its box, kept in step
  function pin(id) {
    unpin();
    pinned = id;
    els[id].classList.add('sel');
    els[id].querySelector('.n').setAttribute('aria-pressed', 'true');
    paintSelection();
    showDetails(id);
    if (overview.open) openModal(cardDlg); else openPanel(cardDlg); // from the Corruptograph the card opens over it, so closing the card returns to it
    syncUrl();
  }
  // Spotlight what is selected: one card's connections.
  function paintSelection() {
    if (!pinned) return;
    if (filterActive()) applyFilter(); // what the sentence found stays on the page; only the open card is marked
    else setDim(neighbours(pinned));
    draw(pinned);
  }
  // hover or keyboard focus on a card: spotlight it and draw its connections (unless something is pinned)
  function previewCard(id) { dimOthers(neighbours(id)); draw(id); } // the filter's count stays put while a card is hovered

  // ---------- the address bar mirrors the view, so any view can be shared ----------
  function syncUrl() {
    const p = new URLSearchParams();
    if (pinned) p.set('card', pinned);
    if (sel.size) p.set('filter', [...sel].join(','));
    if (term.trim()) p.set('q', term.trim());
    if (storage.get(STORE.remember) === 'on') { const f = new URLSearchParams(p); f.delete('card'); storage.set(STORE.filter, f.toString()); } // Options: remember my filter
    const h = p.toString();
    history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : ''));
  }
  function applyHash() {
    const p = new URLSearchParams(location.hash.slice(1)), card = p.get('card');
    sel.clear();
    (p.get('filter') || '').split(',').filter(k => Object.hasOwn(FILTERS, k)).forEach(k => sel.add(k)); // own keys only: an address with __proto__ or constructor in it names nothing
    setTerm(p.get('q') || '');
    syncButtons();
    clearSelection();
    if (card && Object.hasOwn(els, card)) pin(card);
  }

  // ---------- card dialog ----------
  const sourcesHtml = n => n.sources && n.sources.length
    ? block('accent', 'Sources',
      `<ul class="blist">${n.sources.map(s => '<li>' + extLink('srcl', s.u, `${plain(s.l)}<span class="ext" aria-hidden="true">${EXT}</span>`
        + `<span class="sr">${NEW_TAB}</span>`) + '</li>').join('')}${photoCredit(n.id)}</ul>`
      + `<div class="hint fine">Some links may require an account.</div>`)
    : '';

  // A card's connections are listed as tiles grouped by the kind of tie, money first. Only the hub's ties have kinds; every other card's are one list.
  const EDGE_TYPES = DATA.edgeTypes || [];
  const KIND_ORDER = { strong: 0, normal: 1, weak: 2, plain: 3 };
  const tile = (e, id) => {
    const o = other(e, id), n = N[o];
    return `<button class="btn tile k-${e.kind} cat-${n.cat}" data-go="${esc(o)}">${avatar(o, ' sm')}<span class="tx"><b>${esc(n.name)}</b><span>${arrow(e, id)} ${plainb(e.label || '')}</span></span></button>`;
  };
  const groupedConnections = id => {
    const by = {};
    consOf(id).forEach(e => (by[e.type || 'other'] ||= []).push(e));
    const kinds = [...EDGE_TYPES, ['other', 'Other connections']].filter(([k]) => by[k]);
    return '<div class="groups">' + kinds.map(([k, label]) =>
      `<section class="grp">${kinds.length > 1 ? `<h3>${esc(label)} <span class="n">(${by[k].length})</span></h3>` : ''}<div class="tiles">${
        by[k].sort((p, q) => KIND_ORDER[p.kind] - KIND_ORDER[q.kind] || N[other(p, id)].name.localeCompare(N[other(q, id)].name)).map(e => tile(e, id)).join('')}</div></section>`).join('') + '</div>';
  };
  // the connections of a card, as tiles
  const connectionsHtml = id => consOf(id).length ? groupedConnections(id) : '';
  // the larger portrait in the card dialog, with its credit (the licences ask for one)
  const detailPic = id => PICS[id] ? `<figure class="dpic cat-${N[id].cat}"><img src="img/${id}-lg.webp" alt="" width="240" height="240"></figure>` : '';
  // the photo's credit is the last line of the Sources list, so the picture stays clean and the licence's credit is still on the page
  const photoCredit = id => { const c = PICS[id]; return c ? '<li>Photo: ' + (c[2] ? extLink('srcl', c[2], `${esc(c[0])}<span class="ext" aria-hidden="true">${EXT}</span><span class="sr">${NEW_TAB}</span>`) : esc(c[0])) + (c[1] ? ', ' + esc(c[1]) : '') + '</li>' : ''; };
  // a person with a map of their own, or a card on another person's map, links across (the other map's hub opens its home page)
  // They read as small pills under the name: the person's own map first, filled, then the maps they also appear on.
  const alsoLink = n => {
    const maps = [].concat(n.also || []).map(id => (typeof DIRECTORY === 'undefined' ? [] : DIRECTORY).find(p => p.id === id)).filter(Boolean).sort((a, b) => (b.hub === n.id) - (a.hub === n.id));
    return maps.length ? `${maps.map(o => o.hub === n.id
      ? `<a class="also own" href="${esc(o.href)}">Their own map</a>`
      : `<a class="also" href="${esc(`${o.href}#card=${n.id}`)}">Also on ${esc(o.name)}’s map</a>`).join('')}` : '';
  };
  function showDetails(id) {
    const n = N[id], cons = consOf(id);
    const group = n.id === HUB || !CAT[n.cat] ? '' : `<span class="catw cat-${n.cat}">${esc(CAT[n.cat])}</span>`, line = [group, fullLine(n).length ? subText(n) : ''].filter(Boolean).join(' · ');
    const links = cornerLinks(n, 'inline'); // the same round links as on the card, beside the name, in the hub's plain style
    // the portrait gets a column of its own beside the name, the line under it and the hook; the story runs the full width below, so no text wraps round the photo
    const pic = (detailPic(id) || `<figure class="dpic cat-${n.cat}"><span class="pic mono big" aria-hidden="true">${esc(initials(n.name))}</span></figure>`).replace('</figure>', `${links}</figure>`); // no freely licensed photo: the initials in a circle, as on the card; the round links sit on the portrait's lower corners
    cardBody.innerHTML = `<div class="dhead${pic ? ' haspic' : ''}">${pic}<div class="dtext"><div class="dtitle"><h2 id="cardTitle">${esc(n.name)}</h2>${n.id === HUB ? '' : facetHtml.pills(n, f => f.partyBadge)}</div>`
      + (line ? `<div class="hint">${line}</div>` : '') // the group, in its colour, then the relationship and title
      + ((cons.length || alsoLink(n)) ? `<div class="dactions">${cons.length ? `<button type="button" class="netbtn ovbtn" data-ov="${esc(id)}">${NET_ICON}Show on the Corruptograph™</button>` : ''}${alsoLink(n) ? `<div class="dlinks">${alsoLink(n)}</div>` : ''}</div>` : '') // under the name, beside the portrait: the Corruptograph button, then the links to the person's other maps
      + '</div></div>'
      + ((n.story || n.hook) ? `<p class="story">${fmt(n.story || n.hook)}</p>` : '') // the story; a card without one reads its hook there instead, and a card with one does not repeat the hook
      + '<div class="dtools"><span class="dlabel">Details</span><button type="button" class="linkbtn" data-toggleall>Collapse all</button></div>'
      + facetHtml.panel(n)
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
  const VERSION = new URL(document.currentScript.src).searchParams.get('v'); // single source of truth: the ?v= in index.html
  $('#ver').textContent = `v${VERSION}`;
  // the version opens the log of data added, by date
  const longDate = d => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  $('#updatesBody').innerHTML = `<h2 id="updatesTitle">Updates</h2><p class="hint">Version ${esc(VERSION)}. Last updated ${esc(longDate(DATA.updates[0].date))}.</p>` + DATA.updates.map(u => `<h3>${esc(longDate(u.date))}</h3><ul>${u.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('');
  $('#ver').addEventListener('click', () => openModal($('#updates')));

  $('#overviewTitle').textContent = `${N[HUB].name}’s Corruptograph™`; // whose Corruptograph it is
  renderLegend();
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
  // Hovering or focusing a dot draws its links bold and names its neighbours; clicking it selects it, and its balloon opens the card. Dots the filters or the search leave out are faded.
  const overview = $('#overview'), ovMap = $('#ovMap'), ovCap = $('#ovCap');
  const OV = { size: 720, cx: 360, cy: 360, ring: 262 };
  const OV_BASE = { x: -40, y: 40, w: OV.size + 80, h: OV.size - 80 }, OV_ZMAX = 4; // the whole drawing in its own units, and the most the reader can zoom in
  let ovPos = {}, ovRank = {}, ovView = { z: 1, x: OV_BASE.x + OV_BASE.w / 2, y: OV_BASE.y + OV_BASE.h / 2 }, ovFrame = 0, ovDrag = null, ovSuppress = false;
  let ovHeld = null; // a person whose links stay lit while nothing is hovered (selected, or opened from a card's Connections)
  let ovSel = null; // the selected dot: it wears a ring and keeps its balloon until another dot, empty space or Reset is chosen
  const OV_IDLE = ''; // the caption names the dot under the pointer, and is empty otherwise (the how-to is in the folded help)
  const f1 = x => x.toFixed(1);
  function renderOverview() {
    const cats = Object.keys(CAT).filter(c => c !== 'center'), ids = Object.keys(N).filter(id => !isHub(id));
    const order = cats.flatMap(c => ids.filter(id => N[id].cat === c)).concat(ids.filter(id => !cats.includes(N[id].cat)));
    const payers = new Set(E.filter(e => e.flow).map(e => { const p = [e.a, e.b].find(isHub) || [e.a, e.b].find(x => N[x].family); return p === e.b ? e.a : e.b; })); // who pays the central figure or a child
    const gap = 1.6, step = 2 * Math.PI / (order.length + gap * cats.length);
    const pos = { [HUB]: { x: OV.cx, y: OV.cy, a: 0 } };
    let slot = 0, last = null;
    order.forEach((id, i) => {
      if (N[id].cat !== last) { if (last !== null) slot += gap; last = N[id].cat; }
      const a = -Math.PI / 2 + (slot++) * step, r = (payers.has(id) ? OV.ring : OV.ring - 30) - (order.length > 36 && i % 2 ? 48 : 0); // the dots that pay sit on the outer ring and the rest 30 inside it, so the money lines are the long ones and the drawing bursts outward; a crowded ring alternates between two radii
      pos[id] = { x: OV.cx + r * Math.cos(a), y: OV.cy + r * Math.sin(a), a };
    });
    const t = term.trim().toLowerCase(), active = sel.size > 0 || !!t;
    const hit = n => !active || (matchesFilters(n) && (!t || haystack(n).includes(t)));
    const edges = E.map(e => {
      // money runs to the payee: the central figure, or one of the central figure's children (money to a child is money to the parent)
      const payee = e.flow ? [e.a, e.b].find(isHub) || [e.a, e.b].find(x => N[x].family) : null, into = payee ? (payee === e.b ? 'b' : 'a') : null, hub = isHub(e.a) || isHub(e.b) || !!into;
      const A = pos[into === 'a' ? e.b : e.a], B = pos[into === 'a' ? e.a : e.b]; // a money line is drawn from the payer to the central figure
      const d = hub ? `M${f1(A.x)},${f1(A.y)} L${f1(B.x)},${f1(B.y)}`
        : `M${f1(A.x)},${f1(A.y)} Q${f1(OV.cx + (A.x + B.x - 2 * OV.cx) * .22)},${f1(OV.cy + (A.y + B.y - 2 * OV.cy) * .22)} ${f1(B.x)},${f1(B.y)}`; // a link bends toward the middle so it does not cross the dots
      return `<path class="ovedge ${e.kind}${hub ? ' hub' : ''}${into ? ` flow ${e.flow}` : ''}" data-a="${esc(e.a)}" data-b="${esc(e.b)}" d="${d}"/>`;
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
    $('#ovKey').innerHTML = ovKeyHtml();
    ovHeld = null; ovSel = null; ovMap.classList.remove('focus'); ovCap.textContent = OV_IDLE;
  }
  // Zoom and pan: the view is a window on the drawing (its centre and a zoom from 1 to 4). Dots, names and lines keep a steady size on the screen,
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
    // A name also waits its turn: a quarter of them at the start on a big map, fewer on a small one (a phone starts with about five), and all of them from 3x zoom.
    const rect = svg.getBoundingClientRect(), nodes = [...svg.querySelectorAll('.ovn')], rpx = r * k;
    const scr = p => ({ x: (p.x - v.x) * k + rect.width / 2, y: (p.y - v.y) * k + rect.height / 2 }); // a drawing point on the screen
    const everyName = on('names'), total = nodes.length, start = Math.min(.25, Math.max(.06, rect.width * rect.height / 3.4e6)), allowed = everyName ? total : Math.ceil(total * Math.min(1, start + (v.z - 1) * (1 - start) / 2)); // the share shown at the start follows the map's area, then rises to all of them by 3x zoom
    const taken = nodes.map(g => { const s = scr(ovPos[g.dataset.id]); return { x0: s.x - rpx, x1: s.x + rpx, y0: s.y - rpx, y1: s.y + rpx }; }); // every dot is in the way
    const clash = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    const byRank = [...nodes].sort((a, b) => ovRank[a.dataset.id] - ovRank[b.dataset.id]), keep = new Set();
    byRank.forEach(g => {
      const id = g.dataset.id, p = ovPos[id], s = scr(p), hubDot = isHub(id), rr = (hubDot ? 1.7 : 1) * rpx, wd = g.querySelector('text').textContent.length * 7 + 6;
      const right = Math.cos(p.a) >= 0, box = hubDot ? { x0: s.x - wd / 2, x1: s.x + wd / 2, y0: s.y + rr, y1: s.y + rr + 14 }
        : { x0: right ? s.x + rr + 3 : s.x - rr - 3 - wd, x1: right ? s.x + rr + 3 + wd : s.x - rr - 3, y0: s.y - 7, y1: s.y + 7 };
      const onScreen = box.x0 >= 2 && box.x1 <= rect.width - 2 && box.y0 >= 0 && box.y1 <= rect.height; // a name shows whole or not at all: no half names at the edges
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
    ovZoomEl.value = v.z; ovZoomEl.setAttribute('aria-valuetext', `${Math.round(v.z * 100)} percent`);
    if (ovSel) ovRestore(); // the selected dot's balloon follows it as the view moves
  }
  const ovLater = () => { cancelAnimationFrame(ovFrame); ovFrame = requestAnimationFrame(ovApply); };
  const ovToDrawing = (cx, cy) => new DOMPoint(cx, cy).matrixTransform(ovSvg().getScreenCTM().inverse());
  // zoom to z, keeping the drawing point under (cx, cy) where it is (the mouse pointer); no point means zoom on the middle of the view
  function ovSetZoom(z, cx, cy) {
    ovHideBalloon(); // a zoom moves the dots from under a balloon
    z = Math.min(OV_ZMAX, Math.max(1, z));
    const at = cx === undefined ? null : ovToDrawing(cx, cy);
    ovView.z = z; ovApply();
    if (at) { const now = ovToDrawing(cx, cy); ovView.x += at.x - now.x; ovView.y += at.y - now.y; ovApply(); }
  }
  ovMap.addEventListener('wheel', e => { e.preventDefault(); ovSetZoom(ovView.z * Math.exp(-e.deltaY * (e.deltaMode === 1 ? .05 : e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY); }, { passive: false }); // a trackpad pinch arrives as ctrl + wheel with small steps
  ovZoomEl.addEventListener('input', () => ovSetZoom(+ovZoomEl.value));
  $('#ovIn').addEventListener('click', () => ovSetZoom(ovView.z + .75));
  $('#ovOut').addEventListener('click', () => ovSetZoom(ovView.z - .75));
  $('#ovReset').addEventListener('click', () => { ovView = { z: 1, x: OV_BASE.x + OV_BASE.w / 2, y: OV_BASE.y + OV_BASE.h / 2 }; ovClear(); ovApply(); });
  // dragging moves a zoomed view; a drag that ends on a dot must not open it
  // a finger or a mouse drags a zoomed view; two fingers pinch it. A drag that ends on a dot must not open it.
  const ovPtrs = new Map();
  let ovPinch = null, ovType = 'mouse'; // ovType: what the last press was made with (a mouse, a finger or a pen)
  const ovPair = () => { const [a, b] = [...ovPtrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  ovMap.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ovType = e.pointerType;
    ovPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ovPtrs.size === 2) { const m = ovPair(); ovDrag = null; ovPinch = { d: m.d, z: ovView.z, at: ovToDrawing(m.x, m.y) }; ovSuppress = true; ovMap.classList.remove('drag'); } // the point of the drawing between the fingers stays between them
    else if (ovPtrs.size === 1 && ovView.z > 1) ovDrag = { x: e.clientX, y: e.clientY, vx: ovView.x, vy: ovView.y, id: e.pointerId, moved: false };
  });
  ovMap.addEventListener('pointermove', e => {
    if (!ovPtrs.has(e.pointerId)) return;
    ovPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ovPinch && ovPtrs.size === 2) { // zoom by the change in the fingers' distance, and move with the point between them, so a pinch can also pan
      const m = ovPair();
      ovHideBalloon(); ovView.z = Math.min(OV_ZMAX, Math.max(1, ovPinch.z * m.d / ovPinch.d)); ovApply();
      const now = ovToDrawing(m.x, m.y); ovView.x += ovPinch.at.x - now.x; ovView.y += ovPinch.at.y - now.y; ovApply();
      return;
    }
    if (!ovDrag) return;
    const dx = e.clientX - ovDrag.x, dy = e.clientY - ovDrag.y;
    if (!ovDrag.moved) { if (Math.hypot(dx, dy) < 5) return; ovDrag.moved = true; ovHideBalloon(); ovMap.setPointerCapture(ovDrag.id); ovMap.classList.add('drag'); }
    const k = ovScale(); ovView.x = ovDrag.vx - dx / k; ovView.y = ovDrag.vy - dy / k; ovLater();
  });
  const ovDragEnd = e => {
    ovPtrs.delete(e.pointerId);
    const wasPinch = !!ovPinch;
    if (ovPinch && ovPtrs.size < 2) ovPinch = null;
    if (ovDrag && ovDrag.moved) ovSuppress = true;
    ovDrag = null; ovMap.classList.remove('drag');
    if (wasPinch && ovPtrs.size === 1 && ovView.z > 1) { const [id, pt] = [...ovPtrs][0]; ovDrag = { x: pt.x, y: pt.y, vx: ovView.x, vy: ovView.y, id, moved: false }; } // the finger left after a pinch carries on as a drag
    if (!ovPtrs.size) setTimeout(() => { ovSuppress = false; }, 0); // the click that follows a drag or a pinch is not a tap
  };
  ['pointerup', 'pointercancel'].forEach(t => ovMap.addEventListener(t, ovDragEnd));
  new ResizeObserver(ovLater).observe(ovMap);
  function ovFocus(id) {
    const near = new Set([id]);
    ovMap.querySelectorAll('.ovedge').forEach(p => { const on = p.dataset.a === id || p.dataset.b === id; p.classList.toggle('hot', on); if (on) { near.add(p.dataset.a); near.add(p.dataset.b); } });
    ovMap.querySelectorAll('.ovn').forEach(g => { g.classList.toggle('hot', g.dataset.id === id); g.classList.toggle('nb', g.dataset.id !== id && near.has(g.dataset.id)); });
    ovMap.classList.toggle('focus', !!id);
    const n = id && N[id], k = id ? mapConsOf(id).length : 0;
    ovCap.innerHTML = n ? `<b>${esc(n.name)}</b>, ${k} connection${k === 1 ? '' : 's'}${n.role || (n.sub && n.sub[0]) ? `. ${esc(n.role || n.sub[0])}` : ''}` : OV_IDLE;
  }
  const ovNode = el => el && el.closest ? el.closest('.ovn') : null;
  // A balloon with the person's photo (or initials) in a circle, its tip on the dot: on hover or focus. Clicking it opens the card.
  const ovBalloon = $('#ovBalloon'), BALLOON = 96, TIP = 13;
  let ovHideTimer = 0;
  const ovUnlabel = () => ovMap.querySelectorAll('.ovn.ballooned').forEach(x => x.classList.remove('ballooned')); // a dot's own name hides while its balloon is up (the balloon and the caption name it)
  const ovHideBalloon = () => { clearTimeout(ovHideTimer); ovBalloon.hidden = true; ovUnlabel(); };
  const ovHideSoon = () => { clearTimeout(ovHideTimer); ovHideTimer = setTimeout(() => { ovFocus(ovHeld); ovRestore(); }, 150); }; // a short grace, so the pointer can cross the gap from the dot to the balloon; then the selected dot's balloon is back, or none
  // the selected dot's balloon, if the dot is in view; otherwise none
  function ovRestore() {
    clearTimeout(ovHideTimer);
    const g = ovSel && ovMap.querySelector(`.ovn[data-id="${CSS.escape(ovSel)}"]`), svg = ovSvg();
    if (g && svg) { const c = g.querySelector('circle').getBoundingClientRect(), r = svg.getBoundingClientRect(); if (c.left >= r.left && c.right <= r.right && c.top >= r.top && c.bottom <= r.bottom) { ovShowBalloon(g); return; } }
    ovHideBalloon();
  }
  // choosing a dot rings it, keeps its links lit and keeps its balloon; the balloon opens the card
  function ovSelect(id) {
    ovSel = id; ovHeld = id;
    ovMap.querySelectorAll('.ovn.sel').forEach(x => x.classList.remove('sel'));
    const g = ovMap.querySelector(`.ovn[data-id="${CSS.escape(id)}"]`); if (g) g.classList.add('sel');
    ovFocus(id); ovRestore();
  }
  function ovClear() { ovSel = null; ovHeld = null; ovMap.querySelectorAll('.ovn.sel').forEach(x => x.classList.remove('sel')); ovFocus(null); ovHideBalloon(); }
  const ovShowBalloon = g => {
    clearTimeout(ovHideTimer);
    const id = g.dataset.id, c = g.querySelector('circle').getBoundingClientRect(), w = ovBalloon.parentElement.getBoundingClientRect();
    const hub = ovMap.querySelector(`.ovn[data-id="${CSS.escape(HUB)}"] circle`).getBoundingClientRect();
    const x = c.left + c.width / 2 - w.left, y = c.top + c.height / 2 - w.top, r = c.width / 2, need = BALLOON + TIP + 6;
    // The balloon sits on the side of its dot that covers the fewest other dots (a covered dot cannot be hovered or clicked), preferring the side facing away from the middle, and only on a side with room.
    const dx = x - (hub.left + hub.width / 2 - w.left), dy = y - (hub.top + hub.height / 2 - w.top);
    const opp = { up: 'down', down: 'up', left: 'right', right: 'left' }, v = dy <= 0 ? 'up' : 'down', h = dx < 0 ? 'left' : 'right';
    const prefer = Math.abs(dy) >= Math.abs(dx) ? [v, h, opp[h], opp[v]] : [h, v, opp[v], opp[h]];
    const room = { up: y - r >= need, down: w.height - y - r >= need, left: x - r >= need, right: w.width - x - r >= need };
    const spot = dir => dir === 'up' || dir === 'down'
      ? { left: Math.min(Math.max(x - BALLOON / 2, 4), w.width - BALLOON - 4), top: dir === 'up' ? y - r - TIP - BALLOON : y + r + TIP }
      : { top: Math.min(Math.max(y - BALLOON / 2, 4), w.height - BALLOON - 4), left: dir === 'left' ? x - r - TIP - BALLOON : x + r + TIP };
    const others = [...ovMap.querySelectorAll('.ovn')].filter(n => n !== g).map(n => { const b = n.querySelector('circle').getBoundingClientRect(); return [b.left + b.width / 2 - w.left, b.top + b.height / 2 - w.top]; });
    const covers = s => others.filter(([ox, oy]) => Math.hypot(ox - (s.left + BALLOON / 2), oy - (s.top + BALLOON / 2)) < BALLOON / 2 + r + 2).length; // the balloon is a circle
    const dir = prefer.filter(d => room[d]).map((d, i) => ({ d, score: covers(spot(d)) * 10 + i })).sort((a, b) => a.score - b.score).map(o => o.d)[0] || prefer[0];
    const { left, top } = spot(dir), tip = dir === 'up' || dir === 'down' ? x - left : y - top;
    if (ovBalloon.dataset.id !== id || !ovBalloon.firstChild) ovBalloon.innerHTML = avatar(id, '', BALLOON, 'decoding="async"', `${id}-lg`); // the picture is set once per person, so a balloon that follows a pan or zoom does not reload it
    ovBalloon.dataset.id = id;
    ovBalloon.className = `ovballoon cat-${N[id].cat}${dir === 'up' ? '' : ' ' + (dir === 'down' ? 'below' : dir)}`;
    ovBalloon.style.left = `${left}px`;
    ovBalloon.style.top = `${top}px`;
    ovBalloon.style.setProperty('--tip', `${Math.min(Math.max(tip, 20), BALLOON - 20)}px`);
    ovBalloon.hidden = false;
    ovUnlabel(); g.classList.add('ballooned');
  };
  ['mouseover', 'focusin'].forEach(t => ovMap.addEventListener(t, e => { const g = ovNode(e.target); if (g) { ovFocus(g.dataset.id); ovShowBalloon(g); } }));
  ['mouseout', 'focusout'].forEach(t => ovMap.addEventListener(t, e => { if (ovNode(e.target) && !ovNode(e.relatedTarget)) ovHideSoon(); }));
  // the balloon is a way into the card: it stays while the pointer crosses from the dot to it, and a click on it opens the card
  ovBalloon.addEventListener('mouseenter', () => clearTimeout(ovHideTimer));
  ovBalloon.addEventListener('mouseleave', () => ovHideSoon());
  ovBalloon.addEventListener('click', e => {
    // a dot that sits under the balloon still takes the click: it is selected, as it would be without the balloon over it
    const under = [...ovMap.querySelectorAll('.ovn')].find(n => { const b = n.querySelector('circle').getBoundingClientRect(); return n.dataset.id !== ovBalloon.dataset.id && Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) <= b.width / 2 + 3; });
    if (under) { ovSelect(under.dataset.id); return; }
    const id = ovBalloon.dataset.id; if (id) ovOpen({ dataset: { id } });
  });
  // A card chosen on the Corruptograph opens over it (as a modal, so it sits above it); closing the card leaves it open.
  const ovOpen = g => {
    const id = g.dataset.id; // the balloon stays under the card, so closing the card returns to the selected dot
    if (cardDlg.open) { cardDlg.addEventListener('close', () => pin(id), { once: true }); cardDlg.close(); } // a card already open (beside the map, or under it from before the map opened) is closed first, to reopen above the map
    else pin(id);
  };
  // a click on a dot selects it; a click on empty space lets go. The card opens from the balloon (or from Enter on a dot that is already selected).
  // A fingertip covers several dots at once (they are 12px across and often 15px apart), so a tap with a finger or a pen picks the dot nearest the tap, within a fingertip's reach,
  // unless the tap is on a name, which belongs to its own dot. A mouse click must hit the dot.
  const TAP_REACH = 22;
  function ovNearest(x, y) {
    let best = null, bd = TAP_REACH;
    ovMap.querySelectorAll('.ovn').forEach(g => { const c = g.querySelector('circle').getBoundingClientRect(), d = Math.hypot(c.left + c.width / 2 - x, c.top + c.height / 2 - y); if (d < bd) { bd = d; best = g; } });
    return best;
  }
  ovMap.addEventListener('click', e => {
    if (ovSuppress) return;
    let g = ovNode(e.target);
    if (ovType !== 'mouse' && !(e.target.closest && e.target.closest('.ovlbl'))) g = ovNearest(e.clientX, e.clientY);
    if (g) ovSelect(g.dataset.id); else ovClear();
  });
  ovMap.addEventListener('keydown', e => { const g = ovNode(e.target); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (ovSel === g.dataset.id) ovOpen(g); else ovSelect(g.dataset.id); } });
  // open the Corruptograph, with one person's links held lit when a card's Connections asked for them
  function openOverview(id) {
    if (overview.open) { if (cardDlg.open) cardDlg.close(); } else { renderOverview(); openModal(overview); }
    if (id) ovSelect(id);
  }
  const toggleOverview = () => { if (overview.open) overview.close(); else openOverview(); };
  $('#overviewBtn').addEventListener('click', toggleOverview);

  [cardDlg, $('#updates'), $('#options'), helpPanel, overview].forEach(d => {
    d.addEventListener('keydown', e => trapTab(e, d));
    d.addEventListener('close', () => { // focus returns to where it was, unless the reader has moved it elsewhere (a blank in the sentence, say)
      if (d.open) return; // closed and reopened at once (the address changed to another card): this event is the old close, and the new opening keeps its own opener
      const o = openers.get(d), at = document.activeElement;
      openers.delete(d);
      if (o && o.isConnected && (at === document.body || d.contains(at))) o.focus({ preventScroll: true });
    });
    d.addEventListener('click', e => { if (e.target === d && d.matches(':modal')) d.close(); });
    d.querySelector('.x').addEventListener('click', () => d.close());
  });
  addEventListener('click', e => { if (e.target === document.body && cardDlg.open && !cardDlg.matches(':modal')) cardDlg.close(); }); // a click on the scrim behind the card
  overview.addEventListener('close', () => { if (overview.open) return; ovPtrs.clear(); ovPinch = null; ovDrag = null; ovSuppress = false; ovHideBalloon(); }); // a gesture cut short by closing leaves nothing behind
  cardDlg.addEventListener('close', () => { if (pinned && !cardDlg.open) clearSelection(); }); // closed by the reader, not reopened for another card (the event arrives after the new card is already open when the address changes)
  $('#helpBtn').addEventListener('click', toggleHelp);
  $('#ovHelp').addEventListener('click', () => { toggleHelp(); if (helpPanel.open) $('#helpOv').scrollIntoView({ block: 'start' }); }); // on a phone the Corruptograph's key is in the help, so open it there

  // keyboard shortcuts (ignored while typing)
  const keyActions = { '?': toggleHelp, o: toggleOverview, '/': () => { searchBox.focus(); searchBox.select(); }, escape: () => { if (pinned) clearSelection(); else if (helpPanel.open) helpPanel.close(); } }; // Esc closes the card on top first (clearSelection closes its dialog)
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
      if (held || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.off'))) return; // a held card keeps its lines until a tap elsewhere, and moving onto a pill must not clear them (the pill would vanish before the tap lands)
      if (c && !pinned && c !== cardOf(e.relatedTarget)) handler(c.dataset.id);
    }));
  });

  // Press and hold a card (touch) to see its connections without opening it: the lines and the off-screen pills show as they do under a mouse,
  // the click that follows the release is swallowed, and the next touch elsewhere clears them. A tap still opens the card.
  const HOLD_MS = 450, HOLD_SLOP = 10;
  let hold = null, held = null, heldClickUntil = 0, clearTap = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    if (heldClickUntil !== Infinity) heldClickUntil = 0; // a new touch ends the wait to swallow the click of the last hold (a phone sends none), so a quick tap on a pill is not lost
    if (e.target.closest('.off')) return; // a touch on a strip of pills (to swipe it) leaves the lines as they are
    const c = cardOf(e.target);
    clearTap = held && c !== els[held] ? { x: e.clientX, y: e.clientY } : null; // a touch elsewhere clears the connections only if it ends as a tap: a swipe to scroll keeps them
    if (hold) clearTimeout(hold.timer);
    hold = null;
    if (!c || pinned || e.target.closest('select, a, button:not(.n)')) return;
    hold = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { held = c.dataset.id; heldClickUntil = Infinity; clearTap = null; previewCard(held); hold = null; }, HOLD_MS) };
  }, { passive: true });
  document.addEventListener('pointermove', e => { if (clearTap && Math.hypot(e.clientX - clearTap.x, e.clientY - clearTap.y) > HOLD_SLOP) clearTap = null; if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > HOLD_SLOP) { clearTimeout(hold.timer); hold = null; } }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, ev => { if (clearTap && ev.type === 'pointerup') { held = null; reset(); } clearTap = null; if (hold) { clearTimeout(hold.timer); hold = null; } if (heldClickUntil === Infinity) heldClickUntil = Date.now() + 700; }, { passive: true }));
  document.addEventListener('click', e => { if (Date.now() < heldClickUntil) { heldClickUntil = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true); // the click after a hold is not a tap
  document.addEventListener('contextmenu', e => { if (TOUCH.matches && (cardOf(e.target) || e.target.closest('.off'))) e.preventDefault(); }); // no browser menu over a card or a pill on a touch screen

  document.addEventListener('click', e => {
    if (e.target.closest('#overviewBtn')) return; // the Corruptograph button opens the overview and nothing else, though it sits on the hub card
    if (e.target.closest('.sentence')) return; // choosing in a blank does not open the card
    if (e.target.closest('[data-resetfilter]')) { sel.clear(); setTerm(''); syncButtons(); clearSelection(); return; } // every blank back to anything, the search cleared
    if (e.target.closest('[data-toggleall]')) { const open = !sections().some(d => d.open); sections().forEach(d => { d.open = open; }); syncToggleAll(); return; }
    const onOv = e.target.closest('[data-ov]');
    if (onOv) { openOverview(onOv.dataset.ov); return; } // a card's Connections: light them on the Corruptograph
    const pill = e.target.closest('[data-pill]'); // an off-screen pill: open that person's card
    if (pill) { held = null; reset(); pin(pill.dataset.pill); return; }
    const go = e.target.closest('[data-go]');
    if (go) { pin(go.dataset.go); return; }
    if (e.target.closest('a')) return; // external links
    const c = cardOf(e.target);
    if (c) pin(c.dataset.id);
  });
  document.addEventListener('change', e => {
    const m = e.target.closest ? e.target.closest('select.slot') : null;
    if (!m) return;
    if (m.dataset.who !== undefined) { location.href = m.value; return; } // the name: another person's map
    SLOTS.find(x => x.id === m.dataset.slot).keys.forEach(k => sel.delete(k));
    if (m.value) sel.add(m.value);
    syncButtons(); clearSelection();
  });
  function setSearch(value) { setTerm(value); clearSelection(); }
  searchBox.addEventListener('input', () => setSearch(searchBox.value));
  searchClear.addEventListener('click', () => { setSearch(''); searchBox.focus(); });
  // Options: the theme (dark unless the reader chose light) and whether a card's details start open
  const root = document.documentElement, optionsDlg = $('#options');
  const THEMES = ['dark', 'light', 'system'];
  const savedTheme = storage.get(STORE.theme);
  if (THEMES.includes(savedTheme)) root.dataset.theme = savedTheme;
  // The display choices are saved on this device and applied as attributes on the page, which the stylesheet reads.
  // The on/off checkboxes in Options: the input's name and the saved choice it sets (STORE). One line here adds an option, and it shows on the page as a data-<flag> attribute for the
  // stylesheet to read, unless the script alone uses it (NOT_ON_PAGE) or applyPrefs handles it by hand (palette).
  const OPTION_FLAGS = { optCompact: 'compact', optContrast: 'contrast', optMotion: 'motion', optNames: 'names', optNoTutorial: 'notutorial', optPlain: 'plain', optPalette: 'palette', optReadable: 'readable', optRemember: 'remember' };
  const NOT_ON_PAGE = ['names', 'remember', 'palette', 'notutorial'];
  const PAGE_FLAGS = Object.values(OPTION_FLAGS).filter(f => !NOT_ON_PAGE.includes(f));
  const applyPrefs = () => {
    if (textSize() === 'normal') delete root.dataset.text; else root.dataset.text = textSize();
    PAGE_FLAGS.forEach(f => root.toggleAttribute('data-' + f, on(f)));
    if (on('palette')) root.dataset.palette = 'cb'; else delete root.dataset.palette;
  };
  applyPrefs();
  const syncOptions = () => {
    optionsDlg.querySelector(`[name=optTheme][value=${THEMES.includes(root.dataset.theme) ? root.dataset.theme : 'dark'}]`).checked = true;
    optionsDlg.querySelector(`[name=optPanel][value=${storage.get(STORE.panel) === 'window' ? 'window' : 'side'}]`).checked = true;
    optionsDlg.querySelector(`[name=optDetails][value=${detailsOpen() ? 'open' : 'closed'}]`).checked = true;
    optionsDlg.querySelector(`[name=optText][value=${textSize()}]`).checked = true;
    Object.entries(OPTION_FLAGS).forEach(([name, key]) => { optionsDlg.querySelector(`[name=${name}]`).checked = on(key); });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) optionsDlg.querySelector('[name=optMotion]').checked = true; // the device asks for less motion: the box shows it
    optionsDlg.querySelector('[name=optPhotos]').checked = storage.get(STORE.photos) === 'off';
  };
  $('#optionsBtn').addEventListener('click', () => { syncOptions(); openModal(optionsDlg); });
  optionsDlg.addEventListener('change', e => {
    if (e.target.name === 'optTheme') { root.dataset.theme = e.target.value; storage.set(STORE.theme, e.target.value); }
    const flag = OPTION_FLAGS[e.target.name];
    if (flag) { storage.set(STORE[flag], e.target.checked ? 'on' : 'off'); applyPrefs(); }
    if (e.target.name === 'optNoTutorial') { const w = document.querySelector('select[data-who]'); if (w) w.innerHTML = whoHtml(); } // the name menu follows at once
    if (e.target.name === 'optRemember') { if (e.target.checked) syncUrl(); else storage.remove(STORE.filter); }
    if (e.target.name === 'optPanel') storage.set(STORE.panel, e.target.value);
    if (e.target.name === 'optPhotos') { storage.set(STORE.photos, e.target.checked ? 'off' : 'on'); location.reload(); } // the photos are chosen when the cards are built
    if (e.target.name === 'optText') { storage.set(STORE.text, e.target.value); applyPrefs(); relayout(); }
    if (e.target.name === 'optDetails') { storage.set(STORE.details, e.target.value); sections().forEach(d => { d.open = e.target.value === 'open'; }); syncToggleAll(); } // an open card follows at once
  });
  // Reset to defaults: forget every saved choice and apply the defaults at once (the page reloads only if the photos were hidden)
  $('#optReset').addEventListener('click', () => {
    const hidPhotos = storage.get(STORE.photos) === 'off';
    Object.values(STORE).forEach(k => storage.remove(k));
    delete root.dataset.theme;
    applyPrefs(); sections().forEach(d => { d.open = false; }); syncToggleAll(); syncOptions(); relayout();
    const w = document.querySelector('select[data-who]'); if (w) w.innerHTML = whoHtml();
    if (hidPhotos) location.reload();
  });
  const relayout = () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(paintSelection); };
  addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(viewEl); // the help panel makes the map narrower without a window resize

  $('#report').href = `${REPO}/issues/new`;
  addEventListener('hashchange', applyHash);
  if (!location.hash && storage.get(STORE.remember) === 'on' && storage.get(STORE.filter)) history.replaceState(null, '', location.pathname + location.search + '#' + storage.get(STORE.filter)); // Options: remember my filter
  applyHash(); // open the view named in the address, if any
  document.documentElement.classList.add('ready'); // reveals the main area (see styles.css)
})();
