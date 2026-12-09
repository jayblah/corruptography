// Usage: node tools/make-social.js        (set CHROME_PATH to use a different browser binary)
// Rewrites static/social.png, the 1200 x 630 preview shown when the site is shared: the home page as it opens, without the footer.
// Run it when the home page's design changes, so the preview does not go out of date.
const { chromium } = require('playwright-core');
const path = require('path');

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', deviceScaleFactor: 1 })).newPage();
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await page.waitForSelector('.card');
  await page.evaluate(() => { // script may set styles; the page's policy only blocks inline style attributes in the markup
    document.querySelector('footer').style.display = 'none';
    document.documentElement.style.overflow = 'hidden';
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(__dirname, '..', 'static', 'social.png') });
  await browser.close();
  console.log('wrote static/social.png (1200 x 630)');
})();
