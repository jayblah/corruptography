// Usage: node tools/make-social.js        (set CHROME_PATH to use a different browser binary)
// Rewrites static/social.png, the 1200 x 630 preview shown when the site is shared: the name and what the site is, "The corrupt and powerful have made billions since the start of Trump's second term"
// (billions, not a figure, so it does not go stale as a headline's number moves; the Trump map's headline says at least $2.3B on its own), and the Corruptograph itself (the ring of dots and the lines between them), drawn by the page's own code from the Trump map's data, with the money lines in green.
// Run it when the Corruptograph's design changes. If the documented total ever fell below two billion, the line here would need to change too.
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
    // the name, with the Corruptograph's icon (three joined dots, which reads as an A) in place of the "a"
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '1.5 1.5 21 21');
    icon.innerHTML = '<circle cx="12" cy="5.5" r="3.5" fill="currentColor"/><circle cx="5.5" cy="18" r="3.5" fill="currentColor"/><circle cx="18.5" cy="18" r="3.5" fill="currentColor"/><path d="M12 8l-6.5 10M12 8l6.5 10M8.5 18h7" stroke="currentColor" stroke-width="3.3" fill="none" stroke-linecap="round"/>';
    set(icon, { width: '0.78em', height: '0.78em', margin: '0 0.03em', verticalAlign: 'baseline', overflow: 'visible', transform: 'rotate(-9deg)', transformOrigin: '50% 85%' }); // tilted a little to the left, like a hand-set letter
    const title = set(document.createElement('div'), { fontSize: '60px', fontWeight: '800', lineHeight: '1.05', whiteSpace: 'nowrap' });
    const tm = set(document.createElement('span'), { fontSize: '0.36em', fontWeight: '500', verticalAlign: '1.25em', marginLeft: '0.18em', color: 'var(--mute)' }); // a small, light mark, not a heavy letter
    tm.textContent = '™';
    title.append('Corruptogr', icon, 'phy', tm);
    const left = set(document.createElement('div'), { display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 0 0 64px' });
    left.append(
      title,
      side('div', { fontSize: '22px', lineHeight: '1.35', color: 'var(--mute)', margin: '12px 0 24px', maxWidth: '450px' }, tagline),
    );
    const fig = side('div', { fontSize: '104px', fontWeight: '800', lineHeight: '1.05', letterSpacing: '-2px' }, 'billions'); fig.className = 'money'; // the figure's green, as on the cards
    left.append(
      side('div', { fontSize: '25px', lineHeight: '1.3', margin: '0 0 2px', maxWidth: '450px' }, 'The corrupt and powerful have made'), fig,
      side('div', { fontSize: '25px', lineHeight: '1.3', margin: '10px 0 0', maxWidth: '450px' }, 'since the start of Trump\'s second term.'),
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
