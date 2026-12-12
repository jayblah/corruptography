// Touch checks in a real browser. Usage: node tests/touch.js   (CHROME_PATH as for tests/a11y.js)
//
// A press and hold on a card (touch) draws its connections and the strips of off-screen pills; a touch elsewhere clears them only if it is a tap, so a swipe keeps them;
// a second hold on another card moves them to that card and keeps them after the finger lifts; a tap on a pill opens that person's card. Real touch events are sent
// through the browser's own input protocol, so the page sees the pointer events a phone sends.
const { chromium } = require('playwright-core');
const path = require('path');
const url = 'file://' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  // A phone sends no mouse, focus or click events after a long press (it sends a context menu event, which the page cancels). The test browser does, so drop them
  // for a moment after a press that lasted long enough to be a hold, or the page would redraw a card's pills on the strength of events a phone never sends.
  await page.addInitScript(() => {
    let down = 0, quiet = 0;
    document.addEventListener('pointerdown', () => { down = performance.now(); quiet = 0; }, true);
    document.addEventListener('pointerup', () => { if (performance.now() - down >= 450) quiet = performance.now() + 500; }, true);
    ['mouseover', 'mouseout', 'mousedown', 'mouseup', 'focusin', 'focusout', 'click'].forEach(t => document.addEventListener(t, e => { if (performance.now() < quiet) e.stopImmediatePropagation(); }, true));
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForSelector('.card:not(.hero) .n');
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const press = async (x, y, ms) => { await touch('touchStart', x, y); await wait(ms); await touch('touchEnd', x, y); };
  const swipe = async (x, y, dy) => { await touch('touchStart', x, y); for (let i = 1; i <= 6; i++) { await wait(16); await touch('touchMove', x, y + dy * i / 6); } await touch('touchEnd', x, y + dy); await wait(300); };
  const pills = () => page.evaluate(() => [...document.querySelectorAll('#offUp .offpill, #offDown .offpill')].map(p => p.dataset.pill || 'more'));
  const lines = () => page.evaluate(() => document.querySelectorAll('#ov path, #ov line').length);
  const pinned = () => page.evaluate(() => new URLSearchParams(location.hash.slice(1) || location.search).get('card'));
  // two cards in the middle of the page whose connections reach cards out of view
  const centre = id => page.evaluate(id => { const r = document.querySelector(`.card[data-id="${id}"] .n`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
  const ids = await page.evaluate(() => [...document.querySelectorAll('.card:not(.hero)')].map(c => c.dataset.id));
  await page.evaluate(() => { document.querySelector('#view').scrollTop = 2400; });
  await wait(300);
  const inView = await page.evaluate(() => [...document.querySelectorAll('.card:not(.hero)')].filter(c => { const r = c.querySelector('.n').getBoundingClientRect(); return r.top > 120 && r.bottom < 640; }).map(c => c.dataset.id));
  const bad = [];
  const check = (ok, msg) => { if (!ok) bad.push(msg); console.log(ok ? 'ok  ' : 'FAIL', msg); };
  if (inView.length < 2) { console.log('FAIL fewer than two cards in view', inView.length, ids.length); process.exit(1); }
  const [a, b] = inView;
  const A = await centre(a), B = await centre(b);

  await press(A.x, A.y, 700); await wait(150);
  const pa = await pills();
  check(pa.length > 0, `holding ${a} shows off-screen pills (${pa.length})`);
  check(await lines() > 0, `holding ${a} draws lines`);

  // a second hold on another card: its pills must stay after the finger lifts
  await touch('touchStart', B.x, B.y); await wait(600);
  const during = await pills();
  await touch('touchEnd', B.x, B.y); await wait(250);
  const after = await pills();
  check(during.length > 0, `holding ${b} while ${a} is held shows its pills (${during.length})`);
  check(after.length > 0 && after.join() === during.join(), `${b}'s pills stay after the finger lifts (${during.length} then ${after.length})`);

  // a swipe on the page keeps them
  await swipe(200, 700, -80);
  const afterSwipe = await page.evaluate(() => !!document.querySelector('#ov path, #ov line'));
  check(afterSwipe, 'a swipe to scroll keeps the lines');

  // a hold followed at once by a tap on a pill (inside the time a stale click would still be swallowed)
  // a tap on empty page space clears them
  await press(8, 400, 60); await wait(300);
  check((await pills()).length === 0 && !(await page.evaluate(() => document.querySelector('#ov path, #ov line'))), 'a tap elsewhere clears the pills and lines');

  // hold again, then tap a pill: it opens that person's card, not the card behind the pill
  await page.evaluate(() => { document.querySelector('#view').scrollTop = 2400; }); await wait(300);
  const A2 = await centre(a);
  await press(A2.x, A2.y, 700); await wait(150);
  const target = await page.evaluate(() => { const p = document.querySelector('#offUp .offpill[data-pill], #offDown .offpill[data-pill]'); if (!p) return null; const r = p.getBoundingClientRect(); return { id: p.dataset.pill, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  check(!!target, 'a pill is there to tap');
  if (target) {
    // a swipe along the strip, starting on a pill, leaves the lines and the pills in place
    const hx = async dx => { await touch('touchStart', target.x, target.y); for (let i = 1; i <= 6; i++) { await wait(16); await touch('touchMove', target.x + dx * i / 6, target.y); } await touch('touchEnd', target.x + dx, target.y); await wait(300); };
    await hx(-60);
    check((await pills()).length > 0 && await lines() > 0, 'a swipe along the strip keeps the pills and lines');
    await press(target.x, target.y, 60); await wait(500);
    const open = await page.evaluate(() => { const t = document.querySelector('#cardTitle'); return t ? t.textContent : ''; });
    const want = await page.evaluate(id => document.querySelector(`.card[data-id="${id}"] .n`).textContent, target.id);
    check(open && want.includes(open), `tapping the pill for ${target.id} opens its card (${open})`);
  }
  check(errors.length === 0, 'no script errors ' + errors.join(' | '));
  await browser.close();
  if (bad.length) { console.log(`\n${bad.length} touch check(s) failed`); process.exit(1); }
  console.log('\nthe touch checks pass');
})();
