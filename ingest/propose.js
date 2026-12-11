// The proposal job. Usage: node ingest/propose.js [--apply] [--map trump] [--out ingest/proposal.md]
//
// It reads ingest-log/<map>.txt for leads the owner marked `add`, pairs a pardon on the Justice Department's clemency list with the person's gifts in the FEC's records,
// and proposes a change to the map: a patch to a card already there (sources, a missing connection, a note where a figure on the card differs from the records)
// or a new card. It writes the proposal as markdown (the body of a draft pull request) and, with --apply, makes the edit in the data files, the sources log and the decision log.
// It never merges and never writes a story. A new card gets one templated line as its hook (the biggest gift and the grant), a draft for the owner to rewrite; it states only what the two
// official records say, in the order they happened. The owner runs `node tools/hooks-edit.js add` afterwards (the hook file is local, so a job on GitHub cannot).
//
// The rules that decide whether a pairing may be proposed (the owner's, 2026-12-11):
//   1. One identity. Every FEC gift under the name comes from one person: the same state and a similar city or the same ZIP. Two people with the same name make the lead "ambiguous",
//      unless the owner names the state in the log line (`state:AZ`), which keeps only that person's gifts.
//   2. A second confirmation, independent of the name. The distinctive words of the employer on the FEC filings (not "self employed", "retired" and the like) must appear in
//      the card's own text (a person already on the map) or in the page named by `confirm:<url>` in the log line (a new card), and that page must also name the person and say pardon or commutation.
//   3. Memo items (the FEC's `memo_code` X) are not gifts; they are left out of every figure, but their employer text still helps identify the donor.
//   4. Only gifts made before the grant are put in the connection's label: sequence is stated, never cause.
// A lead that fails a rule is reported with the reason and changes nothing.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { get, shown, fecJson, FEC_KEY, CLEMENCY_URL, parseClemency } = require('./common.js');
const declog = require('./log.js');
const ROOT = path.join(__dirname, '..');
process.chdir(ROOT);

const MIN_GIFT = 10000; // a gift under this is not listed unless the log line says `min:<amount>`
const FIRST_CYCLE = 2018;
const GENERIC = new Set('self employed unemployed retired none not null requested information info best efforts n/a na homemaker student entrepreneur investor owner president ceo founder chairman executive consultant business company corporation incorporated inc llc ltd group holdings the and of for'.split(' '));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monYear = d => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const usd = n => `$${Math.round(n).toLocaleString('en-US')}`;
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- names ----------
const SUFFIX = /^(jr|sr|ii|iii|iv|mr|mrs|ms|dr)$/i;
// "Trevor R. Milton, Jr." or the FEC's "MILTON, TREVOR R. MR." -> { first, mid, last }
function nameParts(name) {
  name = name.replace(/\s+/g, ' ').trim();
  const comma = name.indexOf(',');
  let words;
  if (comma > 0 && !/^[^,]*,\s*(jr|sr|ii|iii|iv)\b/i.test(name)) { const [last, rest] = [name.slice(0, comma), name.slice(comma + 1)]; words = [...rest.split(/\s+/), ...last.split(/\s+/)]; }
  else words = name.replace(/,/g, ' ').split(/\s+/);
  words = words.map(w => w.replace(/[.,]/g, '')).filter(w => w && !SUFFIX.test(w));
  if (words.length < 2) return null;
  return { first: words[0].toLowerCase(), mid: words.length > 2 ? words[1][0].toLowerCase() : '', last: words[words.length - 1].toLowerCase() };
}
const sameName = (a, b) => a && b && a.first === b.first && a.last === b.last && (!a.mid || !b.mid || a.mid === b.mid);

// ---------- one identity ----------
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
// gifts from the same person share a state and a similar city (the filings misspell: PHEONIX, PHOENIX) or a ZIP; anything else is another person with the same name
function identities(rows) {
  const groups = [];
  for (const r of rows) {
    const city = (r.contributor_city || '').toLowerCase().trim(), st = (r.contributor_state || '').toUpperCase(), zip = (r.contributor_zip || '').slice(0, 5);
    const g = groups.find(g => g.state === st && (g.zips.has(zip) && zip || lev(g.city, city) <= 2));
    if (g) { g.rows.push(r); if (zip) g.zips.add(zip); } else groups.push({ state: st, city, zips: new Set(zip ? [zip] : []), rows: [r] });
  }
  return groups;
}
// the distinctive words of the employers on a person's filings
function employerWords(rows) {
  const out = new Set();
  for (const r of rows) for (const field of [r.contributor_employer, r.contributor_occupation]) (String(field || '').toLowerCase().match(/[a-z0-9]{4,}/g) || []).forEach(w => { if (!GENERIC.has(w)) out.add(w); });
  return [...out];
}

// ---------- the decision on a lead ----------
// records: { grants: [{date, grant, name}], gifts: [FEC rows, non-memo, at or over the floor], card: node or null, confirmText: string or null }
function evaluate(person, records) {
  const grants = records.grants.filter(g => sameName(nameParts(g.name), person));
  if (!grants.length) return { status: 'no-pardon', why: 'The Justice Department list has no grant under this name.' };
  if (grants.length > 1) return { status: 'ambiguous', why: `${grants.length} grants on the list share this name (${grants.map(g => g.date).join(', ')}); a person decides which.` };
  const grant = grants[0];
  // Memo items (isMemo) are information, not money: they never count toward a gift or a figure. They are still the same person's filings, so they help say who the donor is and what the employer is.
  const all = records.gifts.filter(r => sameName(nameParts(r.contributor_name), person)), gifts = all.filter(r => !r.isMemo);
  if (!gifts.length) return { status: 'no-gifts', grant, why: 'No gift at or over the floor in the FEC records under this name.' };
  const ids = identities(all);
  if (ids.length > 1) {
    const sample = i => { const top = [...i.rows].sort((a, b) => b.contribution_receipt_amount - a.contribution_receipt_amount)[0]; return `${i.city || '?'}, ${i.state}: ${i.rows.length} gift${i.rows.length === 1 ? '' : 's'}, the largest ${usd(top.contribution_receipt_amount)} to ${committeeName(top)}, employer "${top.contributor_employer || 'none given'}"`; };
    return { status: 'ambiguous', grant, why: `The gifts come from ${ids.length} different people with this name:\n\n${ids.map(i => `- ${sample(i)}`).join('\n')}\n\nIt cannot be paired without more. If the owner knows which one it is, add \`state:XX\` (the two-letter state) to the reason on the log line and the job will use only that person's gifts.` };
  }
  const words = employerWords(all), haystack = (records.card ? [records.card.name, records.card.cos, records.card.role, ...(records.card.sub || []), records.card.hook, records.card.story, records.card.fund, records.card.pardon].filter(Boolean).join(' ') : records.confirmText || '').toLowerCase();
  const matched = words.filter(w => haystack.includes(w));
  if (!records.card) {
    const t = (records.confirmText || '').toLowerCase(), nm = `${person.first} ${person.last}`;
    if (!records.confirmText) return { status: 'unconfirmed', grant, gifts, words, why: 'A new card needs a confirming page: add `confirm:<url>` to the log line. The page must name the person, say pardon or commutation, and mention the employer on the filings.' };
    if (!(t.includes(nm) || (t.includes(person.first) && t.includes(person.last)))) return { status: 'unconfirmed', grant, gifts, words, why: 'The confirming page does not name the person.' };
    if (!/pardon|commut/.test(t)) return { status: 'unconfirmed', grant, gifts, words, why: 'The confirming page does not say pardon or commutation.' };
  }
  if (!matched.length) return { status: 'unconfirmed', grant, gifts, words, why: `None of the employer words on the filings (${words.join(', ') || 'none that are specific'}) appears in ${records.card ? "the card's text" : 'the confirming page'}, so nothing independent ties this FEC identity to the pardoned person.` };
  const before = gifts.filter(r => r.contribution_receipt_date < grant.date);
  return { status: 'ready', grant, gifts, before, after: gifts.filter(r => r.contribution_receipt_date >= grant.date), words, matched, identity: ids[0] };
}

// ---------- the words of the proposal ----------
const verb = g => /commut/i.test(g.grant) ? 'sentence commuted' : 'pardoned';
function committeeName(r) { return (r.committee && r.committee.name || r.committee_id || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/ (Of|The|For|And|To|In|On)\b/g, m => m.toLowerCase()).replace(/\b(Pac|Maga|Maha|Rnc|Dnc|Nrcc|Dccc|Nrsc|Dscc|Jfc|Usa|Llc|Ai)\b/g, m => m.toUpperCase()).replace(/\bInc\b\.?/g, 'Inc.'); }
function topGifts(res, n = 3) { return [...res.before].sort((a, b) => b.contribution_receipt_amount - a.contribution_receipt_amount).slice(0, n); }
// the connection's label: the gifts in the order of size, then the grant, from the two records and nothing else
function labelFor(res) {
  const list = topGifts(res).map(r => `${usd(r.contribution_receipt_amount)} to ${committeeName(r)} (${monYear(r.contribution_receipt_date)})`);
  const gifts = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
  return `FEC: gave ${gifts}. Justice Department: ${verb(res.grant)} ${monYear(res.grant.date)}.`;
}
// a new card needs one line that says why it is here (check.js): the biggest gift and the grant, from the records, as a draft for the owner to rewrite
function hookFor(res) {
  const g = topGifts(res, 1)[0];
  return `Gave ${usd(g.contribution_receipt_amount)} to ${committeeName(g)} in ${monYear(g.contribution_receipt_date)} and ${/commut/i.test(res.grant.grant) ? 'had a sentence commuted' : 'was pardoned'} in ${monYear(res.grant.date)}.`;
}
const fecPage = (name, cycle, min) => `https://www.fec.gov/data/receipts/individual-contributions/?contributor_name=${encodeURIComponent(name)}&two_year_transaction_period=${cycle}&min_amount=${min}`;
const cycleOf = d => { const y = +d.slice(0, 4); return y % 2 ? y + 1 : y; };
const figures = text => [...String(text || '').matchAll(/\$([\d,.]+)\s*(million|billion|M|B|k)?/gi)].map(m => { const n = parseFloat(m[1].replace(/,/g, '')); const u = (m[2] || '').toLowerCase(); return { text: m[0], value: n * (u === 'million' || u === 'm' ? 1e6 : u === 'billion' || u === 'b' ? 1e9 : u === 'k' ? 1e3 : 1) }; }).filter(f => f.value >= 1e5);

// ---------- looking up the records ----------
async function fecGifts(person, min) {
  const rows = new Map(), thisYear = new Date().getFullYear();
  for (let cy = cycleOf(`${FIRST_CYCLE}`); cy <= cycleOf(`${thisYear}`); cy += 2) {
    const name = `${person.last}, ${person.first}`.toUpperCase();
    const d = await fecJson(`https://api.open.fec.gov/v1/schedules/schedule_a/?api_key=${FEC_KEY}&contributor_name=${encodeURIComponent(name)}&two_year_transaction_period=${cy}&min_amount=${min}&sort=-contribution_receipt_amount&per_page=100`);
    for (const r of d.results || []) {
      if (!sameName(nameParts(r.contributor_name || ''), person)) continue;
      if (!(r.contribution_receipt_amount > 0)) continue; // a refund is not a gift
      rows.set(r.sub_id, { ...r, cycle: cy, isMemo: r.memo_code === 'X' || !!r.memoed_subtotal }); // a memo item is kept, marked, and never summed
    }
  }
  return [...rows.values()];
}
async function pageText(url) {
  try { const r = await get(url); if (!r.ok) return null; return (await r.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' '); } catch { return null; }
}

// ---------- the map's files ----------
const nodeLine = (src, id) => { const m = src.match(new RegExp(`^  "${id}":\\{.*$`, 'm')); return m && m[0]; };
const parseNode = line => JSON.parse(line.trim().replace(/,$/, '').replace(/^"[^"]+":/, ''));
const nodeText = (id, obj, last) => `  "${id}":${JSON.stringify(obj)}${last ? '' : ','}`;
function editFile(file, fn) { const raw = fs.readFileSync(file, 'utf8'), eol = raw.includes('\r\n') ? '\r\n' : '\n'; const out = fn(raw.replace(/\r\n/g, '\n')); fs.writeFileSync(file, eol === '\n' ? out : out.replace(/\n/g, eol)); }
function addSources(file, id, sources) {
  editFile(file, src => {
    const line = nodeLine(src, id), obj = parseNode(line); obj.sources ||= [];
    for (const s of sources) if (!obj.sources.some(x => x.u === s.u)) obj.sources.push(s);
    return src.replace(line, nodeText(id, obj, !line.trim().endsWith(',')));
  });
}
function addNode(file, id, obj) {
  editFile(file, src => {
    const edgesAt = src.indexOf('\n edges:[');
    const close = src.lastIndexOf('\n },', edgesAt);          // the line that closes the nodes block
    const prev = src.slice(0, close), lastLine = prev.slice(prev.lastIndexOf('\n') + 1);
    const withComma = lastLine.trim().endsWith(',') ? lastLine : lastLine + ',';
    return prev.slice(0, prev.lastIndexOf('\n') + 1) + withComma + '\n' + nodeText(id, obj, true) + src.slice(close);
  });
}
function addEdge(file, edge) {
  editFile(file, src => {
    const start = src.indexOf('\n edges:['), close = src.indexOf('\n ],', start);
    const prev = src.slice(0, close), lastLine = prev.slice(prev.lastIndexOf('\n') + 1);
    const withComma = lastLine.trim().endsWith(',') ? lastLine : lastLine + ',';
    return prev.slice(0, prev.lastIndexOf('\n') + 1) + withComma + '\n  ' + JSON.stringify(edge) + src.slice(close);
  });
}
function addUpdate(file, item) {
  const today = new Date().toISOString().slice(0, 10);
  editFile(file, src => {
    const at = src.indexOf(`{"date":"${today}","items":[`);
    if (at >= 0) { const end = src.indexOf(']}', at); return src.slice(0, end) + ',' + JSON.stringify(item) + src.slice(end); }
    return src.replace(' updates:[\n', ` updates:[\n {"date":"${today}","items":[${JSON.stringify(item)}]},\n`);
  });
}
function markLog(dataFile, key, decision, reason) {
  const f = declog.fileFor(dataFile);
  editFile(f, src => src.split('\n').map(l => { const c = l.split('|').map(x => x.trim()); return c[1] === key ? `${c[0]} | ${c[1]} | ${c[2]} | ${decision} | ${reason}` : l; }).join('\n'));
}

// ---------- one map ----------
async function proposeFor(page, { apply }) {
  const D = require('../tools/data-loader.js').loadData(page.data), hub = D.hub, src = fs.readFileSync(path.join(ROOT, page.data), 'utf8');
  const entries = declog.load(page.data).filter(e => e.decision === 'add');
  const results = [];
  if (!entries.length) return results;
  const grants = parseClemency(await (await get(CLEMENCY_URL)).text());
  for (const e of entries) {
    const r = { entry: e, map: page.data };
    const min = +((e.reason.match(/\bmin:(\d+)/) || [])[1]) || MIN_GIFT, confirm = (e.reason.match(/\bconfirm:(\S+)/) || [])[1];
    let who;
    if (e.key.startsWith('doj:')) who = grants.find(g => `doj:${g.date}:${slug(g.name)}` === e.key);
    else if (e.key.startsWith('fec:')) { const d = await fecJson(`https://api.open.fec.gov/v1/schedules/schedule_a/${e.key.slice(4)}/?api_key=${FEC_KEY}`); const row = (d.results || [])[0]; who = row && { name: row.contributor_name }; }
    const person = who && nameParts(who.name);
    if (!person) { results.push({ ...r, status: 'no-person', why: `The key ${e.key} names no one this job can look up (only doj: and fec: leads are paired).` }); continue; }
    r.person = person; r.displayName = who.name.includes(',') ? who.name.replace(/^([^,]+),\s*(.+)$/, '$2 $1').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()) : who.name;
    const cardId = Object.keys(D.nodes).find(id => id !== hub && sameName(nameParts(D.nodes[id].name), person));
    r.cardId = cardId || null; r.min = min;
    const only = (e.reason.match(/\bstate:([A-Za-z]{2})\b/) || [])[1];
    r.records = { grants, gifts: (await fecGifts(person, min)).filter(g => !only || (g.contributor_state || '').toUpperCase() === only.toUpperCase()), card: cardId ? D.nodes[cardId] : null, confirmText: confirm ? await pageText(confirm) : null };
    r.confirm = confirm;
    Object.assign(r, evaluate(person, r.records));
    r.edge = D.edges.find(x => (x.a === hub && x.b === cardId) || (x.b === hub && x.a === cardId));
    r.edgeType = (D.edgeTypes || []).map(t => t[0]).find(t => t === (/commut|pardon/i.test(r.grant ? r.grant.grant : '') ? 'pardon' : '')) || null;
    if (r.status === 'ready') r.listed = r.before.reduce((s, g) => s + g.contribution_receipt_amount, 0);
    if (r.status === 'ready' && cardId) { const card = D.nodes[cardId]; r.mismatch = [...new Map(figures([card.hook, card.story, card.fund].join(' ')).filter(n => n.value > r.listed * 1.001).map(n => [n.value, n.text])).values()]; }
    results.push(r);
  }
  if (apply) await applyResults(page, D, hub, results);
  return results;
}

function sourcesFor(r) {
  const cycles = [...new Set(r.before.map(g => g.cycle))].sort(), last = `${r.person.last}, ${r.person.first}`.toUpperCase();
  return [
    { l: 'Justice Department, Office of the Pardon Attorney: clemency grants by President Trump, 2025 to present', u: CLEMENCY_URL, s: 'ok' },
    ...cycles.map(cy => ({ l: `FEC: gifts of ${usd(r.min)} or more by ${last}, ${cy - 1} to ${cy} period (memo items left out)`, u: fecPage(last, cy, r.min), s: 'ok' })),
  ];
}
async function applyResults(page, D, hub, results) {
  const file = path.join(ROOT, page.data), notes = { added: {}, removed: {} };
  for (const r of results) {
    if (r.status !== 'ready') continue;
    const srcs = sourcesFor(r);
    for (const s of srcs) { const t = await pageText(s.u); s.s = t ? 'ok' : 'blocked'; notes.added[s.u] = { claim: /justice\.gov/.test(s.u) ? `${r.displayName} appears on the clemency list: ${r.grant.grant}, ${r.grant.date}` : `Gifts by ${r.displayName} to committees before the grant (non-memo): ${r.before.length} listed, ${usd(r.listed)} in all`, verified: 'Read by ingest/propose.js from the official record (' + (s.s === 'ok' ? 'opened with the project bot' : 'the page needs a browser; the figures were read from the FEC API') + ')' }; }
    if (r.cardId) {
      addSources(file, r.cardId, srcs);
      if (!r.edge && r.edgeType) addEdge(file, { a: hub, b: r.cardId, label: labelFor(r), kind: 'normal', type: r.edgeType });
    } else if (r.edgeType) {
      const id = r.person.last[0].toUpperCase() + r.person.last.slice(1);
      const final = D.nodes[id] ? id + r.person.first[0].toUpperCase() : id;
      addNode(file, final, { name: r.displayName, cat: 'legal', role: 'Pardon recipient', sub: ['Pardon recipient'], hook: hookFor(r), fund: `FEC: ${r.before.length} gift${r.before.length === 1 ? '' : 's'} of ${usd(r.min)} or more before the grant, ${usd(r.listed)} in all, listed in the sources.`, pardon: `Justice Department list: ${r.grant.grant}, ${r.grant.date}.`, sources: srcs });
      addEdge(file, { a: hub, b: final, label: labelFor(r), kind: 'normal', type: r.edgeType });
      r.cardId = final;
    } else { r.status = 'needs-type'; r.why = 'This map has no "pardon" connection type, so the connection cannot be classified; a person adds one.'; continue; }
    addUpdate(file, r.cardId && r.records.card ? `${r.displayName}: added the Justice Department and FEC records to the card${r.edge ? '' : ' and the connection to the hub'}.` : `Added ${r.displayName}: pardon on the Justice Department list and FEC gifts, from the official records.`);
    markLog(page.data, r.entry.key, 'added', `proposal PR ${new Date().toISOString().slice(0, 10)}`);
  }
  const f = path.join(ROOT, 'ingest', '.notes.json'); fs.writeFileSync(f, JSON.stringify(notes));
  try { execFileSync('node', ['tools/sources-log.js', 'sync', '--notes', f], { cwd: ROOT, stdio: 'pipe' }); } finally { fs.unlinkSync(f); }
}

// ---------- the markdown ----------
function describe(r) {
  const head = `### ${r.displayName || r.entry.key} (${r.map.replace('data/', '').replace('.js', '')} map)`;
  const lines = [head, '', `Lead: \`${r.entry.key}\`, ${r.entry.lead}`];
  if (r.status !== 'ready') return [...lines, '', `**Not proposed: ${r.status}.** ${r.why}`, ''].join('\n');
  const own = r.cardId && r.records.card;
  lines.push('', `**${own ? 'A patch to the card already on the map' : 'A new card'}.** Identity: one person (${r.identity.city.toUpperCase()}, ${r.identity.state}). Confirmed by the employer words ${r.matched.map(w => `"${w}"`).join(', ')} in ${own ? "the card's own text" : `the page ${r.confirm}`}.`, '');
  lines.push('| Record | What it says |', '|---|---|', `| Justice Department clemency list | ${r.grant.date}, ${r.grant.grant}, ${r.displayName} |`);
  for (const g of [...r.before].sort((a, b) => b.contribution_receipt_amount - a.contribution_receipt_amount).slice(0, 8)) lines.push(`| FEC (${g.cycle} period, id ${g.sub_id}) | ${usd(g.contribution_receipt_amount)} to ${committeeName(g)}, ${g.contribution_receipt_date} |`);
  if (r.before.length > 8) lines.push(`| FEC | ${r.before.length - 8} more gifts before the grant, ${usd(r.listed)} in all |`);
  if (r.after.length) lines.push(`| FEC, after the grant | ${r.after.length} gift${r.after.length === 1 ? '' : 's'} of ${usd(r.min)} or more, not in the label |`);
  lines.push('', `Memo items were read and left out of every figure. Label drafted from the two records: "${labelFor(r)}"`);
  if (own && !r.edge) lines.push('', r.edgeType ? 'The card had no connection to the hub; one is added.' : 'The card has no connection to the hub and this map has no pardon connection type, so none is added.');
  if (!own) lines.push('', `Draft hook, built from the same two records for the owner to rewrite: "${hookFor(r)}" After merging, run \`node tools/hooks-edit.js add\` locally so the hook file has the card.`);
  if (own && r.edge) lines.push('', `The existing connection reads: "${r.edge.label}" It is left as it is.`);
  if (r.mismatch && r.mismatch.length) lines.push('', `**Check this figure.** The card says ${r.mismatch.join(', ')}; the gifts before the grant total ${usd(r.listed)} in the records above. The card's figure may come from reporting that counts more, or may be rounded up.`);
  return [...lines, ''].join('\n');
}
function markdown(results) {
  const ready = results.filter(r => r.status === 'ready').length;
  const head = [`# Proposal: ${ready} pairing${ready === 1 ? '' : 's'} from the decision log (${results.length} lead${results.length === 1 ? '' : 's'} marked add)`, '',
    'Drafted by `ingest/propose.js` from two official records (the Justice Department clemency list and FEC gift records). It states the order and the dates and nothing about cause, writes no story (a new card gets one templated draft hook), and does not merge itself.', ''];
  return [...head, ...results.map(describe)].join('\n');
}

module.exports = { nameParts, sameName, identities, employerWords, evaluate, labelFor, hookFor, figures, markdown, fecGifts };

if (require.main === module) (async () => {
  const args = process.argv.slice(2), apply = args.includes('--apply'), only = args.includes('--map') ? args[args.indexOf('--map') + 1] : null;
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(__dirname, 'proposal.md');
  const { PAGES } = require('../tools/data-loader.js');
  const results = [];
  for (const page of PAGES) { if (only && path.basename(page.data, '.js') !== only) continue; results.push(...await proposeFor(page, { apply })); }
  const md = markdown(results);
  fs.writeFileSync(out, md);
  console.log(md.replace(new RegExp(FEC_KEY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), 'REDACTED'));
  const applied = results.filter(r => r.status === 'ready').length;
  if (apply && applied) { execFileSync('node', ['tools/bump-version.js', 'patch'], { cwd: ROOT, stdio: 'inherit' }); execFileSync('node', ['tools/build-static.js'], { cwd: ROOT, stdio: 'inherit' }); }
  console.log(`\n${results.length} lead${results.length === 1 ? '' : 's'} marked add; ${applied} ready${apply ? ' and applied' : ''}.`);
  if (!results.length) console.log('Nothing is marked add in ingest-log/.');
})().catch(e => { console.error(shown(String(e.message || e))); process.exit(1); });
