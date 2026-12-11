// Tests for tools/verify-claims.js. Usage: node tests/verify-claims.js   (no real network: a fake fetch answers every address)
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' - ' + (detail || '')}`); if (!ok) failed++; };

const body = t => '<html><head><style>p{}</style><script>var hidden="the $99 million";</script></head><body>' + t + ' '.repeat(10) + 'x'.repeat(0) + '</body></html>';
const long = t => body(`<p>${t}</p><p>${'Filler sentence for length. '.repeat(12)}</p>`);
const PAGES = {
  'https://t.test/good': [200, long('Larry Ellison&#8217;s &quot;personal guarantee&quot; of $40.4&nbsp;billion &#8212; and three sovereign wealth funds, $24 billion in all.')],
  'https://t.test/partial': [200, long('The bid carried a $24 billion commitment from sovereign funds.')],
  'https://t.test/blocked': [403, 'Forbidden'],
  'https://t.test/ratelimited': [429, 'slow down'],
  'https://t.test/gone': [404, 'not found'],
  'https://t.test/broken': [503, 'down'],
  'https://t.test/script': [200, '<html><body><div id="app"></div><script>render()</script></body></html>'],
};
global.fetch = async url => {
  const hit = PAGES[String(url)];
  if (!hit) throw Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  return { ok: hit[0] >= 200 && hit[0] < 300, status: hit[0], text: async () => hit[1] };
};
const V = require('../tools/verify-claims.js');

// ---------- reading a page and a phrase ----------
const t = V.cleanText(PAGES['https://t.test/good'][1]);
check('markup, script text and entities are gone and quotes are plain', !/<|hidden|&#/.test(t) && t.includes('Ellison\'s "personal guarantee" of $40.4 billion - and'), t.slice(0, 120));
check('a plain phrase matches without regard to case, quotes, dashes or spacing', !!V.matcher('ELLISON’S “personal  guarantee” of $40.4 billion — and')(t));
check('a /regular expression/ is used as written', !!V.matcher('/three (sovereign|gulf) wealth/i')(t) && !V.matcher('/four sovereign/')(t));
check('a phrase with regular-expression characters is taken literally', !!V.matcher('$24 billion in all.')(t) && !V.matcher('$24 billion in all?')(t));

// ---------- the two file formats ----------
const lines = V.parseClaims('# a comment\n\nhttps://t.test/good | $40.4 billion | three sovereign\nhttps://t.test/gone | anything\n');
check('the line format: addresses, phrases, comments and blank lines', lines.length === 2 && lines[0].expect.join() === '$40.4 billion,three sovereign' && lines[1].url === 'https://t.test/gone', JSON.stringify(lines));
const js = V.parseClaims(JSON.stringify([{ url: 'https://t.test/good', expect: 'one phrase', note: 'n' }, { url: 'https://t.test/gone', expect: ['a', 'b'] }]), 'c.json');
check('the JSON format, with a single phrase or a list', js[0].expect.length === 1 && js[1].expect.length === 2 && js[0].note === 'n');

// ---------- running claims ----------
(async () => {
  const claims = [
    { url: 'https://t.test/good', expect: ['$40.4 billion', '/three (sovereign|gulf)/i'], note: '' },
    { url: 'https://t.test/partial', expect: ['$24 billion', 'Tencent'], note: '' },
    { url: 'https://t.test/blocked', expect: ['x'], note: '' },
    { url: 'https://t.test/ratelimited', expect: ['x'], note: '' },
    { url: 'https://t.test/gone', expect: ['x'], note: '' },
    { url: 'https://t.test/broken', expect: ['x'], note: '' },
    { url: 'https://t.test/script', expect: ['x'], note: '' },
    { url: 'https://t.test/nowhere', expect: ['x'], note: '' },
  ];
  const res = await V.run(claims, { show: true });
  const by = u => res.find(r => r.url === 'https://t.test/' + u);
  check('every phrase found is ok', by('good').status === 'ok');
  check('a missed phrase is a miss, and the nearest words are shown', by('partial').status === 'miss' && by('partial').results[1].found === false && /\$24 billion commitment/.test(by('partial').results[0].context), JSON.stringify(by('partial').results));
  check('a refusal (403, 429) is blocked, not a failure of the claim', by('blocked').status === 'blocked' && by('ratelimited').status === 'blocked');
  check('a missing page or a server error is an error', by('gone').status === 'error' && by('broken').status === 'error' && by('nowhere').status === 'error');
  check('a page with no text (drawn by script) is unreadable, not a miss', by('script').status === 'unreadable');
  const rep = V.report(res);
  check('the report names each case and fails on a miss or an error', /^ok /m.test(rep.text) && /MISS /.test(rep.text) && /BLOCKED /.test(rep.text) && /UNREADABLE /.test(rep.text) && /ERROR /.test(rep.text) && /not found: "Tencent"/.test(rep.text) && rep.ok === false);
  check('a report with only found phrases and blocked pages passes', V.report(res.filter(r => ['good', 'blocked', 'script'].some(u => r.url.endsWith(u)))).ok === true);
  check('no page text is printed unless --show is given', !/Filler sentence/.test(V.report(await V.run([claims[0]], { show: false })).text) && /Ellison's "personal/.test(V.report(await V.run([claims[0]], { show: true })).text));

  // ---------- the command line, with the same fake network ----------
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'));
  const stub = path.join(dir, 'stub.js');
  fs.writeFileSync(stub, `const PAGES = ${JSON.stringify(PAGES)}; global.fetch = async u => { const h = PAGES[String(u)]; if (!h) throw new Error('offline'); return { ok: h[0] < 300, status: h[0], text: async () => h[1] }; };`);
  const run = (name, content) => { const f = path.join(dir, name); fs.writeFileSync(f, content); const r = spawnSync('node', ['--require', stub, path.join(__dirname, '..', 'tools', 'verify-claims.js'), f], { encoding: 'utf8' }); return r; };
  let r = run('pass.txt', 'https://t.test/good | $40.4 billion | $24 billion\nhttps://t.test/blocked | x\n');
  check('the command exits 0 when every phrase is found (blocked pages do not fail it)', r.status === 0 && /BLOCKED/.test(r.stdout), r.stdout + r.stderr);
  r = run('miss.txt', 'https://t.test/good | $40.4 billion | Tencent\n');
  check('the command exits 1 on a missed phrase', r.status === 1 && /MISS/.test(r.stdout), r.stdout + r.stderr);
  r = run('bad.txt', 'not an address | x\nhttps://t.test/good\n');
  check('the command refuses a claim with no address or no phrase', r.status === 1 && /needs an address/.test(r.stderr), r.stderr);
  r = spawnSync('node', [path.join(__dirname, '..', 'tools', 'verify-claims.js')], { encoding: 'utf8' });
  check('the command says how to use it when given no file', r.status === 1 && /Usage/.test(r.stderr));

  console.log(failed ? `\n${failed} check${failed === 1 ? '' : 's'} failed` : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})();
