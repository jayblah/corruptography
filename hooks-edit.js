// Edit every card's one-line hook in a plain text file, then put your versions back into the data files.
//   node hooks-edit.js export   writes hooks-edit.txt (git-ignored): every card, its current hook, and an empty "yours:" line
//   node hooks-edit.js import   reads hooks-edit.txt and replaces the hook of every card whose "yours:" line has text
// A hook is one complete sentence of at most 170 characters, with no semicolon (check.js enforces the same).
// Run `node build-static.js` and `node check.js` after an import.
const fs = require('fs');
const { loadData, PAGES } = require('./data-loader');

const FILE = 'hooks-edit.txt';
const MAX = 170;
const problem = t => !t ? 'empty' : !/[.!?"]$/.test(t) ? 'does not end with a full stop' : /;/.test(t) ? 'has a semicolon' : t.length > MAX ? `is ${t.length} characters (limit ${MAX})` : /[–—]/.test(t) ? 'has a dash' : '';

function exportFile() {
  const out = [
    '# Hooks. Write your version on the "yours:" line under any card you want to change. Leave it empty to keep the current hook.',
    `# One complete sentence, at most ${MAX} characters, no semicolon. Then run: node hooks-edit.js import`,
    '',
  ];
  for (const page of PAGES) {
    const D = loadData(page.data);
    out.push(`## ${D.nodes[D.hub].name} (${page.data})`, '');
    for (const n of Object.values(D.nodes)) {
      if (n.id === D.hub) continue;
      out.push(`${n.id} | ${n.name}${n.sub && n.sub.length ? ' | ' + n.sub.join(' · ') : ''}`, `now: ${n.hook || ''}`, 'yours:', '');
    }
  }
  fs.writeFileSync(FILE, out.join('\n'));
  console.log(`wrote ${FILE}`);
}

function importFile() {
  if (!fs.existsSync(FILE)) { console.error(`no ${FILE}; run: node hooks-edit.js export`); process.exit(1); }
  const lines = fs.readFileSync(FILE, 'utf8').split(/\r?\n/);
  const edits = {}; // data file -> { id: hook }
  let file = null, id = null, bad = 0;
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if ((m = line.match(/^## .*\((data[\w-]*\.js)\)$/))) { file = m[1]; id = null; }
    else if ((m = line.match(/^(\w+) \| /))) id = m[1];
    else if (id && /^yours:/.test(line)) {
      const text = line.replace(/^yours:\s*/, '').trim();
      if (!text) continue;
      const why = problem(text);
      if (why) { console.error(`${file} ${id}: not applied, the hook ${why}`); bad++; continue; }
      (edits[file] ||= {})[id] = text;
    }
  }
  let changed = 0;
  for (const [data, byId] of Object.entries(edits)) {
    const D = loadData(data);
    const out = fs.readFileSync(data, 'utf8').split('\n').map(line => {
      const m = line.match(/^(\s*)"(\w+)":(\{.*\})(,?)\s*$/);
      if (!m || !byId[m[2]] || !D.nodes[m[2]]) return line;
      const n = JSON.parse(m[3]);
      if (n.hook === byId[m[2]]) return line;
      n.hook = byId[m[2]]; changed++;
      return `${m[1]}"${m[2]}":${JSON.stringify(n)}${m[4]}`;
    });
    for (const id of Object.keys(byId)) if (!D.nodes[id]) { console.error(`${data} ${id}: no such card`); bad++; }
    fs.writeFileSync(data, out.join('\n'));
  }
  console.log(`${changed} hook${changed === 1 ? '' : 's'} replaced${bad ? `, ${bad} not applied` : ''}. Next: node build-static.js && node check.js`);
}

const mode = process.argv[2];
if (mode === 'export') exportFile();
else if (mode === 'import') importFile();
else { console.error('Usage: node hooks-edit.js export | import'); process.exit(1); }
