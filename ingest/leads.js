// Daily reading list. Usage: node ingest/leads.js   (writes ingest/leads.md, empty when there is nothing new; never touches a data file)
//
// Three sources are read each day: Heather Cox Richardson's Letters from an American, What the F*** Just Happened Today and Democracy Defenders Fund.
// The first two are aggregators (source-tiers.js), so they are never cited. They are read for their leads: each new post is listed with the links it cites,
// each marked by the tier of the outlet it points to (an official record or a news organisation can be cited; the rest need a look) and by whether a map
// already cites it. Democracy Defenders Fund is a litigant: its newsroom is read for its cases, reports and filings.
// A post is also matched against the names of everyone on a map (a hub's own name is skipped: it is in nearly every post), so the list says whom it touches.
// This is a list of things to read, not a statement of fact.
// New posts are those published in the last LOOKBACK_HOURS and not already in ingest/leads-seen.txt (the workflow writes the issue's earlier comments there).
const fs = require('fs');
const path = require('path');
const { loadData, PAGES } = require('../tools/data-loader.js');
const { tierOf, T, OK_TIERS } = require('../tools/source-tiers.js');
const { get } = require('./common.js');

process.chdir(path.resolve(__dirname, '..'));
const LOOKBACK_HOURS = +process.env.LOOKBACK_HOURS || 40; // a day plus slack for a late run; posts already listed are skipped
const MAX_CHARS = 60000; // a GitHub comment holds 65,536
const FEEDS = [
  { name: 'Heather Cox Richardson', url: 'https://heathercoxrichardson.substack.com/feed', own: 'heathercoxrichardson.substack.com' },
  { name: 'What the F*** Just Happened Today', url: 'https://whatthefuckjusthappenedtoday.com/rss.xml', own: 'whatthefuckjusthappenedtoday.com' },
  { name: 'Democracy Defenders Fund (newsroom)', url: 'https://www.democracydefendersfund.org/news/', own: 'democracydefendersfund.org', page: true }, // no feed of its releases: the newsroom page is read, then each new release
];
// links that are never a source: social media, podcast and video players, shops and the sites' own pages
const NOISE = /(^|\.)(substack\.com|threads\.com|youtube\.com|youtu\.be|spotify\.com|apple\.com|x\.com|twitter\.com|bsky\.app|facebook\.com|instagram\.com|threads\.net|tiktok\.com|amazon\.com|bookshop\.org|patreon\.com|paypal\.com|mailchi\.mp|bit\.ly|linkedin\.com|proofpoint\.com|democracydefendersaction\.org|indietechsolutions\.com)$/;
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';

const decode = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#8217;/g, "'").replace(/&amp;/g, '&');
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)); return m ? m[1] : ''; };
const clean = u => { try { const x = new URL(u); [...x.searchParams.keys()].forEach(k => { if (/^(utm_|link_source|taid|si$|fbclid|gclid|mc_|ref$|cmpid|smid|source$)/i.test(k)) x.searchParams.delete(k); }); x.hash = ''; return x.toString().replace(/\/$/, ''); } catch { return u; } };
const text = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }; // an address that does not parse has no host: it is dropped, and the feed's other links are kept
const linksIn = (feed, html) => [...new Set([...html.matchAll(/href=["']([^"']+)["']/g)].map(m => clean(decode(m[1]))))]
  .filter(u => /^https?:/.test(u) && hostOf(u) && !NOISE.test(hostOf(u)) && !u.includes(feed.own));

// every source URL a map already cites, and every card name with the maps it is on
const cited = new Set(), names = new Map(), hubs = new Set();
for (const page of PAGES) {
  const D = loadData(page.data), mapName = D.hubShort || D.nodes[D.hub].name;
  hubs.add(D.nodes[D.hub].name.toLowerCase());
  for (const n of Object.values(D.nodes)) {
    (n.sources || []).forEach(s => cited.add(clean(s.u)));
    if (n.name && /\s/.test(n.name.trim())) { const k = n.name.toLowerCase(); (names.get(k) || names.set(k, { name: n.name, maps: new Set() }).get(k)).maps.add(mapName); }
  }
}
const seen = fs.existsSync('ingest/leads-seen.txt') ? fs.readFileSync('ingest/leads-seen.txt', 'utf8') : '';
const fresh = p => p.link && !isNaN(p.when) && Date.now() - p.when < LOOKBACK_HOURS * 36e5 && !seen.includes(`](${p.link})`); // the exact link as an earlier comment wrote it, so a link that starts like another is not taken for it

const short = tier => tier === T.GOV ? 'official' : tier === T.NEWS ? 'news' : tier === T.INV ? 'investigative' : tier === T.AGG ? 'aggregator' : tier === T.REVIEW ? 'unclassified' : tier.replace(/^\d+ /, '').toLowerCase();
// a feed: each <item> with its link, date and full text (content:encoded, or the description)
const fromFeed = (feed, xml) => (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map(it => {
  const body = decode(tag(it, 'content:encoded') || tag(it, 'description'));
  return { title: decode(tag(it, 'title')).replace(/\s+/g, ' ').trim(), link: decode(tag(it, 'link')).trim(), when: new Date(tag(it, 'pubDate')), links: linksIn(feed, body), text: text(body) };
}).filter(fresh);
// a newsroom page: each release's link and its date; the release itself is then fetched for its title, text and links
const fromPage = async (feed, html) => {
  const found = new Map();
  for (const m of html.matchAll(/<a[^>]+href="(https:\/\/www\.democracydefendersfund\.org\/(?:news|resource)\/[^"#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const d = decode(text(m[2])).match(new RegExp(`^\\s*(${MONTH} \\d{1,2}, \\d{4})`));
    if (d && !found.has(m[1])) found.set(m[1], new Date(d[1] + ' 12:00 UTC'));
  }
  const posts = [];
  for (const [link, when] of found) {
    if (!fresh({ link, when })) continue;
    const r = await get(link); if (!r.ok) continue;
    const page = await r.text(), main = (page.match(/<article[\s\S]*?<\/article>/) || page.match(/<main[\s\S]*?<\/main>/) || [page])[0];
    posts.push({ title: decode((page.match(/<meta property="og:title" content="([^"]*)"/) || [, link])[1]).replace(/\s*[-|]\s*Democracy Defenders Fund\s*$/, ''), link, when, links: linksIn(feed, main), text: text(main).slice(0, 4000) }); // the release itself: the "related news" at the foot of the page would name people it is not about
  }
  return posts;
};

(async () => {
  const blocks = []; // a feed's heading, or one whole post: the comment is cut between blocks, never inside a table
  for (const feed of FEEDS) {
    let posts;
    try { const r = await get(feed.url); if (!r.ok) throw new Error(r.status); posts = feed.page ? await fromPage(feed, await r.text()) : fromFeed(feed, await r.text()); }
    catch (e) { blocks.push({ text: `### ${feed.name}\n\nCould not be read (${e.message}).\n` }); continue; }
    if (!posts.length) continue;
    blocks.push({ text: `### ${feed.name}\n` });
    for (const p of posts.sort((a, b) => b.when - a.when)) {
      const lines = [];
      lines.push(`**[${p.title}](${p.link})** (${p.when.toISOString().slice(0, 10)})`, '');
      const hay = (p.title + ' ' + p.text).toLowerCase();
      const on = [...names.entries()].filter(([k]) => !hubs.has(k) && hay.includes(k)).map(([, v]) => `${v.name} (${[...v.maps].join(', ')})`);
      if (on.length) lines.push(`On the maps: ${on.join('; ')}`, '');
      const rows = p.links.map(u => { const t = tierOf(u); return { u, t, ok: OK_TIERS.has(t.tier), new: !cited.has(u) }; }).sort((a, b) => b.ok - a.ok || b.new - a.new);
      if (rows.length) {
        lines.push('| Cites | Tier | Already on a map |', '|---|---|---|');
        rows.slice(0, 25).forEach(r => lines.push(`| [${r.t.outlet}](${r.u}) | ${short(r.t.tier)}${r.ok ? ' (citable)' : ''} | ${r.new ? 'no' : 'yes'} |`));
        if (rows.length > 25) lines.push(`| and ${rows.length - 25} more | | |`);
        lines.push('');
      }
      blocks.push({ text: lines.join('\n'), post: true });
    }
  }
  const head = 'Leads to read, not facts. Aggregators here are read for what they link and are never cited.\n\n';
  const kept = []; let used = head.length, dropped = 0;
  for (const b of blocks) { if (used + b.text.length + 1 > MAX_CHARS - 300) { if (b.post) dropped++; continue; } kept.push(b.text); used += b.text.length + 1; }
  if (dropped) kept.push(`_${dropped} more post${dropped === 1 ? '' : 's'} did not fit in this comment. Read the feeds for them._`);
  const report = blocks.length ? head + kept.join('\n').trim() + '\n' : '';
  fs.writeFileSync(path.join(__dirname, 'leads.md'), report);
  console.log(report ? `wrote ingest/leads.md (${report.length} characters)` : 'nothing new');
})();
