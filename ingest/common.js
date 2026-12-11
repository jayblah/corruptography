// What the weekly digest (ingest.js), the daily reading list (leads.js) and the proposal job (propose.js) share: the name the project gives itself on the web, a fetch that wears it,
// and the FEC address and key. The key is a secret: nothing printed may contain it (shown() redacts it).
const UA = 'corruptography-research/1.0 (+https://github.com/jayblah/corruptography)';
const get = async (url, opts = {}) => fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(25000) });
const fs = require('fs');
const path = require('path');

// an address as a report may show it: the FEC key sits in the query string, and a report is posted as a public issue or pull request
const shown = url => url.replace(/([?&]api_key=)[^&]*/gi, '$1REDACTED');
const json = async (url, opts) => { const r = await get(url, opts); if (!r.ok) throw new Error(`${r.status} ${shown(url)}`); return r.json(); };
// the key: the FEC_API_KEY variable (a workflow sets it from a repository secret), else FEC_API_KEY or FEC_KEY in .env.local (git-ignored) for a local run, else the shared DEMO_KEY
const localEnv = names => { try { const m = fs.readFileSync(path.join(__dirname, '..', '.env.local'), 'utf8').match(new RegExp(`^(?:${names})=(.+)$`, 'm')); return m && m[1].trim(); } catch { return ''; } };
const FEC_KEY = process.env.FEC_API_KEY || localEnv('FEC_API_KEY|FEC_KEY') || 'DEMO_KEY';
// The shared DEMO_KEY allows about 30 requests an hour, so wait and retry once when the FEC says 429.
const fecJson = async url => { try { return await json(url); } catch (e) { if (!/^429/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 40000)); return json(url); } };

// The Justice Department's list of clemency grants (one page): every grant as { date, grant, name }. The page's non-breaking spaces and "also known as" notes are not part of a name.
const CLEMENCY_URL = 'https://www.justice.gov/pardon/clemency-grants-president-donald-j-trump-2025-present';
function parseClemency(html) {
  const grants = [];
  for (const m of html.matchAll(/<h3>(?:<a[^>]*><\/a>)?([A-Z][a-z]+ \d{1,2}, \d{4})\s*-\s*([^<]*)<\/h3>([\s\S]*?)(?=<h3>|<\/main>|$)/g)) {
    const date = new Date(m[1] + ' 12:00:00 UTC').toISOString().slice(0, 10);
    for (const t of m[3].matchAll(/<tr><td[^>]*>(?:<a[^>]*>)?([^<]+)/g)) {
      const name = t[1].replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().replace(/,? (?:fka|aka|a\/k\/a|f\/k\/a) .*$/i, '');
      grants.push({ date, grant: m[2].replace(/&nbsp;/g, ' ').trim(), name });
    }
  }
  return grants;
}

module.exports = { UA, get, shown, json, localEnv, FEC_KEY, fecJson, CLEMENCY_URL, parseClemency };
