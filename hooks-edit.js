// Edit every card's one-line hook in one text file, then pull your edits into the data files.
//   node hooks-edit.js export          writes hooks-edit.txt (git-ignored) from the data files; it will not overwrite an existing file (add --force to)
//   node hooks-edit.js import          reads hooks-edit.txt and replaces the hook of every card whose line differs from the data file
// The file holds, for each card, an "id | name" line and the hook on the line under it. Edit the hook lines. Leave the "id | name" lines alone.
// Run `node build-static.js` and `node check.js` after an import.
const fs = require('fs');
const { loadData, PAGES } = require('./data-loader');

const FILE = 'hooks-edit.txt';

function exportFile() {
  if (fs.existsSync(FILE) && !process.argv.includes('--force')) { console.error(`${FILE} already exists. Edit it, or run with --force to rebuild it from the data files (that discards edits not yet imported).`); process.exit(1); }
  const out = [
    '# Hooks. Edit the line under each card. Leave the "id | name" lines alone. When you are done, tell Claude or run: node hooks-edit.js import',
    '',
  ];
  for (const page of PAGES) {
    const D = loadData(page.data);
    out.push(`## ${D.nodes[D.hub].name} (${page.data})`, '');
    for (const n of Object.values(D.nodes)) {
      if (n.id === D.hub) continue;
      out.push(`${n.id} | ${n.name}${n.sub && n.sub.length ? ' | ' + n.sub.join(' · ') : ''}`, n.hook || '', '');
    }
  }
  fs.writeFileSync(FILE, out.join('\n'));
  console.log(`wrote ${FILE}`);
}

function importFile() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const lines = fs.readFileSync(FILE, 'utf8').split(/\r?\n/);
  const edits = {}; // data file -> { id: hook }
  let file = null, id = null, warned = 0;
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if (line.startsWith('#') && !line.startsWith('##')) continue;
    if ((m = line.match(/^## .*\((data[\w-]*\.js)\)$/))) { file = m[1]; id = null; }
    else if (!id && (m = line.match(/^(\w+) \| /))) id = m[1];
    else if (id && line) { (edits[file] ||= {})[id] = line; id = null; }
  }
  let changed = 0;
  for (const [data, byId] of Object.entries(edits)) {
    const D = loadData(data);
    const out = fs.readFileSync(data, 'utf8').split('\n').map(line => {
      const m = line.match(/^(\s*)"(\w+)":(\{.*\})(,?)\s*$/);
      if (!m || !byId[m[2]] || !D.nodes[m[2]]) return line;
      const n = JSON.parse(m[3]), hook = byId[m[2]];
      if (n.hook === hook) return line;
      if (!/[.!?"]$/.test(hook)) { console.warn(`${data} ${m[2]}: applied, but the hook does not end with a full stop`); warned++; }
      if (/[–—]/.test(hook)) { console.warn(`${data} ${m[2]}: applied, but the hook has a dash`); warned++; }
      n.hook = hook; changed++;
      return `${m[1]}"${m[2]}":${JSON.stringify(n)}${m[4]}`;
    });
    for (const k of Object.keys(byId)) if (!D.nodes[k]) console.warn(`${data} ${k}: no such card, skipped`);
    fs.writeFileSync(data, out.join('\n'));
  }
  console.log(`${changed} hook${changed === 1 ? '' : 's'} replaced${warned ? ` (${warned} warning${warned === 1 ? '' : 's'})` : ''}. Next: node build-static.js && node check.js`);
}

const mode = process.argv[2];
if (mode === 'export') exportFile();
else if (mode === 'import') importFile();
else { console.error('Usage: node hooks-edit.js export | import'); process.exit(1); }
