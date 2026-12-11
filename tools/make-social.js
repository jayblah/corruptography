// Usage: node tools/make-social.js        (set CHROME_PATH to use a different browser binary)
// Rewrites static/social.png, the 1200 x 630 preview shown when the site is shared: the name and what the site is, the Trump map's headline figure,
// and the Corruptograph itself (the ring of dots and the lines between them), drawn by the page's own code from the Trump map's data, with the money lines in green.
// Run it when the Trump map's headline or the Corruptograph's design changes, so the preview does not go out of date.
const { chromium } = require('playwright-core');
const path = require('path');

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', deviceScaleFactor: 1 })).newPage();
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await page.waitForSelector('.card');
  await page.evaluate(() => document.getElementById('overviewBtn').click()); // the page draws the Corruptograph when it opens
  await page.waitForSelector('#ovMap svg .ovn');
  await page.waitForTimeout(300);
  await page.evaluate(() => { // script may set styles; the page's policy only blocks inline style attributes in the markup
    const set = (el, css) => { Object.assign(el.style, css); return el; };
    const tagline = document.querySelector('.tagline').textContent.trim();
    const headline = DATA.nodes[DATA.hub].totals[0]; // "... {$2.3B} since the start ..." the figure the owner picked out
    const sentence = (headline.match(/[^.]*\{[^}]+\}[^.]*\./) || [headline])[0].trim();
    const [before, figure, after] = (sentence.match(/^(.*?)\{([^}]+)\}(.*)$/) || [, '', sentence, '']).slice(1).map(t => t.replace(/\s+/g, ' ').trim()); // the words either side of the figure

    // the drawing: the page's own, without names, with heavier dots and lines
    const svg = document.querySelector('#ovMap svg').cloneNode(true);
    svg.setAttribute('viewBox', '-40 40 800 640');
    svg.querySelectorAll('text').forEach(t => t.remove());
    svg.querySelectorAll('.ovn').forEach(g => {
      g.classList.remove('off', 'lbl', 'hot', 'nb', 'sel');
      const hub = g.classList.contains('cat-center'), c = g.querySelector('circle');
      c.setAttribute('r', hub ? 17 : 9);
      set(c, { strokeWidth: '2px' });
    });
    svg.querySelectorAll('.ovedge').forEach(p => {
      const flow = p.classList.contains('flow');
      set(p, { strokeWidth: flow ? '2.4px' : '1.3px', opacity: flow ? '.95' : p.classList.contains('hub') ? '.2' : '.45' });
    });
    set(svg, { width: '640px', height: '512px', display: 'block' });

    const side = (tag, css, text) => set(Object.assign(document.createElement(tag), { textContent: text }), css);
    const left = set(document.createElement('div'), { display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 0 0 64px' });
    left.append(
      side('div', { fontSize: '60px', fontWeight: '800', lineHeight: '1.05' }, 'Corruptography™'),
      side('div', { fontSize: '22px', lineHeight: '1.35', color: 'var(--mute)', margin: '12px 0 24px', maxWidth: '450px' }, tagline),
    );
    const fig = side('div', { fontSize: '112px', fontWeight: '800', lineHeight: '1', letterSpacing: '-2px' }, figure); fig.className = 'money';
    left.append(
      side('div', { fontSize: '25px', lineHeight: '1.3', margin: '0 0 2px', maxWidth: '450px' }, before), fig,
      side('div', { fontSize: '25px', lineHeight: '1.3', margin: '10px 0 0', maxWidth: '450px' }, after),
      side('div', { fontSize: '19px', color: 'var(--mute)', marginTop: '34px' }, 'Every figure sourced · jayblah.github.io/corruptography'),
    );
    const right = set(document.createElement('div'), { display: 'grid', placeItems: 'center' }); right.append(svg);
    const root = set(document.createElement('div'), { position: 'fixed', inset: '0', display: 'grid', gridTemplateColumns: '560px 1fr', background: 'var(--bg)', color: 'var(--ink)' });
    root.append(left, right);
    set(document.body, { margin: '0', overflow: 'hidden' });
    document.body.replaceChildren(root);
    document.documentElement.style.overflow = 'hidden';
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, '..', 'static', 'social.png') });
  await browser.close();
  console.log('wrote static/social.png (1200 x 630)');
})();
