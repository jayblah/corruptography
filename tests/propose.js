// Tests for the proposal job (ingest/propose.js). Usage: node tests/propose.js
// Part 1 checks the rules as functions. Part 2 runs the job against a scratch copy of the repository with a fake network (propose-stub.js), then runs check.js on the result.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' - ' + (detail || '')}`); if (!ok) failed++; };

// ---------- part 1: the rules ----------
global.fetch = async () => { throw new Error('no network in part 1'); };
const P = require('../ingest/propose.js');
const n = P.nameParts;
check('a name reads the same in every form', JSON.stringify(n('Trevor R. Milton')) === JSON.stringify(n('MILTON, TREVOR R. MR.')) && n('Bruce William Huckfeldt, Jr.').last === 'huckfeldt' && n('SMITH, DR. JOHN').first === 'john');
check('a middle initial must agree when both names have one', P.sameName(n('Ann B Cole'), n('COLE, ANN B')) && !P.sameName(n('Ann B Cole'), n('COLE, ANN C')) && P.sameName(n('Ann Cole'), n('COLE, ANN C')));
const row = (city, st, zip, employer, extra = {}) => ({ contributor_name: 'MILTON, TREVOR R', contributor_city: city, contributor_state: st, contributor_zip: zip, contributor_employer: employer, ...extra });
check('a misspelt city is still one person', P.identities([row('PHOENIX', 'AZ', '85001'), row('PHEONIX', 'AZ', '85001'), row('PHEONIX', 'AZ', '')]).length === 1);
check('two states are two people', P.identities([row('PHOENIX', 'AZ', '85001'), row('TULSA', 'OK', '74101')]).length === 2);
check('generic employers give no words to confirm with', P.employerWords([row('A', 'AZ', '', 'SELF EMPLOYED'), row('A', 'AZ', '', 'RETIRED'), row('A', 'AZ', '', 'NONE')]).length === 0 && P.employerWords([row('A', 'AZ', '', 'NIKOLA CORPORATION')]).includes('nikola'));
const grants = [{ date: '2025-03-27', grant: '6 Pardons', name: 'Trevor Milton' }];
const gift = (extra = {}) => ({ sub_id: 'x', contributor_name: 'MILTON, TREVOR R', contributor_city: 'PHOENIX', contributor_state: 'AZ', contributor_employer: 'NIKOLA CORPORATION', contribution_receipt_date: '2024-10-10', contribution_receipt_amount: 920000, committee: { name: 'TRUMP 47 COMMITTEE, INC.' }, cycle: 2024, ...extra });
const card = { name: 'Trevor Milton', cos: 'Nikola', hook: 'Pardoned.' };
const person = n('Trevor Milton');
let r = P.evaluate(person, { grants, gifts: [gift()], card });
check('one identity and an employer word in the card is ready', r.status === 'ready' && r.matched.includes('nikola'), r.status + ' ' + r.why);
r = P.evaluate(person, { grants, gifts: [gift(), gift({ contributor_city: 'TULSA', contributor_state: 'OK' })], card });
check('two identities is ambiguous', r.status === 'ambiguous', r.status);
r = P.evaluate(person, { grants, gifts: [gift({ contributor_employer: 'SELF EMPLOYED' })], card });
check('no independent word to tie them is unconfirmed', r.status === 'unconfirmed', r.status);
r = P.evaluate(person, { grants, gifts: [gift()], card: null, confirmText: null });
check('a new card with no confirming page is unconfirmed', r.status === 'unconfirmed' && /confirm:/.test(r.why), r.status);
r = P.evaluate(person, { grants, gifts: [gift()], card: null, confirmText: 'Trevor Milton opened a diner and was pardoned.' });
check('a confirming page that never mentions the employer fails', r.status === 'unconfirmed', r.status);
r = P.evaluate(person, { grants: [], gifts: [gift()], card });
check('no grant on the list is not proposed', r.status === 'no-pardon', r.status);
r = P.evaluate(person, { grants: [...grants, { ...grants[0], date: '2026-01-01' }], gifts: [gift()], card });
check('two grants under one name is left to a person', r.status === 'ambiguous', r.status);
r = P.evaluate(person, { grants, gifts: [gift(), gift({ sub_id: 'y', contribution_receipt_date: '2025-06-01', contribution_receipt_amount: 5000000, committee: { name: 'AFTER PAC' } })], card });
const label = P.labelFor(r);
check('the label holds only gifts before the grant and states no cause', r.status === 'ready' && label.includes('$920,000') && !label.includes('AFTER') && !/because|after giving|in exchange|bribe/i.test(label), label);
check('a figure on a card above the listed gifts is found', P.figures('He gave more than $1.8 million and $750,000.').map(f => f.value).join() === '1800000,750000');

// ---------- part 2: a whole run in a scratch copy ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'propose-'));
for (const f of ['data', 'tools', 'ingest', 'ingest-log', 'sources-log', 'maps', 'static', 'img', 'people.js', 'site.js', 'facets.js', 'index.html', 'landing.css', 'landing.js', 'app.js', 'styles.css', 'package.json', 'tests']) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
const stub = path.join(tmp, 'tests', 'propose-stub.js');
const run = (...args) => execFileSync('node', ['--require', stub, 'ingest/propose.js', ...args], { cwd: tmp, encoding: 'utf8', env: { ...process.env, FEC_API_KEY: 'TESTKEY' } });
const logFile = path.join(tmp, 'ingest-log', 'trump.txt');
const base = fs.readFileSync(logFile, 'utf8');
fs.writeFileSync(logFile, base + [
  '2026-12-11 | doj:2025-03-27:quentin-zebra-testperson | Quentin Zebra Testperson, 6 Pardons (2025-03-27) | add | confirm:https://example.test/zebracorp',
  '2026-12-11 | doj:2025-03-27:trevor-milton | Trevor Milton, 6 Pardons (2025-03-27) | add | already on the map',
  '2026-12-11 | doj:2026-07-02:dana-dual | Dana Dual (2026-07-02) | add | confirm:https://example.test/duocorp state:WA',
  '2026-12-11 | doj:2026-06-01:ada-lovelace-fakeman | Ada Lovelace Fakeman (2026-06-01) | add | two people',
  '2026-12-11 | doj:2026-06-01:sam-twin | Sam Twin (2026-06-01) | add | one person',
  '2026-12-11 | doj:2026-07-02:rita-nobody | Rita Nobody (2026-07-02) | add | nothing',
  '2026-12-11 | fec:4999000000000001 | a gift lead | skip | not this one',
].join('\n') + '\n');
const dry = run('--map', 'trump');
check('a dry run changes no data file', fs.readFileSync(path.join(tmp, 'data', 'trump.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'data', 'trump.js'), 'utf8'));
check('the new card is ready, with the memo item and the later gift left out', /Quentin Zebra Testperson/.test(dry) && /\$250,000 to Zebra PAC/.test(dry) && /\$120,000/.test(dry) && !/\$90,000/.test(dry) && /not in the label/.test(dry), dry.slice(0, 600));
check('the owner can name the state to choose one of two people, and only that person is used', /Dana Dual \(trump map\)[\s\S]*A new card[\s\S]*\$80,000 to Sea PAC/.test(dry) && !/Tampa/.test(dry), (dry.match(/Dana Dual[\s\S]{0,500}/) || ['none'])[0]);
check('two people with one name is reported ambiguous, with the candidates and how to choose', /Ada Lovelace Fakeman[\s\S]*Not proposed: ambiguous[\s\S]*Denver, CO[\s\S]*Miami, FL[\s\S]*state:XX/i.test(dry));
check('one person with nothing to confirm is reported unconfirmed', /Sam Twin[\s\S]*Not proposed: unconfirmed/.test(dry));
check('a lead with no gifts is reported', /Rita Nobody[\s\S]*Not proposed: no-gifts/.test(dry) || /Rita Nobody[\s\S]*no-pardon/.test(dry));
check('a person already on the map gets a patch, and the existing connection is left alone', /Trevor Milton \(trump map\)[\s\S]*A patch to the card already on the map[\s\S]*The existing connection reads/.test(dry));
check('the card figure that the records do not reach is flagged', /Check this figure\.\*\* The card says [^\n]*\$1\.8 ?(million|M)[^\n]*total \$1,791,300/.test(dry), (dry.match(/Check this figure[^\n]*/) || ['no flag'])[0]);
check('the memo line is not counted in the Milton total', !/\$123,900/.test(dry));
check('the key never appears in the output', !/TESTKEY/.test(dry));
const applied = run('--map', 'trump', '--apply');
const data = fs.readFileSync(path.join(tmp, 'data', 'trump.js'), 'utf8');
check('applying adds the card, its connection and its sources', /"Testperson":\{"name":"Quentin Zebra Testperson"/.test(data) && /"b":"Testperson","label":"FEC: gave \$250,000 to Zebra PAC \(Oct 2024\) and \$120,000 to Friends of Tests \(Sep 2024\)\. Justice Department: pardoned Mar 2025\."/.test(data) && /fec\.gov\/data\/receipts/.test(data), data.match(/"Testperson":.{0,300}/) && data.match(/"Testperson":.{0,300}/)[0]);
check('the existing card gained the two official records as sources and no second connection', (data.match(/"a":"Trump","b":"Milton"/g) || []).length === 1 && /"Milton":\{[^\n]*fec\.gov\/data\/receipts[^\n]*MILTON%2C%20TREVOR|"Milton":\{[^\n]*MILTON%2C\+TREVOR|"Milton":\{[^\n]*fec\.gov\/data\/receipts/.test(data));
check('the lead is marked added', /\| doj:2025-03-27:quentin-zebra-testperson \|[^|]*\| added \|/.test(fs.readFileSync(logFile, 'utf8')));
check('no story is written, and the hook is the templated money line', !/"Testperson":\{[^\n]*"story"/.test(data) && /"hook":"Gave \$250,000 to Zebra PAC in Oct 2024 and was pardoned in Mar 2025\."/.test(data));
let checkOut = '';
try { checkOut = execFileSync('node', ['tools/check.js'], { cwd: tmp, encoding: 'utf8', stdio: 'pipe' }); } catch (e) { checkOut = 'check.js failed:\n' + (e.stdout || '') + (e.stderr || ''); }
check('check.js passes on the result (data, sources log, decision log, generated pages)', !/failed|problem/i.test(checkOut.replace(/note:.*/g, '')), checkOut.slice(0, 900));

console.log(failed ? `\n${failed} check${failed === 1 ? '' : 's'} failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
