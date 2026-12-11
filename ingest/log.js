// The decision log: ingest-log/<map>.txt, one short line per lead the digest has shown, and what the owner decided about it.
//
//   2026-12-14 | fec:4120250123 | Lockheed Martin gave $1.0M to MAGA Inc. | add | needs a contract outcome
//   date       | key            | the lead in one sentence                | decision | a few words of reason
//
// date: when the lead was read. key: a stable id from the official record (fec:<transaction>, lda:<filing>, sec:<accession>, doj:<date>:<name>), so the same record is never listed twice.
// decision: add (propose a card or connection), fold (into a card's details), skip (not worth a place), later (look again; it is listed again next time). A line with no decision yet is not decided.
// added is set by the proposal job (propose.js) when it has put an `add` lead into a pull request.
// Lines starting with # are comments. The digest hides every lead whose key has a decision other than "later" (ingest.js), and check.js rejects a malformed line.
// There is one file per map, named like its data file (data/thiel.js -> ingest-log/thiel.txt), so a branch that touches one map's log does not conflict with another's.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'ingest-log');
const DECISIONS = ['add', 'fold', 'skip', 'later', 'added'];
const KEY = /^(fec|lda|sec|doj):\S+$/;

const fileFor = dataFile => path.join(DIR, path.basename(dataFile, '.js') + '.txt');
const parse = text => text.split(/\r?\n/).map((raw, i) => ({ raw: raw.trim(), line: i + 1 })).filter(l => l.raw && !l.raw.startsWith('#')).map(({ raw, line }) => {
  const [date = '', key = '', lead = '', decision = '', ...reason] = raw.split('|').map(x => x.trim());
  return { line, date, key, lead, decision, reason: reason.join(' | ') };
});
const load = dataFile => (fs.existsSync(fileFor(dataFile)) ? parse(fs.readFileSync(fileFor(dataFile), 'utf8')) : []);
// the keys the digest leaves out: anything decided, except "later"
const decidedKeys = entries => new Set(entries.filter(e => e.decision && e.decision !== 'later').map(e => e.key));
// a line of the log, for the digest to print ready to paste (no decision yet)
const clean = s => String(s).replace(/\s*\|\s*/g, ' / ').replace(/\s+/g, ' ').trim();
const newLine = ({ date, key, summary }) => `${date} | ${key} | ${clean(summary)} | | `;

// the comment lines that open a new map's file
const header = name => `# Decisions on the leads the weekly digest shows for the ${name} map. One line per lead:
# date | key | the lead in one sentence | decision | a few words of reason
# decision: add (propose a card or connection), fold (into a card's details), skip (not worth a place), later (look again; it is listed again next time). The proposal job sets added.
# The digest hides every lead that has a decision other than later. It prints each new lead as a line to paste here. Lines starting with # are comments. See ingest/log.js.
`;

// problems for check.js: a list of messages
function problems(pages) {
  const bad = [];
  for (const page of pages) {
    const f = fileFor(page.data), name = path.relative(path.join(__dirname, '..'), f).replace(/\\/g, '/');
    if (!fs.existsSync(f)) { bad.push(`${name}: missing (every map has a decision log; copy the header from another map's file)`); continue; }
    const seen = new Map();
    for (const e of load(page.data)) {
      const at = `${name}:${e.line}`;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) bad.push(`${at}: the date must look like 2026-12-14`);
      if (!KEY.test(e.key)) bad.push(`${at}: the key "${e.key}" must start with fec:, lda:, sec: or doj: and have no spaces`);
      if (!e.lead) bad.push(`${at}: no lead (the one-sentence summary)`);
      if (e.decision && !DECISIONS.includes(e.decision)) bad.push(`${at}: decision "${e.decision}" must be one of ${DECISIONS.join(', ')} (or empty while undecided)`);
      if (seen.has(e.key)) bad.push(`${at}: ${e.key} is already on line ${seen.get(e.key)}; change that line instead of adding another`);
      seen.set(e.key, e.line);
    }
  }
  return bad;
}

module.exports = { DIR, DECISIONS, KEY, fileFor, parse, load, decidedKeys, newLine, clean, header, problems };
