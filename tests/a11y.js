// Usage: npm install && node tests/a11y.js
// For light and dark mode and for each state a visitor can reach (a card pinned, a filter on, the help dialog open):
//   1. loads the page as it is served and fails on any script error or Content-Security-Policy violation;
//   2. runs the axe-core accessibility scanner on the same state and fails on any violation.
// (Step 2 reloads with the policy bypassed, because axe itself fetches stylesheets, which the policy forbids.)
// Uses the Chrome that is installed (channel "chrome"); set CHROME_PATH to use a different browser binary.
const { chromium } = require('playwright-core');
const axe = require('axe-core');
const path = require('path');

const pageUrl = file => 'file://' + path.resolve(__dirname, '..', file).replace(/\\/g, '/');

const DIRECTORY = require('../people');
const { loadData } = require('../tools/data-loader');

// The dialogs and the footer are the same on every map, so those states are scanned once, on the home page.
const CHROME_STATES = [
  ['the sentence with a choice made in each blank', async p => { await p.selectOption('select.slot[data-slot=given]', 'fund'); await p.selectOption('select.slot[data-slot=got]', { index: 1 }).catch(() => {}); }],
  ['help panel open', async p => { await p.click('#helpBtn'); }],
  ['options dialog open', async p => { await p.click('#optionsBtn'); }],
  ['options set: large text, compact cards, high contrast, every name', async p => { await p.evaluate(() => { for (const k of ['Compact', 'Contrast', 'Names']) localStorage.setItem('corruptography' + k, 'on'); localStorage.setItem('corruptographyText', 'large'); }); await p.reload(); await p.waitForSelector('.card'); await p.click('#overviewBtn'); }],
  ['options set: colour-blind colours, plain figures, readable text, match my device', async p => { await p.evaluate(() => { for (const k of ['Palette', 'Plain', 'Readable']) localStorage.setItem('corruptography' + k, 'on'); localStorage.setItem('corruptographyTheme', 'system'); }); await p.reload(); await p.waitForSelector('.card'); }],
];
// What differs from map to map is its cards, so these states run on every map, built from its own data file.
const contentStates = id => [
  ['home', async () => {}],
  ...(id ? [['card pinned', async p => { await p.click(`.card[data-id=${id}] .n`); }]] : []),
  ['filtered by a choice in the sentence', async p => { await p.selectOption('select.slot[data-slot=given]', 'fund'); }],
  ['the Corruptograph open', async p => { await p.click('#overviewBtn'); }],
];
// The landing page, the sample map, then every map in people.js: its page, and the states worth scanning on it.
const PAGES = [{ file: 'index.html', states: [['home', async () => {}]] }, { file: 'maps/tutorial.html', states: [['home', async () => {}], ['the Corruptograph open', async p => { await p.click('#overviewBtn'); }]] }].concat(DIRECTORY.map((person, i) => {
  const data = loadData(person.data), firstCard = Object.keys(data.nodes).find(id => id !== data.hub);
  return { file: person.href.slice(2), states: contentStates(firstCard).concat(i === 0 ? CHROME_STATES : []) };
}));

// Opens the page in the given scheme and reaches the given state; returns the page and any errors it logged.
async function visit(browser, file, scheme, setup, extra = {}) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: scheme, ...extra });
  const p = await context.newPage();
  const errors = [];
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', e => errors.push(String(e)));
  await p.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`)));
  await p.goto(pageUrl(file));
  await p.waitForSelector('.card, .mapcard'); // a map's cards, or the landing page's list of maps
  await setup(p);
  await p.waitForTimeout(250);
  return { context, p, errors };
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  let failures = 0;
  for (const { file, states } of PAGES) for (const scheme of ['light', 'dark']) {
    for (const [name, setup] of states) {
      const label = `${file} / ${scheme} / ${name}`;

      const served = await visit(browser, file, scheme, setup);
      if (served.errors.length) {
        failures += served.errors.length;
        console.error(`FAIL ${label}: page errors`);
        served.errors.forEach(e => console.error(`  ${e}`));
      }
      await served.context.close();

      const scan = await visit(browser, file, scheme, setup, { bypassCSP: true });
      await scan.p.evaluate(axe.source);
      const result = await scan.p.evaluate(() => axe.run(document, { resultTypes: ['violations'] }));
      if (result.violations.length) {
        failures += result.violations.length;
        console.error(`FAIL ${label}: accessibility`);
        for (const v of result.violations) {
          console.error(`  ${v.id} (${v.impact}): ${v.help}`);
          for (const n of v.nodes.slice(0, 4)) console.error(`    ${n.target.join(' ')}  ${(n.failureSummary || '').split('\n')[1] || ''}`);
          if (v.nodes.length > 4) console.error(`    …and ${v.nodes.length - 4} more`);
        }
      } else if (!served.errors.length) console.log(`ok   ${label}`);
      await scan.context.close();
    }
  }
  await browser.close();
  if (failures) { console.error(`\n${failures} problem${failures === 1 ? '' : 's'} found`); process.exit(1); }
  console.log('\nno accessibility violations, script errors or policy violations');
})();
