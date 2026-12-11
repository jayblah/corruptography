// The audit trail for sources: sources-log/<map>.csv, one file per map, records every source added to, removed from or changed on a card, with the date, the version, what claim it supports and how it was checked.
// One file per map keeps a branch that changes one map's sources from conflicting with a branch that changes another's, and keeps each map's history short enough to read.
//
//   node tools/sources-log.js sync --claim "what the new source supports" --verified "how it was checked"
//        compares the data files with the log and appends a row for each source added, removed or changed since the last row.
//        --claim and --verified apply to every source added in that run, so run it after each batch that shares one reason.
//   node tools/sources-log.js sync --notes notes.json
//        the same, with a claim and a check for each source: {"added": {"<url>": {"claim": "...", "verified": "..."}}, "removed": {"<url>": "why it went"}}.
//   node tools/sources-log.js check      fails if the data files and the log disagree, if an added row has no claim or no verification, or if a source is from an aggregator.
//   node tools/sources-log.js diff       prints what changed since the last log row, as JSON (to build a --notes file).
//   node tools/sources-log.js report     rebuilds notes/SOURCES-AUDIT.md and notes/sources-audit.csv (the owner's readable audit) from the data files.
//   node tools/sources-log.js purge      a dry run, changes nothing: prints (markdown) every source below the top three tiers, grouped by map and card, the cards that would be left with no source and the
//        connections that go with them. The real purge is a later, separate change that removes these and logs each removal.
//   node tools/sources-log.js baseline   writes the first log from the data files (only when the sources-log folder does not exist).
//
// check.js runs `check`, so a pull request that changes a card's sources without a log row fails the Data check.
// The log is append-only: never edit or delete a row. To fix a mistake, add a row.
const fs = require('fs');
const path = require('path');
const { loadData, PAGES } = require('./data-loader');
const { T, tierOf, OK_TIERS, classed } = require('./source-tiers');

const ROOT = path.resolve(__dirname, '..');
const LOG_DIR = path.join(ROOT, 'sources-log');
const COLS = ['date', 'version', 'action', 'map', 'card_id', 'card_name', 'site', 'outlet', 'tier', 'flag', 'label', 'url', 'claim', 'verified'];

// ---------- csv ----------
const cell = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
const toCsv = rows => '﻿' + [COLS.join(',')].concat(rows.map(r => COLS.map(c => cell(r[c])).join(','))).join('\n') + '\n';
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// ---------- the data ----------
const version = () => ((fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/styles\.css\?v=([\d.]+)/) || [])[1]) || '';
function dataRows() {
  const rows = [];
  for (const page of PAGES) {
    const D = loadData(path.join(ROOT, page.data));
    const map = D.nodes[D.hub].name;
    for (const [id, n] of Object.entries(D.nodes)) for (const s of n.sources || []) {
      const t = tierOf(s.u);
      rows.push({ map, card_id: id, card_name: n.name, site: t.domain, outlet: t.outlet, tier: t.tier, flag: s.s, label: s.l, url: s.u });
    }
  }
  return rows;
}
const key = r => `${r.map}|${r.card_id}|${r.url}`;

// each map's log file, named by its data file (data/thiel.js -> sources-log/thiel.csv)
let mapFiles;
const MAPS = () => mapFiles ||= PAGES.map(page => { const D = loadData(path.join(ROOT, page.data)); return { name: D.nodes[D.hub].name, file: path.join(LOG_DIR, path.basename(page.data, '.js') + '.csv') }; });
// the whole log: every map's file, in file-name order (a source's state is its last row, and its rows all live in one file)
const readLog = () => (fs.existsSync(LOG_DIR) ? fs.readdirSync(LOG_DIR).filter(f => f.endsWith('.csv')).sort().flatMap(f => parseCsv(fs.readFileSync(path.join(LOG_DIR, f), 'utf8'))) : []);
// adds rows to the end of their map's file, leaving the rows already there as they are
function appendRows(rows) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const byFile = new Map();
  for (const r of rows) {
    const m = MAPS().find(x => x.name === r.map);
    if (!m) throw new Error(`no map is named "${r.map}", so its log file is unknown`);
    if (!byFile.has(m.file)) byFile.set(m.file, []);
    byFile.get(m.file).push(r);
  }
  for (const [file, add] of byFile) fs.writeFileSync(file, toCsv((fs.existsSync(file) ? parseCsv(fs.readFileSync(file, 'utf8')) : []).concat(add)));
}

// the state the log describes now: the last row for each (map, card, url), unless that row removed it
function logState(log) {
  const st = new Map();
  for (const r of log) { if (r.action === 'removed') st.delete(key(r)); else st.set(key(r), r); }
  return st;
}

function diff() {
  const log = readLog(), st = logState(log), now = new Map(dataRows().map(r => [key(r), r]));
  const added = [], removed = [], changed = [];
  for (const [k, r] of now) { const o = st.get(k); if (!o) added.push(r); else if (o.flag !== r.flag || o.label !== r.label) changed.push({ r, o }); }
  for (const [k, o] of st) if (!now.has(k)) removed.push(o);
  return { log, st, now, added, removed, changed };
}

// ---------- commands ----------
function args() {
  const a = process.argv.slice(3), o = {};
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  return o;
}
function sync() {
  const o = args(), d = diff();
  let notes = { added: {}, removed: {} };
  if (o.notes && o.notes !== true) notes = Object.assign(notes, JSON.parse(fs.readFileSync(o.notes, 'utf8')));
  const noteFor = r => notes.added[r.url] || {};
  const claimOf = r => noteFor(r).claim || (o.claim !== true && o.claim) || '';
  const verifiedOf = r => noteFor(r).verified || (o.verified !== true && o.verified) || '';
  if (!d.added.length && !d.removed.length && !d.changed.length) { console.log('The log already matches the data files.'); return; }
  const missing = d.added.filter(r => !claimOf(r) || !verifiedOf(r));
  if (missing.length) {
    console.error(`${missing.length} added source(s) need a claim and a note on how they were checked (--claim and --verified, or --notes file.json):`);
    missing.forEach(r => console.error(`  + ${r.map} / ${r.card_name}: ${r.url}`));
    process.exit(1);
  }
  const date = new Date().toISOString().slice(0, 10), v = version(), out = [];
  const base = r => ({ date, version: v, map: r.map, card_id: r.card_id, card_name: r.card_name, site: r.site, outlet: r.outlet, tier: r.tier, flag: r.flag, label: r.label, url: r.url });
  d.added.forEach(r => out.push({ ...base(r), action: 'added', claim: claimOf(r), verified: verifiedOf(r) }));
  d.removed.forEach(r => out.push({ ...base(r), action: 'removed', claim: notes.removed[r.url] || (o.reason !== true && o.reason) || '', verified: '' }));
  d.changed.forEach(({ r, o: old }) => out.push({ ...base(r), action: 'updated', claim: [old.flag !== r.flag ? `flag ${old.flag} to ${r.flag}` : '', old.label !== r.label ? 'label changed' : ''].filter(Boolean).join('; '), verified: (o.verified !== true && o.verified) || '' }));
  appendRows(out);
  console.log(`Logged ${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} updated at v${v}.`);
}
function baseline() {
  if (fs.existsSync(LOG_DIR)) { console.error('The sources-log folder already exists.'); process.exit(1); }
  const date = new Date().toISOString().slice(0, 10), v = version();
  appendRows(dataRows().map(r => ({ ...r, date, version: v, action: 'baseline', claim: '', verified: 'Existed before the log was started' })));
  console.log('Wrote the baseline log.');
}
// returns a list of problems (check.js prints them)
function check() {
  const bad = [], d = diff();
  if (!d.log.length) return ['The sources-log folder is missing. Run: node tools/sources-log.js baseline'];
  d.added.forEach(r => bad.push(`sources-log: ${r.map} / ${r.card_name}: source not in the log (${r.url}). Run: node tools/sources-log.js sync --claim "..." --verified "..."`));
  d.removed.forEach(r => bad.push(`sources-log: ${r.map} / ${r.card_name}: source removed but not logged (${r.url}). Run: node tools/sources-log.js sync --reason "..."`));
  d.changed.forEach(({ r }) => bad.push(`sources-log: ${r.map} / ${r.card_name}: flag or label changed but not logged (${r.url}). Run: node tools/sources-log.js sync`));
  for (const r of d.log) if (r.action === 'added' && (!r.claim.trim() || !r.verified.trim())) bad.push(`sources-log: added row for ${r.card_name} (${r.url}) has no claim or no verification`);
  for (const r of d.log) if (r.action === 'removed' && !r.claim.trim()) bad.push(`sources-log: removed row for ${r.card_name} (${r.url}) has no reason`);
  const seen = new Set();
  for (const r of dataRows()) { const k = key(r); if (seen.has(k)) bad.push(`${r.map} / ${r.card_name}: the same source is listed twice (${r.url})`); seen.add(k); }
  for (const r of dataRows()) if (r.tier === T.AGG) bad.push(`${r.map} / ${r.card_name}: ${r.outlet} is an aggregator, not a source (${r.url}). Cite the outlet or record it rewrites.`);
  return bad;
}
function syndicationCount() { return dataRows().filter(r => r.tier === T.SYN && /yahoo|aol/.test(r.site)).length; }

// ---------- the owner's readable audit ----------
function report() {
  const rows = dataRows(), tiers = Object.values(T);
  const byCard = {}; rows.forEach(r => (byCard[`${r.map}|${r.card_id}`] ||= []).push(r));
  const weak = Object.values(byCard).filter(l => !l.some(r => OK_TIERS.has(r.tier) && r.flag === 'ok'));
  const domains = {}; rows.forEach(r => { const d = (domains[r.site] ||= { n: 0, blocked: 0, tier: r.tier, outlet: r.outlet }); d.n++; if (r.flag === 'blocked') d.blocked++; });
  const esc = s => String(s).replace(/\|/g, '\\|');
  let md = `# Source audit\n\nBuilt ${new Date().toISOString().slice(0, 10)} at v${version()} from the data files. ${rows.length} source entries, ${Object.keys(domains).length} sites, ${Object.keys(byCard).length} cards. Every change since is in sources-log/.\n\n`;
  md += '## Tiers\n\n| Tier | Entries | Sites |\n|---|---|---|\n';
  tiers.forEach(t => { const rs = rows.filter(r => r.tier === t); md += `| ${t} | ${rs.length} | ${new Set(rs.map(r => r.site)).size} |\n`; });
  md += '\n## Cards with no readable source from tiers 1 to 3\n\n' + (weak.length ? weak.map(l => `- ${l[0].map} map, ${l[0].card_name}: ${l.map(r => `${r.outlet} [${r.flag}]`).join('; ')}`).join('\n') : 'None.') + '\n';
  for (const t of [T.AGG, T.SYN, T.REVIEW]) {
    md += `\n## ${t}\n\n`;
    const rs = rows.filter(r => r.tier === t);
    md += rs.length ? rs.map(r => `- ${r.map} map, ${r.card_name}: ${esc(r.label)} ${r.url} [${r.flag}]`).join('\n') + '\n' : 'None.\n';
  }
  md += '\n## All sites by tier\n\n';
  tiers.forEach(t => { md += `### ${t}\n\n| Site | Outlet | Entries | Blocked |\n|---|---|---|---|\n`; Object.entries(domains).filter(([, v]) => v.tier === t).sort((a, b) => b[1].n - a[1].n).forEach(([h, v]) => { md += `| ${h} | ${esc(v.outlet)} | ${v.n} | ${v.blocked} |\n`; }); md += '\n'; });
  // sites that are classed but no card cites yet: the aggregators ruled out (the daily reading list reads some for leads) and sources waiting for a card
  md += '\n## Classed, not cited by any card\n\n| Site | Outlet | Tier | Note |\n|---|---|---|---|\n';
  classed().filter(([dom]) => !domains[dom]).sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0])).forEach(([dom, tier, outlet, note]) => { md += `| ${dom} | ${esc(outlet)} | ${tier} | ${esc(note)} |\n`; });
  fs.writeFileSync(path.join(ROOT, 'notes/SOURCES-AUDIT.md'), md);
  const cols = ['map', 'card_name', 'card_id', 'tier', 'outlet', 'site', 'flag', 'label', 'url'];
  fs.writeFileSync(path.join(ROOT, 'notes/sources-audit.csv'), '﻿' + [cols.join(',')].concat(rows.map(r => cols.map(c => cell(r[c])).join(','))).join('\n') + '\n');
  console.log(`Wrote notes/SOURCES-AUDIT.md and notes/sources-audit.csv (${rows.length} entries).`);
}

// ---------- a dry run of dropping everything below the top three tiers ----------
function purgePreview() {
  const rows = dataRows(), lines = [];
  const low = r => !OK_TIERS.has(r.tier);
  const byTier = {}; rows.filter(low).forEach(r => { byTier[r.tier] = (byTier[r.tier] || 0) + 1; });
  lines.push(`# Purge dry run: sources below the top three tiers`, '', `${rows.filter(low).length} of ${rows.length} source entries are in tiers 4 to 9. Nothing has been changed.`, '', '| Tier | Entries |', '|---|---|', ...Object.entries(byTier).sort().map(([t, n]) => `| ${t} | ${n} |`), '');
  for (const page of PAGES) {
    const D = loadData(path.join(ROOT, page.data)), map = D.nodes[D.hub].name;
    const mine = rows.filter(r => r.map === map), cards = {};
    mine.forEach(r => (cards[r.card_id] ||= []).push(r));
    const lost = Object.keys(D.nodes).filter(id => id !== D.hub && !(cards[id] || []).some(r => !low(r)));
    const lowRows = mine.filter(low);
    lines.push(`## ${map} map`, '', `${lowRows.length} sources would go, from ${new Set(lowRows.map(r => r.card_id)).size} of ${Object.keys(D.nodes).length} cards (the central card included). ${lost.length ? `${lost.length} card${lost.length === 1 ? '' : 's'} would be left with no source.` : 'Every card keeps at least one top-tier source.'}`, '');
    if (lost.length) {
      lines.push('Cards left with no source (their connections would go too):', '');
      lost.forEach(id => { const cons = D.edges.filter(e => e.a === id || e.b === id); lines.push(`- **${D.nodes[id].name}** (${(cards[id] || []).map(r => r.outlet).join(', ') || 'no sources'}), ${cons.length} connection${cons.length === 1 ? '' : 's'}: ${cons.map(e => `${e.a === id ? D.nodes[e.b].name : D.nodes[e.a].name} (${e.kind})`).join(', ')}`); });
      lines.push('');
    }
    Object.entries(cards).forEach(([id, rs]) => { const gone = rs.filter(low); if (!gone.length) return; lines.push(`- ${D.nodes[id].name}: ` + gone.map(r => `${r.outlet} [${r.tier[0]}]`).join('; ') + (rs.length === gone.length ? '  **(all of its sources)**' : '')); });
    lines.push('');
  }
  console.log(lines.join('\n'));
}

module.exports = { check, syndicationCount };
if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'sync') sync();
  else if (cmd === 'baseline') baseline();
  else if (cmd === 'report') report();
  else if (cmd === 'purge') purgePreview();
  else if (cmd === 'diff') { const d = diff(); console.log(JSON.stringify({ added: d.added.map(r => ({ url: r.url, map: r.map, card: r.card_name, flag: r.flag })), removed: d.removed.map(r => ({ url: r.url, map: r.map, card: r.card_name })), changed: d.changed.map(c => ({ url: c.r.url })) }, null, 1)); }
  else if (cmd === 'check') { const b = check(); b.forEach(m => console.error(m)); if (b.length) process.exit(1); console.log('sources-log/ matches the data files.'); }
  else console.error('Usage: node tools/sources-log.js sync|check|report|purge|baseline');
}
