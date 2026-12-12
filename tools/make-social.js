// Usage: node tools/make-social.js        (set CHROME_PATH to use a different browser binary)
// Rewrites static/social.png, the 1200 x 630 preview shown when the site is shared: the name and the tagline (TAGLINE in site.js, "They get billions. You get the bill.") in large type, so it reads in a messaging preview a third of the size (no tagline: the platform prints the page's title and description under the image).
// It says billions, not a figure, so it does not go stale as a headline's number moves, and no name or date, so it covers every map; the documented totals are well past two billion. The picture is the Corruptograph itself (the ring of dots and the lines between them), drawn by the page's own code from the Trump map's data, with the money lines in green.
// Run it when the Corruptograph's design changes. If the documented totals ever fell below two billion, the line here would need to change too.
const { chromium } = require('playwright-core');
const path = require('path');
const { taglineParts } = require('../site'); // the tagline is defined once, in site.js

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', deviceScaleFactor: 1 })).newPage();
  await page.goto('file://' + path.resolve(__dirname, '..', 'maps', 'trump.html').replace(/\\/g, '/'));
  await page.waitForSelector('.card');
  await page.evaluate(() => document.getElementById('overviewBtn').click()); // the page draws the Corruptograph when it opens
  await page.waitForSelector('#ovMap svg .ovn');
  await page.waitForTimeout(300);
  const rects = await page.evaluate(tag => { // script may set styles; the page's policy only blocks inline style attributes in the markup
    const set = (el, css) => { Object.assign(el.style, css); return el; };

    // the drawing: the page's own, without names, with heavier dots and lines, larger than the frame's right edge so it bleeds off (a preview is small: the dots must be big)
    const svg = document.querySelector('#ovMap svg').cloneNode(true);
    svg.setAttribute('viewBox', '-40 40 800 640');
    svg.querySelectorAll('text').forEach(t => t.remove());
    svg.querySelectorAll('.ovn').forEach(g => {
      g.classList.remove('off', 'lbl', 'hot', 'nb', 'sel');
      const hub = g.classList.contains('cat-center'), c = g.querySelector('circle');
      c.setAttribute('r', hub ? 19 : 11);
      set(c, { strokeWidth: '2.5px' });
    });
    svg.querySelectorAll('.ovedge').forEach(p => {
      const flow = p.classList.contains('flow');
      set(p, { strokeWidth: flow ? '3.4px' : '1.4px', opacity: flow ? '1' : p.classList.contains('hub') ? '.12' : '.3' }); // the grey web fades so the money lines stand out when small
    });
    set(svg, { position: 'absolute', width: '800px', height: '640px', left: '552px', top: '-5px', display: 'block' });

    const side = (tag, css, text) => set(Object.assign(document.createElement(tag), { textContent: text }), css);
    // the name, with the Corruptograph's icon (three joined dots, which reads as an A) in place of the "a"
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '1.5 1.5 21 21');
    icon.innerHTML = '<circle cx="12" cy="5.5" r="3.5" fill="currentColor"/><circle cx="5.5" cy="18" r="3.5" fill="currentColor"/><circle cx="18.5" cy="18" r="3.5" fill="currentColor"/><path d="M12 8l-6.5 10M12 8l6.5 10M8.5 18h7" stroke="currentColor" stroke-width="3.3" fill="none" stroke-linecap="round"/>';
    set(icon, { width: '0.78em', height: '0.78em', margin: '0 0.03em', verticalAlign: 'baseline', overflow: 'visible', transform: 'rotate(-9deg)', transformOrigin: '50% 85%' }); // tilted a little to the left, like a hand-set letter
    const title = set(document.createElement('div'), { fontSize: '52px', fontWeight: '800', lineHeight: '1.05', whiteSpace: 'nowrap', marginBottom: '32px' });
    const tm = set(document.createElement('span'), { fontSize: '0.44em', fontWeight: '500', verticalAlign: '1.0em', marginLeft: '0.16em' }); // a small, light mark, not a heavy letter
    tm.textContent = '\u2122';
    title.append('Corruptogr', icon, 'phy', tm);
    // the message is the picture: big enough to read in a messaging preview a third of the size; the full stop is smaller so it does not crowd the dots
    const fig = set(document.createElement('div'), { fontSize: '168px', fontWeight: '800', lineHeight: '1', letterSpacing: '-4px' }); fig.className = 'money'; // the figure's green, as on the cards
    fig.append(tag.figure, side('span', { fontSize: '0.62em', letterSpacing: '0' }, tag.after));
    const line = text => side('div', { fontSize: '64px', fontWeight: '700', lineHeight: '1.1' }, text);
    const left = set(document.createElement('div'), { position: 'absolute', left: '60px', top: '0', bottom: '0', display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '660px' });
    const bill = line(tag.rest); bill.style.marginTop = '6px';
    left.append(title, line(tag.before), fig, bill);
    const root = set(document.createElement('div'), { position: 'fixed', inset: '0', overflow: 'hidden', background: 'var(--bg)', color: 'var(--ink)' });
    root.append(svg, left);
    set(document.body, { margin: '0', overflow: 'hidden' });
    document.body.replaceChildren(root);
    document.documentElement.style.overflow = 'hidden';
    const box = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
    return { children: [...left.children].map(box), ring: box(svg) }; // for SOCIAL_DEBUG: where everything sits
  }, taglineParts());
  if (process.env.SOCIAL_DEBUG) console.log(JSON.stringify(rects));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, '..', 'static', 'social.png') });
  await browser.close();
  console.log('wrote static/social.png (1200 x 630)');
})();
