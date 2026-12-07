// Edit every card's text in one file, then pull your edits into the data files.
//   node hooks-edit.js export          writes hooks-edit.txt (git-ignored) from the data files; it will not overwrite an existing file (add --force to)
//   node hooks-edit.js import          reads hooks-edit.txt and puts every changed line into the data files
//   node hooks-edit.js add             appends a block for every card (and a section for every map) that the file does not have yet, and changes nothing else
//   node hooks-edit.js prune           removes the blocks of cards that are no longer in the data files (a card was removed from a map) and changes nothing else
//   node hooks-edit.js status          changes nothing: lists the edits in the file not yet imported, the cards missing from the file and the blocks with no card
// For each card the file has an "id | name" line, then two lines:
//   HOOK:   the line on the small card, and first in the details
//   STORY:  an optional paragraph in the details. Leave it empty for no story, or write one for any card.
// Each map's section starts with its hub's block ("id | name | hub"), which has one line:
//   HEADLINE:  the sentence under the hub's name. Put the figure to pick out in braces: {$2.3B}. Join two parts (spending, then what came back) with " | ". Empty for none.
// Edit the text after each label. Leave the "id | name" lines and the labels alone. Each text stays on one line.
// Run `node build-static.js` and `node check.js` after an import.
const fs = require('fs');
const { loadData, PAGES } = require('./data-loader');

const FILE = 'hooks-edit.txt';
const DIVIDER = '-'.repeat(60); // a line between cards; the import ignores it

const headlineOf = n => (n.totals || []).join(' | ');
// The hub's block, laid out as export writes it.
const hubLines = n => [DIVIDER, '', `${n.id} | ${n.name} | hub`, '', `HEADLINE: ${headlineOf(n)}`];

function exportFile() {
  if (fs.existsSync(FILE) && !process.argv.includes('--force')) { console.error(`${FILE} already exists. Edit it, or run with --force to rebuild it from the data files (that discards edits not yet imported).`); process.exit(1); }
  const out = [
    '# Edit the text after "HOOK:" and "STORY:" for any card, and after "HEADLINE:" in each hub block. Leave the "id | name" lines and the labels alone. Each text stays on one line.',
    '# An empty "STORY:" means the card has no story, so write one there to add it. When you are done, tell Claude or run: node hooks-edit.js import',
    '',
  ];
  for (const page of PAGES) {
    const D = loadData(page.data);
    out.push(`## ${D.nodes[D.hub].name} (${page.data})`, '', ...hubLines(D.nodes[D.hub]), '', '');
    for (const n of Object.values(D.nodes)) {
      if (n.id === D.hub) continue;
      out.push(DIVIDER, '', `${n.id} | ${n.name}${n.sub && n.sub.length ? ' | ' + n.sub.join(' · ') : ''}`, '', `HOOK: ${n.hook || ''}`, '');
      out.push(`STORY: ${n.story || ''}`, '', '');
    }
  }
  fs.writeFileSync(FILE, out.join('\n'));
  console.log(`wrote ${FILE}`);
}

function importFile() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const lines = fs.readFileSync(FILE, 'utf8').split(/\r?\n/);
  const edits = {}; // data file -> { id: { hook, story } } (the hub's block holds { headline })
  let file = null, id = null;
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if (/^#(?!#)/.test(line)) continue;
    if ((m = line.match(/^## .*\((data[\w/-]*\.js)\)$/))) { file = m[1]; id = null; }
    else if ((m = line.match(/^(\w+) \| /))) { id = m[1]; (edits[file] ||= {})[id] = {}; }
    else if (id && (m = line.match(/^(hook|story|headline):\s?(.*)$/i))) edits[file][id][m[1].toLowerCase()] = m[2].trim(); // the file labels are HOOK:, STORY: and HEADLINE:, read in any case
  }
  let hooks = 0, stories = 0, removed = 0, warned = 0, headlines = 0;
  const warn = msg => { console.warn(msg); warned++; };
  for (const [data, byId] of Object.entries(edits)) {
    const D = loadData(data), H = D.hub;
    const out = fs.readFileSync(data, 'utf8').split('\n').map(line => {
      let m;
      if ((m = line.match(/^(\s*)"(\w+)":(\{.*\})(,?)\s*$/)) && D.nodes[m[2]] && byId[m[2]]) {
        const id = m[2], want = byId[id], old = JSON.parse(m[3]), res = {};
        if (id === H) { // the hub has no hook or story, only its headline
          if (!('headline' in want)) return line;
          const parts = want.headline.split('|').map(x => x.trim()).filter(Boolean);
          const bad = parts.find(t => (t.match(/\{[^}]+\}/g) || []).length !== 1);
          if (bad) { warn(`${data} ${id}: headline left as it was, each part needs one {figure} in braces: ${bad}`); return line; }
          if (parts.join(' | ') === (old.totals || []).join(' | ')) return line;
          let put = false;
          for (const k of Object.keys(old)) {
            if (k === 'totals') { if (parts.length) { res.totals = parts; put = true; } continue; }
            if (k === 'wiki' && !put && parts.length && !('totals' in old)) { res.totals = parts; put = true; }
            res[k] = old[k];
          }
          if (!put && parts.length) res.totals = parts;
          headlines++;
          return `${m[1]}"${id}":${JSON.stringify(res)}${m[4]}`;
        }
        let touched = false;
        for (const k of Object.keys(old)) {
          if (k === 'story') continue;
          res[k] = old[k];
          if (k === 'hook') {
            if ('hook' in want && !want.hook) warn(`${data} ${id}: the hook is empty, so it was left as it was`);
            else if ('hook' in want && want.hook !== old.hook) {
              if (!/[.!?"]$/.test(want.hook)) warn(`${data} ${id}: hook applied, but it does not end with a full stop`);
              res.hook = want.hook; hooks++; touched = true;
            }
            const story = 'story' in want ? want.story : old.story;
            if (story) res.story = story;
            if ('story' in want && want.story !== (old.story || '')) { if (want.story) stories++; else removed++; touched = true; }
          }
        }
        if (!('hook' in old) && ('hook' in want) && want.hook) { res.hook = want.hook; if (want.story) res.story = want.story; hooks++; touched = true; }
        return touched ? `${m[1]}"${id}":${JSON.stringify(res)}${m[4]}` : line;
      }
      return line;
    });
    for (const k of Object.keys(byId)) if (!D.nodes[k]) warn(`${data} ${k}: no such card, skipped (node hooks-edit.js prune removes its block)`);
    fs.writeFileSync(data, out.join('\n'));
  }
  console.log(`${hooks} hook${hooks === 1 ? '' : 's'}, ${headlines} headline${headlines === 1 ? '' : 's'}, ${stories} story text${stories === 1 ? '' : 's'} changed, ${removed} stor${removed === 1 ? 'y' : 'ies'} removed${warned ? ` (${warned} warning${warned === 1 ? '' : 's'})` : ''}. Next: node build-static.js && node check.js`);
}

// Removes the block of every card that is no longer in its data file, so a removed card never leaves text behind. It touches nothing else in the file.
function pruneFile() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const raw = fs.readFileSync(FILE, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const pieces = []; // { head: true, lines } for the lines before the first block of a section, { id, file, lines } for a block
  let file = null, cur = null;
  const start = piece => { cur = piece; pieces.push(piece); };
  for (const line of raw.split(/\r?\n/)) {
    let m;
    if ((m = line.match(/^## .*\((data[\w/-]*\.js)\)\s*$/))) { file = m[1]; start({ head: true, file, lines: [line] }); continue; }
    if (file && /^-{20,}$/.test(line.trim())) { start({ id: null, file, lines: [line] }); continue; }
    if (file && (m = line.match(/^(\w+) \| /))) { if (!cur || cur.head || cur.id) start({ id: null, file, lines: [] }); cur.id = m[1]; }
    if (!cur) start({ head: true, file: null, lines: [] });
    cur.lines.push(line);
  }
  const data = {}, removed = [];
  const keep = pieces.filter(p => {
    if (p.head || !p.id) return true;
    const D = data[p.file] ||= loadData(p.file);
    if (D.nodes[p.id]) return true;
    removed.push(`${p.id} (${p.file})`);
    return false;
  });
  if (!removed.length) { console.log('nothing to prune: every block in hooks-edit.txt has a card'); return; }
  fs.writeFileSync(FILE, keep.flatMap(p => p.lines).join(eol));
  console.log(`pruned ${removed.length} block${removed.length === 1 ? '' : 's'}: ${removed.join(', ')}`);
}

// One block of the file, laid out as export writes it.
const blockLines = n => [DIVIDER, '', `${n.id} | ${n.name}${n.sub && n.sub.length ? ' | ' + n.sub.join(' · ') : ''}`, '', `HOOK: ${n.hook || ''}`, '', `STORY: ${n.story || ''}`];

// Splits the lines into sections, one per "## Name (data-file.js)" heading: { file, start, end, ids } over line numbers.
function sections(lines) {
  const out = [];
  lines.forEach((line, i) => {
    let m;
    if ((m = line.match(/^## .*\((data[\w/-]*\.js)\)\s*$/))) { if (out.length) out[out.length - 1].end = i; out.push({ file: m[1], start: i, end: lines.length, ids: [] }); }
    else if (out.length && (m = line.match(/^(\w+) \| /))) out[out.length - 1].ids.push(m[1]);
  });
  return out;
}

// Adds what the file lacks and nothing else: the text already in it is never touched, so edits not yet imported are safe.
function addMissing() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const raw = fs.readFileSync(FILE, 'utf8'), eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let lines = raw.split(/\r?\n/);
  const stale = sections(lines).filter(sec => !PAGES.some(p => p.data === sec.file));
  if (stale.length) { console.error(`${FILE} has sections for data files that no longer exist: ${stale.map(x => x.file).join(', ')}. Fix the heading by hand (a renamed file) or remove the section, then run add again.`); process.exit(1); }
  let added = 0;
  for (const page of PAGES) {
    const D = loadData(page.data), cards = Object.values(D.nodes).filter(n => n.id !== D.hub);
    let sec = sections(lines).find(x => x.file === page.data);
    if (sec && !sec.ids.includes(D.hub)) { // the section has no block for its hub yet: put one right under the heading
      lines.splice(sec.start + 1, 0, '', ...hubLines(D.nodes[D.hub]), '');
      added++;
      sec = sections(lines).find(x => x.file === page.data);
    }
    if (!sec) { // a map the file has no section for: append the whole section
      const body = [`## ${D.nodes[D.hub].name} (${page.data})`, '', ...hubLines(D.nodes[D.hub]), '', ''];
      added++;
      cards.forEach(n => body.push(...blockLines(n), '', ''));
      lines = lines.concat(lines[lines.length - 1] === '' ? [] : [''], body);
      added += cards.length;
      continue;
    }
    const missing = cards.filter(n => !sec.ids.includes(n.id));
    if (!missing.length) continue;
    let at = sec.end; while (at > sec.start && lines[at - 1].trim() === '') at--; // just after the section's last line of text
    const body = []; missing.forEach(n => body.push('', '', ...blockLines(n)));
    lines.splice(at, 0, ...body);
    added += missing.length;
  }
  if (!added) { console.log('nothing to add: every card has a block in hooks-edit.txt'); return; }
  fs.writeFileSync(FILE, lines.join(eol));
  console.log(`added ${added} block${added === 1 ? '' : 's'} to ${FILE}. Nothing already in the file was changed.`);
}

// Reports without changing anything: edits not yet imported, cards the file lacks, blocks whose card is gone.
function status() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const lines = fs.readFileSync(FILE, 'utf8').split(/\r?\n/);
  const texts = {}; let file = null, id = null;
  for (const raw of lines) {
    let m; const line = raw.trim();
    if ((m = line.match(/^## .*\((data[\w/-]*\.js)\)$/))) { file = m[1]; id = null; }
    else if ((m = line.match(/^(\w+) \| /))) { id = m[1]; (texts[file] ||= {})[id] = {}; }
    else if (id && (m = line.match(/^(hook|story|headline):\s?(.*)$/i))) texts[file][id][m[1].toLowerCase()] = m[2].trim();
  }
  const unimported = [], missing = [], orphan = [];
  for (const page of PAGES) {
    const D = loadData(page.data), byId = texts[page.data] || {};
    for (const n of Object.values(D.nodes)) {
      const t = byId[n.id];
      if (n.id === D.hub) { // the hub's block holds its headline
        if (!t) missing.push(`${n.id} headline (${page.data})`);
        else if ((t.headline || '') !== headlineOf(n)) unimported.push(`${n.id} headline (${page.data})`);
        continue;
      }
      if (!t) { missing.push(`${n.id} (${page.data})`); continue; }
      if ((t.hook || '') !== (n.hook || '') || (t.story || '') !== (n.story || '')) unimported.push(`${n.id} (${page.data})`);
    }
    for (const k of Object.keys(byId)) if (!D.nodes[k]) orphan.push(`${k} (${page.data})`);
  }
  const stale = sections(lines).filter(sec => !PAGES.some(p => p.data === sec.file)).map(sec => sec.file);
  if (stale.length) console.log(`WARNING: sections for data files that no longer exist: ${stale.join(', ')}. If a file was renamed, fix the section heading by hand (do not run prune, which would drop the section's blocks).`);
  console.log(`edits in the file not yet imported: ${unimported.length ? unimported.join(', ') : 'none'}`);
  console.log(`cards with no block in the file: ${missing.length ? missing.join(', ') : 'none'}${missing.length ? ' (run: node hooks-edit.js add)' : ''}`);
  console.log(`blocks with no card: ${orphan.length ? orphan.join(', ') : 'none'}${orphan.length ? ' (run: node hooks-edit.js prune)' : ''}`);
}

const mode = process.argv[2];
if (mode === 'export') exportFile();
else if (mode === 'import') importFile();
else if (mode === 'add') addMissing();
else if (mode === 'prune') pruneFile();
else if (mode === 'status') status();
else { console.error('Usage: node hooks-edit.js export | import | add | prune | status'); process.exit(1); }
