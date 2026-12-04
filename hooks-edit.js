// Edit every card's text in one file, then pull your edits into the data files.
//   node hooks-edit.js export          writes hooks-edit.txt (git-ignored) from the data files; it will not overwrite an existing file (add --force to)
//   node hooks-edit.js import          reads hooks-edit.txt and puts every changed line into the data files
//   node hooks-edit.js prune           removes the blocks of cards that are no longer in the data files (a card was removed from a map) and changes nothing else
// For each card the file has an "id | name" line, then up to three lines:
//   hook:   the line on the small card, and first in the details
//   tie:    how the card connects to the central person (a full sentence, shown in the details; cards with no such tie have no tie line)
//   story:  an optional paragraph in the details. Leave it empty for no story, or write one for any card.
// Edit the text after each label. Leave the "id | name" lines and the labels alone. Each text stays on one line.
// Run `node build-static.js` and `node check.js` after an import.
const fs = require('fs');
const { loadData, PAGES } = require('./data-loader');

const FILE = 'hooks-edit.txt';
const DIVIDER = '-'.repeat(60); // a line between cards; the import ignores it

function exportFile() {
  if (fs.existsSync(FILE) && !process.argv.includes('--force')) { console.error(`${FILE} already exists. Edit it, or run with --force to rebuild it from the data files (that discards edits not yet imported).`); process.exit(1); }
  const out = [
    '# Edit the text after "hook:", "tie:" and "story:" for any card. Leave the "id | name" lines and the labels alone. Each text stays on one line.',
    '# An empty "story:" means the card has no story, so write one there to add it. When you are done, tell Claude or run: node hooks-edit.js import',
    '',
  ];
  for (const page of PAGES) {
    const D = loadData(page.data);
    out.push(`## ${D.nodes[D.hub].name} (${page.data})`, '');
    for (const n of Object.values(D.nodes)) {
      if (n.id === D.hub) continue;
      const e = D.edges.find(x => (x.a === D.hub && x.b === n.id) || (x.b === D.hub && x.a === n.id));
      out.push(DIVIDER, '', `${n.id} | ${n.name}${n.sub && n.sub.length ? ' | ' + n.sub.join(' · ') : ''}`, '', `hook: ${n.hook || ''}`, '');
      if (e) out.push(`tie: ${e.label}`, '');
      out.push(`story: ${n.story || ''}`, '', '');
    }
  }
  fs.writeFileSync(FILE, out.join('\n'));
  console.log(`wrote ${FILE}`);
}

function importFile() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const lines = fs.readFileSync(FILE, 'utf8').split(/\r?\n/);
  const edits = {}; // data file -> { id: { hook, tie, story } }
  let file = null, id = null;
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if (/^#(?!#)/.test(line)) continue;
    if ((m = line.match(/^## .*\((data[\w-]*\.js)\)$/))) { file = m[1]; id = null; }
    else if ((m = line.match(/^(\w+) \| /))) { id = m[1]; (edits[file] ||= {})[id] = {}; }
    else if (id && (m = line.match(/^(hook|tie|story):\s?(.*)$/))) edits[file][id][m[1]] = m[2].trim();
  }
  let hooks = 0, ties = 0, stories = 0, removed = 0, warned = 0;
  const warn = msg => { console.warn(msg); warned++; };
  for (const [data, byId] of Object.entries(edits)) {
    const D = loadData(data), H = D.hub;
    const out = fs.readFileSync(data, 'utf8').split('\n').map(line => {
      let m;
      if ((m = line.match(/^(\s*)"(\w+)":(\{.*\})(,?)\s*$/)) && D.nodes[m[2]] && byId[m[2]]) {
        const id = m[2], want = byId[id], old = JSON.parse(m[3]), res = {};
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
      if ((m = line.match(/^(\s*)(\{"a":.*\})(,?)\s*$/))) {
        const e = JSON.parse(m[2]), other = e.a === H ? e.b : e.b === H ? e.a : null;
        const want = other && byId[other] && byId[other].tie;
        if (want && want !== e.label) { e.label = want; ties++; return `${m[1]}${JSON.stringify(e)}${m[3]}`; }
      }
      return line;
    });
    for (const k of Object.keys(byId)) if (!D.nodes[k]) warn(`${data} ${k}: no such card, skipped (node hooks-edit.js prune removes its block)`);
    fs.writeFileSync(data, out.join('\n'));
  }
  console.log(`${hooks} hook${hooks === 1 ? '' : 's'}, ${ties} tie${ties === 1 ? '' : 's'}, ${stories} story text${stories === 1 ? '' : 's'} changed, ${removed} stor${removed === 1 ? 'y' : 'ies'} removed${warned ? ` (${warned} warning${warned === 1 ? '' : 's'})` : ''}. Next: node build-static.js && node check.js`);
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
    if ((m = line.match(/^## .*\((data[\w-]*\.js)\)\s*$/))) { file = m[1]; start({ head: true, file, lines: [line] }); continue; }
    if (file && /^-{20,}$/.test(line.trim())) { start({ id: null, file, lines: [line] }); continue; }
    if (file && (m = line.match(/^(\w+) \| /))) { if (!cur || cur.head || cur.id) start({ id: null, file, lines: [] }); cur.id = m[1]; }
    if (!cur) start({ head: true, file: null, lines: [] });
    cur.lines.push(line);
  }
  const data = {}, removed = [];
  const keep = pieces.filter(p => {
    if (p.head || !p.id) return true;
    const D = data[p.file] ||= loadData(p.file);
    if (D.nodes[p.id] && p.id !== D.hub) return true;
    removed.push(`${p.id} (${p.file})`);
    return false;
  });
  if (!removed.length) { console.log('nothing to prune: every block in hooks-edit.txt has a card'); return; }
  fs.writeFileSync(FILE, keep.flatMap(p => p.lines).join(eol));
  console.log(`pruned ${removed.length} block${removed.length === 1 ? '' : 's'}: ${removed.join(', ')}`);
}

const mode = process.argv[2];
if (mode === 'export') exportFile();
else if (mode === 'import') importFile();
else if (mode === 'prune') pruneFile();
else { console.error('Usage: node hooks-edit.js export | import | prune'); process.exit(1); }
