// Usage: node tools/make-social.js        (set CHROME_PATH to use a different browser binary)
// Rewrites static/social.png, the 1200 x 630 preview shown when the site is shared: the name and what the site is, "They get billions. We get the bill."
// (billions, not a figure, so it does not go stale as a headline's number moves, and no name or date, so it covers every map; the documented totals are well past two billion), and the Corruptograph itself (the ring of dots and the lines between them), drawn by the page's own code from the Trump map's data, with the money lines in green.
// Run it when the Corruptograph's design changes. If the documented totals ever fell below two billion, the line here would need to change too.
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
  const rects = await page.evaluate(() => { // script may set styles; the page's policy only blocks inline style attributes in the markup
    const set = (el, css) => { Object.assign(el.style, css); return el; };
    const tagline = document.querySelector('.tagline').textContent.trim();

    // the drawing: the page's own, without names, with heavier dots and lines
    const svg = document.querySelector('#ovMap svg').cloneNode(true);
    svg.setAttribute('viewBox', '-40 40 800 640');
    svg.querySelectorAll('.ovlbl').forEach(t => t.remove()); // the names go; the $ on a paying dot stays
    svg.querySelectorAll('.ovn').forEach(g => {
      g.classList.remove('off', 'lbl', 'hot', 'nb', 'sel');
      const hub = g.classList.contains('cat-center'), c = g.querySelector('circle');
      const pay = g.classList.contains('pay'), rr = hub ? 17 : pay ? 14 : 9;
      c.setAttribute('r', rr);
      set(c, { strokeWidth: '2px' });
      const u = g.querySelector('.ovusd'); if (u) { u.setAttribute('font-size', rr * 1.35); u.setAttribute('y', +c.getAttribute('cy') + rr * .47); }
    });
    svg.querySelectorAll('.ovedge').forEach(p => {
      const flow = p.classList.contains('flow');
      set(p, { strokeWidth: flow ? '3px' : '1.3px', opacity: flow ? '.95' : p.classList.contains('hub') ? '.2' : '.45' });
    });
    set(svg, { width: '696px', height: '557px', display: 'block', marginLeft: '-15px', marginTop: '-41px' }); // sized and nudged so the dots end the same 64px from the right edge as the text starts from the left

    const side = (tag, css, text) => set(Object.assign(document.createElement(tag), { textContent: text }), css);
    // the name, with the Corruptograph's icon (three joined dots, which reads as an A) in place of the "a"
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '1.5 1.5 21 21');
    icon.innerHTML = '<circle cx="12" cy="5.5" r="3.5" fill="currentColor"/><circle cx="5.5" cy="18" r="3.5" fill="currentColor"/><circle cx="18.5" cy="18" r="3.5" fill="currentColor"/><path d="M12 8l-6.5 10M12 8l6.5 10M8.5 18h7" stroke="currentColor" stroke-width="3.3" fill="none" stroke-linecap="round"/>';
    set(icon, { width: '0.78em', height: '0.78em', margin: '0 0.03em', verticalAlign: 'baseline', overflow: 'visible', transform: 'rotate(-9deg)', transformOrigin: '50% 85%' }); // tilted a little to the left, like a hand-set letter
    const title = set(document.createElement('div'), { fontSize: '60px', fontWeight: '800', lineHeight: '1.05', whiteSpace: 'nowrap' });
    const tm = set(document.createElement('span'), { fontSize: '0.44em', fontWeight: '500', verticalAlign: '1.0em', marginLeft: '0.16em', color: 'var(--ink)' }); // a small, light mark, not a heavy letter
    tm.textContent = '™';
    title.append('Corruptogr', icon, 'phy', tm);
    const left = set(document.createElement('div'), { display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 0 0 64px' });
    left.append(
      title,
      side('div', { fontSize: '22px', lineHeight: '1.35', color: 'var(--mute)', margin: '12px 0 24px', width: '545px' }, tagline),
    );
    const fig = side('div', { fontSize: '104px', fontWeight: '800', lineHeight: '1.05', letterSpacing: '-2px' }, 'billions.'); fig.className = 'money'; // the figure's green, as on the cards
    left.append(
      side('div', { fontSize: '25px', lineHeight: '1.3', margin: '0 0 2px', maxWidth: '450px' }, 'They get'), fig,
      side('div', { fontSize: '25px', lineHeight: '1.3', margin: '10px 0 0', maxWidth: '450px' }, 'We get the bill.'),
    );
    const right = set(document.createElement('div'), { display: 'grid', placeItems: 'center' }); right.append(svg);
    const root = set(document.createElement('div'), { position: 'fixed', inset: '0', display: 'grid', gridTemplateColumns: '560px 1fr', background: 'var(--bg)', color: 'var(--ink)' });
    root.append(left, right);
    set(document.body, { margin: '0', overflow: 'hidden' });
    document.body.replaceChildren(root);
    document.documentElement.style.overflow = 'hidden';
    const box = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
    const dots = [...svg.querySelectorAll('circle')].map(box), ink = { l: Math.min(...dots.map(d => d.l)), r: Math.max(...dots.map(d => d.r)), t: Math.min(...dots.map(d => d.t)), b: Math.max(...dots.map(d => d.b)) };
    return { children: [...left.children].map(box), ring: box(svg), ink }; // for SOCIAL_DEBUG: where everything sits
  });
  if (process.env.SOCIAL_DEBUG) console.log(JSON.stringify(rects));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, '..', 'static', 'social.png') });
  await browser.close();
  console.log('wrote static/social.png (1200 x 630)');
})();
