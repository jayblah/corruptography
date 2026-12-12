// Usage: node tools/make-social.js        (set CHROME_PATH to use a different browser binary)
// Rewrites static/social.png, the 1200 x 630 preview shown when the site is shared: the name and the tagline (TAGLINE in site.js, "They get billions. You get the bill.") in large type,
// so it reads in a messaging preview a third of the size (the platform prints the page's title and description under the image), beside a large version of the site's icon,
// the hub with four dots in the colours of the groups on the cards and the Corruptograph™: money green, government blue, legal favors orange and foreign money lime (the favicon's drawing in tools/map-shell.html, without its box).
// It says billions, not a figure, so it does not go stale as a headline's number moves, and no name or date, so it covers every map; the documented totals are well past two billion.
// Run it when the tagline or the icon changes. If the documented totals ever fell below two billion, the line here would need to change too.
const { chromium } = require('playwright-core');
const path = require('path');
const { taglineParts } = require('../site'); // the tagline is defined once, in site.js

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', deviceScaleFactor: 1 })).newPage();
  await page.goto('file://' + path.resolve(__dirname, '..', 'maps', 'trump.html').replace(/\\/g, '/')); // the page's own fonts and colours
  await page.waitForSelector('.card');
  const rects = await page.evaluate(tag => { // script may set styles; the page's policy only blocks inline style attributes in the markup
    const set = (el, css) => { Object.assign(el.style, css); return el; };
    const side = (tagName, css, text) => set(Object.assign(document.createElement(tagName), { textContent: text }), css);

    // the icon: the favicon's drawing (a hub with four coloured dots), large, on the right, with no box around it and the four dots the same distance from the hub
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.setAttribute('viewBox', '3 3 26 26');
    art.innerHTML = '<path d="M16 16 7 7M16 16l9-9M16 16l-9 9M16 16l9 9" stroke="#9995ff" stroke-width="1.7" stroke-linecap="round" fill="none"/>'
      + '<circle cx="16" cy="16" r="4.6" fill="#fff"/><circle cx="7" cy="7" r="3" fill="#2e9d44"/><circle cx="25" cy="7" r="3" fill="#3b6fc9"/><circle cx="7" cy="25" r="3" fill="#e0780b"/><circle cx="25" cy="25" r="3" fill="#8ab800"/>';
    set(art, { position: 'absolute', width: '450px', height: '450px', left: '705px', top: '90px', display: 'block' });

    // the name, with the Corruptograph's icon (three joined dots, which reads as an A) in place of the "a"
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '1.5 1.5 21 21');
    icon.innerHTML = '<circle cx="12" cy="5.5" r="3.5" fill="currentColor"/><circle cx="5.5" cy="18" r="3.5" fill="currentColor"/><circle cx="18.5" cy="18" r="3.5" fill="currentColor"/><path d="M12 8l-6.5 10M12 8l6.5 10M8.5 18h7" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" fill="none"/>';
    set(icon, { width: '0.78em', height: '0.78em', margin: '0 0.03em', verticalAlign: 'baseline', overflow: 'visible', transform: 'rotate(-9deg)', transformOrigin: '50% 85%' }); // tilted a little to the left, like a hand-set letter
    const title = set(document.createElement('div'), { fontSize: '52px', fontWeight: '800', lineHeight: '1.05', whiteSpace: 'nowrap', marginBottom: '32px' });
    const tm = set(document.createElement('span'), { fontSize: '0.44em', fontWeight: '500', verticalAlign: '1.0em', marginLeft: '0.16em' }); // a small, light mark, not a heavy letter
    tm.textContent = '™';
    title.append('Corruptogr', icon, 'phy', tm);
    // the message is the picture: big enough to read in a messaging preview a third of the size; the full stop is smaller so it does not crowd the icon
    const fig = set(document.createElement('div'), { fontSize: '168px', fontWeight: '800', lineHeight: '1', letterSpacing: '-4px' }); fig.className = 'money'; // the figure's green, as on the cards
    fig.append(tag.figure, side('span', { fontSize: '0.62em', letterSpacing: '0' }, tag.after));
    const line = text => side('div', { fontSize: '64px', fontWeight: '700', lineHeight: '1.1' }, text);
    const left = set(document.createElement('div'), { position: 'absolute', left: '60px', top: '0', bottom: '0', display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '620px' });
    const bill = line(tag.rest); bill.style.marginTop = '6px';
    left.append(title, line(tag.before), fig, bill);
    const root = set(document.createElement('div'), { position: 'fixed', inset: '0', overflow: 'hidden', background: 'var(--bg)', color: 'var(--ink)' });
    root.append(art, left);
    set(document.body, { margin: '0', overflow: 'hidden' });
    document.body.replaceChildren(root);
    document.documentElement.style.overflow = 'hidden';
    const box = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
    return { children: [...left.children].map(box), art: box(art) }; // for SOCIAL_DEBUG: where everything sits
  }, taglineParts());
  if (process.env.SOCIAL_DEBUG) console.log(JSON.stringify(rects));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, '..', 'static', 'social.png') });
  await browser.close();
  console.log('wrote static/social.png (1200 x 630)');
})();
