// Usage: node tools/check-links.js   (Node 18 or newer; needs internet)
// Checks that every Wikipedia address in every map's data file still resolves. Publisher addresses in `sources` are not checked
// because many block automated requests (that is what their ok/blocked flag records).
const { loadData, isWikipedia, PAGES } = require('./data-loader');

const urls = new Map(); // address -> who uses it
const add = (u, who) => { if (u) urls.set(u, [...(urls.get(u) || []), who]); };
for (const page of PAGES) {
  const { nodes: N, ent: ENT } = loadData(page.data);
  for (const [id, n] of Object.entries(N)) add(n.wiki, `${page.data} card ${id}`);
  for (const [name, u] of Object.entries(ENT || {})) if (isWikipedia(u)) add(u, `${page.data} text link "${name}"`); // cited publisher addresses are not checked, like the rest of the sources
}

async function check(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'corruptography-link-check (github.com/jayblah/corruptography)' } });
      if (res.ok) return null;
      if (res.status !== 429 && res.status < 500) return `HTTP ${res.status}`;
    } catch { /* a refusal or a stalled request (aborted after 15 seconds): try again */ }
    await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
  }
  return 'no response';
}

(async () => {
  const broken = [];
  for (const [url, who] of urls) {
    const problem = await check(url);
    if (problem) broken.push(`${url}  ${problem}  (${who.join(', ')})`);
  }
  if (broken.length) { console.error(`${broken.length} broken link${broken.length === 1 ? '' : 's'}:\n- ` + broken.join('\n- ')); process.exit(1); }
  console.log(`all ${urls.size} Wikipedia links resolve`);
})();
