// Checks many claims against their sources in one run. Usage: node tools/verify-claims.js <claims file> [--show]
//
// A claims file lists, for each source address, the words the source must contain for the claim you are making. Two formats:
//   one claim a line:   https://example.com/story | the $24 billion | three sovereign wealth funds
//                       (a line starting with # is a comment; each phrase after the address must appear on the page)
//   or JSON:            [{ "url": "https://example.com/story", "expect": ["the $24 billion", "/three (sovereign|Gulf)/i"], "note": "Dec 2025 bid" }]
// A phrase is plain text, matched without regard to case, quotes, dashes or spacing, or a regular expression written /like this/i.
//
// For each address it prints one line: ok, MISS (with the words near the closest match, so you can see what the page says), BLOCKED (our bot is refused, 401, 403 or 429:
// read it through a search summary and log it that way, as CLAUDE.md section 3 allows for a top-tier outlet), UNREADABLE (the page is drawn by script and has no text
// to search) or ERROR (404, a server error, no connection). It never prints a page. --show also prints the sentence around each match.
// The exit code is 1 if any phrase is missed or any page errors, so it can run in a check. Blocked and unreadable pages do not fail it: they need a person.
const fs = require('fs');
const path = require('path');
const { get } = require('../ingest/common.js'); // the project's own bot identity and timeout

const NAMED = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: '-', mdash: '-', hellip: '...' };
// the text of a page as a person would read it: no markup, entities decoded, curly quotes and long dashes made plain, spaces collapsed
function cleanText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
const plain = s => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim();
// a phrase becomes a test: a /regular expression/ as written, anything else as plain text without regard to case
function matcher(phrase) {
  const re = /^\/(.+)\/([a-z]*)$/.exec(phrase);
  const rx = re ? new RegExp(re[1], re[2]) : new RegExp(plain(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return text => { const m = rx.exec(text); return m ? { at: m.index, length: m[0].length } : null; };
}
// the claims file, in either format
function parseClaims(text, file = '') {
  if (/\.json$/i.test(file) || /^\s*[\[{]/.test(text)) {
    const data = JSON.parse(text), list = Array.isArray(data) ? data : data.claims;
    return list.map(c => ({ url: c.url, expect: [].concat(c.expect || []), note: c.note || '' }));
  }
  return text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
    const [url, ...expect] = l.split('|').map(x => x.trim());
    return { url, expect: expect.filter(Boolean), note: '' };
  });
}
// when a phrase is missing: the words around the longest word of it, so the reader sees how the page puts it
function near(text, phrase) {
  const words = plain(phrase).replace(/^\/|\/[a-z]*$/g, '').split(/[^A-Za-z0-9$%.']+/).filter(w => w.length >= 4).sort((a, b) => b.length - a.length);
  for (const w of words) { const i = text.toLowerCase().indexOf(w.toLowerCase()); if (i >= 0) return '...' + text.slice(Math.max(0, i - 70), i + 90) + '...'; }
  return '';
}
const BLOCKED = new Set([401, 403, 429]);
// one claim: fetch it, read it, test each phrase. Returns { url, status, results: [{ phrase, found, context, near }], detail }
async function checkOne(claim, show) {
  let r;
  for (let attempt = 0; attempt < 2; attempt++) {
    try { r = await get(claim.url, { redirect: 'follow' }); break; } catch (e) { if (attempt) return { ...claim, status: 'error', detail: String(e.cause && e.cause.code || e.message || e) }; }
  }
  if (BLOCKED.has(r.status)) return { ...claim, status: 'blocked', detail: String(r.status) };
  if (!r.ok) return { ...claim, status: 'error', detail: String(r.status) };
  const text = cleanText(await r.text());
  if (text.length < 200) return { ...claim, status: 'unreadable', detail: `${text.length} characters of text` };
  const results = claim.expect.map(phrase => {
    const m = matcher(phrase)(text);
    return m ? { phrase, found: true, context: show ? '...' + text.slice(Math.max(0, m.at - 60), m.at + m.length + 80) + '...' : '' } : { phrase, found: false, near: near(text, phrase) };
  });
  return { ...claim, status: results.every(x => x.found) ? 'ok' : 'miss', results };
}
async function run(claims, { show = false, concurrency = 6 } = {}) {
  const out = new Array(claims.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, claims.length) }, async () => { while (next < claims.length) { const i = next++; out[i] = await checkOne(claims[i], show); } }));
  return out;
}
// the report, and whether it passes
function report(results) {
  const lines = []; let missed = 0, passed = 0, errors = 0, unread = 0;
  for (const c of results) {
    const tag = c.note ? ` (${c.note})` : '';
    if (c.status === 'ok') { passed += c.results.length; lines.push(`ok       ${c.url}${tag}  (${c.results.length}/${c.results.length})`); for (const x of c.results) if (x.context) lines.push(`           "${x.phrase}": ${x.context}`); }
    else if (c.status === 'miss') { lines.push(`MISS     ${c.url}${tag}  (${c.results.filter(x => x.found).length}/${c.results.length})`); for (const x of c.results) { if (x.found) passed++; else { missed++; lines.push(`           not found: "${x.phrase}"${x.near ? '\n           nearest:   ' + x.near : ''}`); } } }
    else if (c.status === 'blocked') { unread++; lines.push(`BLOCKED  ${c.url}${tag}  (HTTP ${c.detail}: read it through a search summary and say so in the log)`); }
    else if (c.status === 'unreadable') { unread++; lines.push(`UNREADABLE ${c.url}${tag}  (${c.detail}: the page is probably drawn by script; check it in a browser or through its own API)`); }
    else { errors++; lines.push(`ERROR    ${c.url}${tag}  (${c.detail})`); }
  }
  lines.push('', `${results.length} page${results.length === 1 ? '' : 's'}: ${passed} phrase${passed === 1 ? '' : 's'} found, ${missed} missed, ${unread} could not be read by our bot, ${errors} errored.`);
  return { text: lines.join('\n'), ok: !missed && !errors };
}

module.exports = { cleanText, matcher, parseClaims, near, checkOne, run, report };

if (require.main === module) (async () => {
  const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--'));
  if (!file) { console.error('Usage: node tools/verify-claims.js <claims file> [--show]'); process.exitCode = 1; return; }
  const claims = parseClaims(fs.readFileSync(path.resolve(file), 'utf8'), file);
  const bad = claims.filter(c => !/^https?:\/\//.test(c.url || '') || !c.expect.length);
  if (bad.length) { console.error('Each claim needs an address (http or https) and at least one phrase:\n' + bad.map(c => '  ' + JSON.stringify(c)).join('\n')); process.exitCode = 1; return; }
  const { text, ok } = report(await run(claims, { show: args.includes('--show') }));
  console.log(text);
  process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
