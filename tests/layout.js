// Layout checks in a real browser. Usage: node tests/layout.js   (CHROME_PATH as for tests/a11y.js)
//
// The header answers to its own width (@container in styles.css), because a slide-out panel narrows it without any change to the window. This opens the Thiel map at several
// window widths and text sizes, with and without the card panel, and fails if the search box ends up alone on a row without spanning it, or if the header overflows sideways.
const { chromium } = require('playwright-core');
const path = require('path');
const pageUrl = f => 'file://' + path.join(__dirname, '..', f).replace(/\\/g, '/');

const WIDTHS = [390, 700, 900, 1100, 1250, 1778];
const TEXT = ['normal', 'large'];

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const bad = []; let looked = 0;
  for (const text of TEXT) for (const w of WIDTHS) for (const panel of [false, true]) {
    if (panel && w < 1000) continue; // below 1000px a card opens as a window, not beside the page
    const context = await browser.newContext({ viewport: { width: w, height: 800 } });
    const p = await context.newPage();
    await p.addInitScript(t => { try { localStorage.setItem('corruptographyText', t); } catch (e) { /* storage blocked */ } }, text);
    await p.goto(pageUrl('maps/thiel.html'));
    await p.waitForSelector('.card');
    if (panel) await p.evaluate(() => { location.hash = '#card=Karp'; });
    await p.waitForTimeout(350);
    const m = await p.evaluate(() => {
      const h = document.querySelector('header'), rect = s => document.querySelector(s).getBoundingClientRect(), cs = getComputedStyle(h);
      const inner = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), brand = rect('.brand'), search = rect('.search');
      return { inner, brandBottom: brand.bottom, searchTop: search.top, searchWidth: search.width, overflow: h.scrollWidth > h.clientWidth + 1 };
    });
    const sameRow = m.searchTop < m.brandBottom - 4, spans = m.searchWidth >= m.inner * 0.9;
    if ((!sameRow && !spans) || m.overflow) bad.push(`${text} text, ${w}px window${panel ? ', card panel open' : ''}: header ${Math.round(m.inner)}px wide, search ${Math.round(m.searchWidth)}px wide ${sameRow ? 'beside the title' : 'on its own row'}${m.overflow ? ', header overflows' : ''}`);
    looked++;
    await context.close();
  }
  await browser.close();
  if (bad.length) { console.error(bad.map(b => 'FAIL ' + b).join('\n') + `\n\n${bad.length} of ${looked} header layouts are wrong`); process.exit(1); }
  console.log(`ok   the header lays out cleanly in all ${looked} window, text size and panel combinations`);
})();
