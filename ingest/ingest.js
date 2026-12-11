// Weekly research digest. Usage: node ingest/ingest.js   (writes ingest/report.md; never touches a data file)
//
// It gathers facts from public, official sources and lists what a person should look at. It proposes nothing on its own:
// every change to a map is still made by hand, with a source, in a pull request.
// It runs for every person's map (PAGES in data-loader.js). Each map's data file says whom to look up in its `ingest` block:
//   ingest.contracts   { search, parent, label }: federal contract totals from USAspending.gov, next to what the map says (optional)
//   ingest.donors      [{ name, match, employer, min }]: recent gifts by people on the map, from the FEC (employer: a pattern the filing must match; min: skip smaller gifts, for a name other people share)
//   ingest.committees  [{ id, name, min }]: recent large gifts to a committee, from the FEC
//   ingest.lobbying    [{ registrant | client }]: new lobbying filings (income, issues) from the Senate Lobbying Disclosure Act database
//   ingest.filings     [{ ticker }]: new insider (Forms 3, 4, 5, 144) and large-holder (Schedule 13D and 13G) filings for a listed company, from SEC EDGAR
//   ingest.clemency    true: pardons and commutations the Justice Department has listed lately, and whether each person is on the map
// Every fact comes from an official record (FEC, USAspending, Senate LDA, Justice Department). Wikipedia only says which pages changed.
// Then, for every map:
//   Wikipedia pages on the map that changed since the last run, source links that no longer resolve, and cards with no cited source.
// Optional environment: FEC_API_KEY or FEC_KEY in .env.local (the shared DEMO_KEY works but is rate limited), SEC_CONTACT (an email address; the SEC requires one in the User-Agent, and the filings step is skipped without it), SNAPSHOT (path of the Wikipedia snapshot).
const fs = require('fs');
const path = require('path');
const { loadData, PAGES } = require('../tools/data-loader.js');

process.chdir(path.resolve(__dirname, '..'));
const { get } = require('./common.js');
const declog = require('./log.js');
const SNAPSHOT = process.env.SNAPSHOT || path.join(__dirname, 'snapshot.json');
const out = [];
const say = (...lines) => out.push(...lines);
const usd = n => n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString('en-US')}`;
// an address as the report may show it: the FEC key sits in the query string, and the report is posted as a public issue
const shown = url => url.replace(/([?&]api_key=)[^&]*/gi, '$1REDACTED');
const json = async (url, opts) => { const r = await get(url, opts); if (!r.ok) throw new Error(`${r.status} ${shown(url)}`); return r.json(); };
// a gift the FEC marks as a memo item is reported for information and already counted on another line (an earmark through a conduit, say): the table says so, so it is not read twice
const memoNote = r => r.memo_code === 'X' || r.memoed_subtotal ? ' (memo item, counted elsewhere)' : '';
// the key: the FEC_API_KEY variable (the workflow sets it from a repository secret), else FEC_API_KEY or FEC_KEY in .env.local (git-ignored) for a local run, else the shared DEMO_KEY
const localEnv = names => { try { const m = fs.readFileSync(path.join(__dirname, '..', '.env.local'), 'utf8').match(new RegExp(`^(?:${names})=(.+)$`, 'm')); return m && m[1].trim(); } catch { return ''; } };
const FEC_KEY = process.env.FEC_API_KEY || localEnv('FEC_API_KEY|FEC_KEY') || 'DEMO_KEY';
// the SEC asks automated visitors to name themselves with a contact address (the SEC_CONTACT repository secret, or SEC_CONTACT in .env.local); it is never written to the report
const SEC_CONTACT = process.env.SEC_CONTACT || localEnv('SEC_CONTACT') || '';
const cutoff = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
const cycleOf = d => d.getFullYear() % 2 ? d.getFullYear() + 1 : d.getFullYear(); // FEC two-year periods end in even years
const cycles = [...new Set([cycleOf(new Date(cutoff)), cycleOf(new Date())])];
// The shared DEMO_KEY allows about 30 requests an hour, so wait and retry once when the FEC says 429.
const fecJson = async url => { try { return await json(url); } catch (e) { if (!/^429/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 40000)); return json(url); } };
const row = cells => `| ${cells.join(' | ')} |`;
// The decision log (ingest-log/<map>.txt, see log.js): a lead with a decision is not listed again, and every lead listed is printed at the end as a line to paste into the log.
const TODAY = new Date().toISOString().slice(0, 10);
const LOG = { decided: new Set(), leads: new Map() };
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lead = (key, date, summary) => { // false when the owner has already decided it; a record with no id of its own cannot be logged and is always listed
  if (/undefined|null/.test(key)) return true;
  if (LOG.decided.has(key)) return false;
  if (!LOG.leads.has(key)) LOG.leads.set(key, { date: TODAY, key, summary: `${summary} (${date})` });
  return true;
};

// ---------- USAspending: contracts ----------
async function contracts(DATA, cfg) {
  say(`### Federal contracts to ${cfg.label} (USAspending.gov)`, '');
  const fy = y => ({ start_date: `${y - 1}-10-01`, end_date: `${y}-09-30` });
  const now = new Date(), thisFy = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  const rows = [];
  for (let y = thisFy - 4; y <= thisFy; y++) {
    const d = await json('https://api.usaspending.gov/api/v2/search/spending_by_category/recipient/', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ filters: { recipient_search_text: [cfg.search], time_period: [fy(y)] }, category: 'recipient', limit: 10, page: 1 }),
    });
    const total = d.results.reduce((a, r) => a + r.amount, 0);
    rows.push(row([`FY${y}`, usd(total), d.results.map(r => `${r.name} ${usd(r.amount)}`).join('; ')]));
  }
  const parent = await json(`https://api.usaspending.gov/api/v2/recipient/${cfg.parent}/?year=all`);
  say('| Fiscal year | Total | By recipient |', '|---|---|---|', ...rows, '',
    `All years on record for the parent company (${parent.name}): **${usd(parent.total_transaction_amount)}** in ${parent.total_transactions} transactions.`, '');
  const mapSays = [(DATA.nodes[DATA.hub].gov || {}).text].filter(Boolean).map(t => `- ${t}`);
  say('What the map says:', ...mapSays, '', 'If these disagree, decide whether the map should cite USAspending for the figure, and say which time period it covers.', '');
}

// ---------- FEC: gifts by people on the map ----------
async function donors(DATA, list) {
  say('### Political contributions by people on the map (FEC)', '');
  const rows = [], failed = [], truncated = [];
  for (const who of list) {
    try {
      const re = new RegExp(who.match || `^${who.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`, 'i');
      for (const c of cycles) {
        const d = await fecJson(`https://api.open.fec.gov/v1/schedules/schedule_a/?api_key=${FEC_KEY}&contributor_name=${encodeURIComponent(who.name)}&two_year_transaction_period=${c}&min_date=${cutoff}${who.min ? `&min_amount=${who.min}` : ''}&sort=-contribution_receipt_date&per_page=100`); // the window and the floor are asked of the FEC, so a common name's older and smaller gifts do not fill the one page
        if (d.pagination && d.pagination.count > d.results.length) truncated.push(who.name);
        for (const r of d.results) {
          if (!re.test(r.contributor_name || '')) continue; // the name search also returns similar names
          if (who.employer && !new RegExp(who.employer, 'i').test(r.contributor_employer || '')) continue;
          if (who.min && r.contribution_receipt_amount < who.min) continue; // a common name draws many small gifts from other people
          if (r.contribution_receipt_date >= cutoff && lead(`fec:${r.sub_id}`, r.contribution_receipt_date, `${who.name} gave ${usd(Math.abs(r.contribution_receipt_amount))} to ${r.committee.name}`)) rows.push(row([r.contribution_receipt_date, who.name, `${r.contribution_receipt_amount < 0 ? '-' : ''}${usd(Math.abs(r.contribution_receipt_amount))}${memoNote(r)}`, r.committee.name, r.contributor_employer || '']));
        }
      }
    } catch (e) { failed.push(`${who.name}: ${e.message}`); } // one failed lookup does not drop the others
  }
  rows.sort().reverse();
  if (failed.length) say(`Could not look up: ${failed.join('; ')}`, '');
  if (truncated.length) say(`More gifts than one page holds for ${[...new Set(truncated)].join(', ')}: look them up on the FEC site.`, '');
  say(rows.length ? ['Last 90 days:', '', '| Date | Donor | Amount | Recipient | Employer on filing |', '|---|---|---|---|---|', ...rows].join('\n') : `No contributions by ${list.map(w => w.name).join(', ')} in the last 90 days.`, '',
    'Large gifts to super PACs usually appear in the filings of the receiving committee as well, so check those by hand.', '');
}

// "Last, First" (FEC) or "First Last" (a card): compare first and last names only
const nameWords = t => t.toLowerCase().replace(/[.,]/g, ' ').split(/\s+/).filter(w => w && !['jr', 'sr', 'dr', 'mr', 'mrs', 'ms', 'iii', 'ii'].includes(w));
const nameKey = ws => ws.length ? `${ws[0]} ${ws[ws.length - 1]}` : '';
const onMapFinder = DATA => { const known = new Set(Object.values(DATA.nodes).map(n => nameKey(nameWords(n.name)))); return known; };

// ---------- Senate lobbying disclosures ----------
async function lobbying(DATA, list) {
  say('### New lobbying filings (Senate Lobbying Disclosure Act database)', '');
  const years = [...new Set([new Date(cutoff).getFullYear(), new Date().getFullYear()])];
  const rows = [], seen = new Set(), failed = [];
  for (const who of list) {
    try {
    for (const y of years) {
      const param = who.registrant ? `registrant_name=${encodeURIComponent(who.registrant)}` : `client_name=${encodeURIComponent(who.client)}`;
      const d = await json(`https://lda.gov/api/v1/filings/?${param}&filing_year=${y}&ordering=-dt_posted&page_size=25`);
      for (const f of d.results) {
        if (f.dt_posted.slice(0, 10) < cutoff || seen.has(f.filing_uuid)) continue;
        seen.add(f.filing_uuid);
        if (!lead(`lda:${f.filing_uuid}`, f.dt_posted.slice(0, 10), `${f.registrant.name} filed for ${f.client.name}, ${f.filing_type_display}`)) continue;
        const money = f.income ? `income ${usd(+f.income)}` : f.expenses ? `expenses ${usd(+f.expenses)}` : '';
        const issues = [...new Set((f.lobbying_activities || []).map(a => a.general_issue_code_display))].join('; ');
        rows.push(row([f.dt_posted.slice(0, 10), f.registrant.name, f.client.name, `${f.filing_type_display}, ${f.filing_period_display}`, money, issues, `[filing](${f.filing_document_url})`]));
      }
    }
    } catch (e) { failed.push(`${who.registrant || who.client}: ${e.message}`); } // one failed lookup does not drop the others
  }
  rows.sort().reverse();
  if (failed.length) say(`Could not look up: ${failed.join('; ')}`, '');
  // a big lobbying firm files dozens a quarter: show the newest 30
  say(rows.length ? ['Last 90 days:', '', '| Posted | Lobbyist | Client | Filing | Money | Issues | |', '|---|---|---|---|---|---|---|', ...rows.slice(0, 30), ...(rows.length > 30 ? [`| ${rows.length - 30} more filings not shown | | | | | | |`] : [])].join('\n') : 'No new filings in the last 90 days.', '',
    'A new client or issue is a lead. Read the filing before adding anything to a card.', '');
}

// ---------- SEC EDGAR: insider and large-holder filings ----------
const SEC_FORMS = /^(3|4|5|144|SC 13[DG]|SCHEDULE 13[DG])(\/A)?$/;
async function filings(DATA, list) {
  say('### Insider and large-holder filings (SEC EDGAR)', '');
  if (!SEC_CONTACT) { say('Skipped: no SEC_CONTACT set. The SEC requires a contact address in the User-Agent of automated requests.', ''); return; }
  const sec = async url => { const r = await get(url, { headers: { 'User-Agent': `corruptography-research ${SEC_CONTACT}` } }); if (!r.ok) throw new Error(`${r.status} ${url.replace(/\?.*/, '')}`); return r.json(); };
  const pause = () => new Promise(r => setTimeout(r, 200)); // the SEC allows 10 requests a second
  const tickers = Object.values(await sec('https://www.sec.gov/files/company_tickers.json'));
  const rows = [], extra = [], missing = [];
  for (const co of list) {
    const t = tickers.find(x => x.ticker === co.ticker.toUpperCase());
    if (!t) { missing.push(co.ticker); continue; }
    await pause();
    const r = (await sec(`https://data.sec.gov/submissions/CIK${String(t.cik_str).padStart(10, '0')}.json`)).filings.recent;
    const mine = [];
    r.form.forEach((form, i) => {
      if (r.filingDate[i] >= cutoff && SEC_FORMS.test(form) && lead(`sec:${r.accessionNumber[i]}`, r.filingDate[i], `${t.title} (${t.ticker}) filing, Form ${form}`)) mine.push(row([r.filingDate[i], `${t.title} (${t.ticker})`, form, `[filing](https://www.sec.gov/Archives/edgar/data/${t.cik_str}/${r.accessionNumber[i].replace(/-/g, '')}/${r.primaryDocument[i]})`]));
    });
    rows.push(...mine.slice(0, 25));
    if (mine.length > 25) extra.push(row([`${mine.length - 25} more for ${t.ticker} not shown`, '', '', ''])); // after the dated rows, not sorted in among them
  }
  rows.sort().reverse();
  say(rows.length ? ['Last 90 days:', '', '| Filed | Company | Form | |', '|---|---|---|---|', ...rows, ...extra].join('\n') : 'No insider or large-holder filings in the last 90 days.', '',
    ...(missing.length ? [`No EDGAR record found for: ${missing.join(', ')}.`, ''] : []),
    'Forms 3, 4 and 5 show what an officer, director or 10% owner holds, buys or sells. Schedules 13D and 13G show who holds more than 5%. Read the filing before adding anything to a card.', '');
}

// ---------- Justice Department: pardons and commutations ----------
async function clemency(DATA) {
  say('### Pardons and commutations listed by the Justice Department', '');
  const r = await get('https://www.justice.gov/pardon/clemency-grants-president-donald-j-trump-2025-present');
  if (!r.ok) throw new Error(`${r.status} on the clemency page`);
  const html = await r.text(), known = onMapFinder(DATA), rows = [];
  for (const m of html.matchAll(/<h3>(?:<a[^>]*><\/a>)?([A-Z][a-z]+ \d{1,2}, \d{4})\s*-\s*([^<]*)<\/h3>([\s\S]*?)(?=<h3>|<\/main>|$)/g)) {
    const date = new Date(m[1] + ' 12:00:00 UTC').toISOString().slice(0, 10);
    if (date < cutoff) continue;
    for (const t of m[3].matchAll(/<tr><td[^>]*>(?:<a[^>]*>)?([^<]+)/g)) {
      const name = t[1].replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().replace(/,? (?:fka|aka|a\/k\/a|f\/k\/a) .*$/i, ''); // the page's own spacing and "also known as" notes are not part of the name
      if (!lead(`doj:${date}:${slug(name)}`, date, `${name}, ${m[2].trim()}`)) continue;
      rows.push(row([date, m[2].trim(), name, known.has(nameKey(nameWords(name))) ? 'on the map' : 'not on the map']));
    }
  }
  rows.sort().reverse();
  say(rows.length ? ['Last 90 days:', '', '| Date | Grant | Name | |', '|---|---|---|---|', ...rows].join('\n') : 'No grants listed in the last 90 days.', '',
    'Look at the names that are not on the map for a donor, a lobbyist or an official. The people on the map stay current through their own cards.', '');
}

// ---------- FEC: large gifts to a committee ----------
async function committees(DATA, list) {
  const known = onMapFinder(DATA);
  // FEC names read "LAST, FIRST MIDDLE"; a card reads "First Last". Compare first and last names only.
  const onMap = name => { const [last, rest = ''] = name.split(','); return known.has(nameKey([...nameWords(rest).slice(0, 1), ...nameWords(last).slice(-1)])); };
  for (const c of list) {
    say(`### Gifts of ${usd(c.min)} or more to ${c.name} (FEC)`, '');
    try {
      const got = new Map(); // by the FEC's own transaction number: the 90 days can reach back into the last two-year period
      for (const cy of cycles) {
        const d = await fecJson(`https://api.open.fec.gov/v1/schedules/schedule_a/?api_key=${FEC_KEY}&committee_id=${c.id}&two_year_transaction_period=${cy}&min_amount=${c.min}&min_date=${cutoff}&sort=-contribution_receipt_date&per_page=50`);
        d.results.forEach(r => got.set(r.sub_id || `${cy}:${r.contribution_receipt_date}:${r.contributor_name}:${r.contribution_receipt_amount}`, r));
      }
      const rows = [...got.values()].sort((x, y) => y.contribution_receipt_date.localeCompare(x.contribution_receipt_date))
        .filter(r => lead(`fec:${r.sub_id}`, r.contribution_receipt_date, `${r.contributor_name} gave ${usd(r.contribution_receipt_amount)} to ${c.name}`))
        .map(r => row([r.contribution_receipt_date, r.contributor_name, usd(r.contribution_receipt_amount) + memoNote(r), r.contributor_employer || '', onMap(r.contributor_name || '') ? 'on the map' : 'not on the map']));
      say(rows.length ? ['Last 90 days:', '', '| Date | Donor | Amount | Employer on filing | |', '|---|---|---|---|---|', ...rows].join('\n') : 'No gifts that size in the last 90 days.', '',
        'Look at the names that are not on the map: a donor with a pending government decision may belong on it.', '');
    } catch (e) { say(`_Could not look up ${c.name}: ${e.message}_`, ''); } // one committee failing does not drop the rest
  }
}

// ---------- Wikipedia: pages that changed ----------
async function wikipedia(DATA, before, after) {
  say('### Wikipedia pages on the map that changed', '', 'A pointer only. A change here is a prompt to look for the official record, not a fact to add.', '');
  const pages = Object.values(DATA.nodes).filter(n => n.wiki).map(n => ({ id: n.id, name: n.name, title: decodeURIComponent(n.wiki.split('/wiki/')[1]) }));
  const now = {};
  for (let i = 0; i < pages.length; i += 40) {
    const chunk = pages.slice(i, i + 40);
    const d = await json(`https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=ids|timestamp&redirects=1&format=json&titles=${encodeURIComponent(chunk.map(p => p.title.replace(/_/g, ' ')).join('|'))}`);
    const byTitle = {};
    (d.query.redirects || []).forEach(r => { byTitle[r.from] = r.to; });
    for (const p of chunk) {
      const t = p.title.replace(/_/g, ' '), pg = Object.values(d.query.pages).find(x => x.title === (byTitle[t] || t));
      const rev = pg && pg.revisions && pg.revisions[0];
      if (rev) now[p.id] = { revid: rev.revid, ts: rev.timestamp, title: pg.title };
    }
  }
  if (!before) say(`First run: recorded ${Object.keys(now).length} pages as the baseline. Changes will be listed from the next run.`, '');
  else {
    const changed = Object.entries(now).filter(([id, r]) => before[id] && before[id].revid !== r.revid);
    say(changed.length ? ['| Page | Last edited | Changes |', '|---|---|---|', ...changed.map(([id, r]) => `| ${DATA.nodes[id].name} | ${r.ts.slice(0, 10)} | [diff](https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(r.title.replace(/ /g, '_'))}&diff=${r.revid}&oldid=${before[id].revid}) |`)].join('\n') : 'No page changed.', '',
      'Most edits are minor. Scan each diff for a changed job title, a new company or a new government role.', '');
  }
  after.snapshot = now;
}

// ---------- Source links ----------
async function sourceLinks(DATA) {
  say('### Source links that no longer resolve', '');
  const urls = []; let skipped = 0;
  for (const n of Object.values(DATA.nodes)) {
    for (const s of n.sources || []) { if (s.s === 'blocked') { skipped++; continue; } urls.push({ who: n.name, label: s.l, url: s.u }); } // a publisher that turns automated visitors away is not worth asking
    if (n.link) urls.push({ who: n.name, label: n.link.l, url: n.link.u });
  }
  const bad = [];
  let next = 0, unreachable = 0;
  const worker = async () => {
    while (next < urls.length) {
      const item = urls[next++];
      try {
        let r = await get(item.url, { method: 'HEAD', redirect: 'follow' });
        if ([400, 404, 405, 501].includes(r.status)) r = await get(item.url, { redirect: 'follow' }); // some servers refuse or mishandle HEAD: ask again with GET before calling a link dead
        if (r.body) r.body.cancel().catch(() => {}); // the page itself is not needed: do not hold the connection open
        // 401, 403 and 429 mean a publisher blocks automated visitors; they are not counted as dead
        if (r.status === 404 || r.status === 410) bad.push({ ...item, why: String(r.status) });
      } catch (e) {
        const code = e.cause && e.cause.code || e.name;
        if (code === 'ENOTFOUND') bad.push({ ...item, why: 'address does not exist' });
        else unreachable++; // resets and timeouts are usually a publisher turning automated visitors away
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  say(bad.length ? ['| Card | Source | Problem |', '|---|---|---|', ...bad.map(b => `| ${b.who} | [${b.label.slice(0, 70)}](${b.url}) | ${b.why} |`)].join('\n') : `None of the ${urls.length} source links is dead.`, '');
  if (skipped) say(`${skipped} link(s) were not checked because they are marked as blocking automated visitors.`, '');
  if (unreachable) say(`${unreachable} link(s) did not answer an automated visitor (usually a publisher blocking bots); not counted as dead.`, '');
}

// ---------- Coverage ----------
function coverage(DATA) {
  say('### Cards with no cited source', '');
  const none = Object.values(DATA.nodes).filter(n => !(n.sources && n.sources.length)).map(n => n.name);
  say(none.length ? `${none.length} of ${Object.keys(DATA.nodes).length}: ${none.join(', ')}` : 'Every card has at least one source.', '');
}

(async () => {
  say(`# Weekly research digest, ${new Date().toISOString().slice(0, 10)}`, '',
    'Facts gathered from official records: the Federal Election Commission, USAspending.gov, the Senate lobbying disclosure database, SEC EDGAR and the Justice Department. Wikipedia is used only to point at pages that changed; it is not a source for anything on a map. Nothing here has been added to a map. Check each item, then make any change by hand with a source.', '');
  // the snapshot holds the Wikipedia revisions seen last week, one entry per data file (an older flat file belonged to the first map)
  let saved = fs.existsSync(SNAPSHOT) ? JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')) : {};
  if (saved && !PAGES.some(p => saved[p.data])) saved = Object.keys(saved).length ? { [PAGES[0].data]: saved } : {};
  const next = {};
  for (const page of PAGES) {
    const DATA = loadData(page.data), cfg = DATA.ingest || {}, after = {};
    LOG.decided = declog.decidedKeys(declog.load(page.data)); LOG.leads = new Map();
    say(`## ${DATA.nodes[DATA.hub].name}`, '');
    const steps = [];
    if (cfg.contracts) steps.push(['contracts', () => contracts(DATA, cfg.contracts)]);
    if (cfg.donors) steps.push(['donors', () => donors(DATA, cfg.donors)]);
    if (cfg.committees) steps.push(['committees', () => committees(DATA, cfg.committees)]);
    if (cfg.lobbying) steps.push(['lobbying', () => lobbying(DATA, cfg.lobbying)]);
    if (cfg.filings) steps.push(['filings', () => filings(DATA, cfg.filings)]);
    if (cfg.clemency) steps.push(['clemency', () => clemency(DATA)]);
    steps.push(['wikipedia', () => wikipedia(DATA, saved[page.data], after)], ['sourceLinks', () => sourceLinks(DATA)], ['coverage', () => coverage(DATA)]);
    for (const [name, run] of steps) {
      try { await run(); } catch (e) { say(`_${name} could not run: ${e.message}_`, ''); }
    }
    if (LOG.leads.size) {
      const lines = [...LOG.leads.values()].map(declog.newLine), shown = lines.slice(0, 60);
      say('### New leads to decide', '', `Paste the lines you decide on into ingest-log/${path.basename(page.data, '.js')}.txt, with a decision (add, fold, skip or later) and a few words of reason. A lead with no line there is listed again next week.`, '', '```', ...shown, '```', ...(lines.length > 60 ? [`${lines.length - 60} more leads are in the tables above.`] : []), '');
    }
    next[page.data] = after.snapshot || saved[page.data] || {};
  }
  fs.writeFileSync(SNAPSHOT, JSON.stringify(next));
  fs.writeFileSync(path.join(__dirname, 'report.md'), out.join('\n'));
  console.log(out.join('\n'));
})();
