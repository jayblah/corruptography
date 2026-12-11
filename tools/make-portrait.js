// Makes a card's portrait from a freely licensed Wikimedia Commons image.
// Usage: node tools/make-portrait.js <cardId> "<Commons file name>" [cx cy zoom]
//   e.g. node tools/make-portrait.js LarryEllison "Larry_Ellison_2016.png" 0.5 0.3 1.6
//
// It reads the file's licence from Commons and refuses anything that is not public domain, CC0, CC BY or CC BY-SA (no NonCommercial, NoDerivatives or non-free files).
// It crops a square face-centred on (cx, cy), given as fractions of the picture's width and height (0 to 1), and `zoom` (1 is the biggest square that fits, 2 is half that side),
// then writes img/<cardId>.webp (112 px, the cards) and img/<cardId>-lg.webp (240 px, the details and the hub) and prints the credit to paste into the data file's `portraits`:
//   "<cardId>": [photographer, licence, Commons page]
// A credit that comes back in another script (an Arabic agency name, say) is changed by hand to its English name, as the other credits are.
// Open the 240 px file and look at it: the crop is a judgement, and the person must be checked by hand (an automated search has returned the wrong person before).
// Needs CHROME_PATH (or Chrome installed) for Playwright, as tests/a11y.js does.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const UA = 'corruptography-portrait (github.com/jayblah/corruptography)';
const OK_LICENCE = /^(public domain|pd\b|cc0|cc[ -]by(?!-n[cd])(-sa)?\b)/i;
const BAD_LICENCE = /(^|[ -])n[cd]\b|non-?commercial|no ?derivs?|fair use|non-?free/i;
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

(async () => {
  const [id, rawFile, ...rest] = process.argv.slice(2);
  if (!id || !rawFile) { console.error('Usage: node tools/make-portrait.js <cardId> "<Commons file name>" [cx cy zoom]'); process.exitCode = 1; return; }
  const [cx, cy, zoom] = [rest[0] ?? 0.5, rest[1] ?? 0.4, rest[2] ?? 1].map(Number);
  const file = rawFile.replace(/^File:/, '').replace(/ /g, '_');
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|url|size&iiurlwidth=1200&titles=${encodeURIComponent('File:' + file)}`;
  const info = Object.values((await (await fetch(api, { headers: { 'user-agent': UA } })).json()).query.pages)[0].imageinfo;
  if (!info) { console.error(`No Commons record for File:${file} (a local or non-free file). No portrait made.`); process.exitCode = 1; return; }
  const ii = info[0], m = ii.extmetadata || {}, g = k => strip(m[k] && m[k].value);
  const licence = g('LicenseShortName') || g('UsageTerms');
  if (!OK_LICENCE.test(licence) || BAD_LICENCE.test(licence + ' ' + g('UsageTerms') + ' ' + g('Restrictions'))) { console.error(`Licence "${licence}" is not accepted (public domain, CC0, CC BY and CC BY-SA only). No portrait made.`); process.exitCode = 1; return; }
  const bytes = Buffer.from(await (await fetch(ii.thumburl || ii.url, { headers: { 'user-agent': UA } })).arrayBuffer());
  const mime = /\.png$/i.test(file) ? 'image/png' : /\.webp$/i.test(file) ? 'image/webp' : 'image/jpeg';

  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await browser.newPage();
  const out = await page.evaluate(async ({ src, cx, cy, zoom }) => {
    const img = new Image(); img.src = src; await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
    const x = Math.min(Math.max(cx * img.naturalWidth - side / 2, 0), img.naturalWidth - side), y = Math.min(Math.max(cy * img.naturalHeight - side / 2, 0), img.naturalHeight - side);
    const make = size => { const c = document.createElement('canvas'); c.width = c.height = size; const t = c.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(img, x, y, side, side, 0, 0, size, size); return c.toDataURL('image/webp', 0.85).split(',')[1]; };
    return { small: make(112), large: make(240), w: img.naturalWidth, h: img.naturalHeight };
  }, { src: `data:${mime};base64,${bytes.toString('base64')}`, cx, cy, zoom });
  await browser.close();

  const dir = path.join(__dirname, '..', 'img');
  fs.writeFileSync(path.join(dir, `${id}.webp`), Buffer.from(out.small, 'base64'));
  fs.writeFileSync(path.join(dir, `${id}-lg.webp`), Buffer.from(out.large, 'base64'));
  console.log(`Wrote img/${id}.webp and img/${id}-lg.webp from File:${file} (${out.w}x${out.h}), crop centre ${cx},${cy} zoom ${zoom}.`);
  console.log('Credit for the data file:');
  console.log(`  "${id}":${JSON.stringify([g('Artist') || g('Credit'), licence, ii.descriptionurl])}`);
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
