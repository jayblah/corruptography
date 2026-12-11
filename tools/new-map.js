// Starts a new person's map.
//   node tools/new-map.js <id> "<Full Name>" <HubCardId> <Wikipedia address> ["<Short name>"]
//   e.g. node tools/new-map.js lutnick "Howard Lutnick" Lutnick https://en.wikipedia.org/wiki/Howard_Lutnick Lutnick
// It writes data/<id>.js with the hub card and every required field, adds the person to people.js (the one list every tool reads),
// rebuilds the generated pages and the sitemap, and records the hub's Wikipedia source in sources-log/.
// Then run `node tools/hooks-edit.js add` so the new cards appear in the owner's hooks file.
// What is left to do: write the cards and connections, the description and page title, the groups, the ingest block, and a portrait if a free photo exists.
// The page, the deploy list, the sitemap, the name menu, the checks, the smoke and accessibility tests and the weekly digest all read people.js, so nothing else needs editing.
const fs = require('fs');
const path = require('path');
const { eolOf } = require('./data-loader');
const { execFileSync } = require('child_process');

process.chdir(path.resolve(__dirname, '..'));
const [id, name, hub, wiki, short] = process.argv.slice(2);
if (!id || !name || !hub || !wiki) { console.error('Usage: node tools/new-map.js <id> "<Full Name>" <HubCardId> <Wikipedia address> ["<Short name>"]'); process.exit(1); }
if (!/^[a-z][a-z0-9]*$/.test(id)) { console.error('The id is lowercase letters and digits, such as lutnick.'); process.exit(1); }
if (!/^[A-Za-z][A-Za-z0-9]*$/.test(hub)) { console.error('The hub card id is letters and digits, such as Lutnick.'); process.exit(1); }
if (!/^https:\/\/en\.wikipedia\.org\/wiki\//.test(wiki)) { console.error('Give the English Wikipedia address of the person.'); process.exit(1); }

const dataFile = `data/${id}.js`, page = `maps/${id}.html`;
if (fs.existsSync(dataFile) || fs.existsSync(page)) { console.error(`${dataFile} or ${page} already exists.`); process.exit(1); }
const DIRECTORY = require('../people');
if (DIRECTORY.some(p => p.id === id || p.hub === hub && p.data === dataFile)) { console.error(`people.js already lists ${id}.`); process.exit(1); }

const today = new Date().toISOString().slice(0, 10);
const words = name.replace(/\b(Jr\.|Sr\.|III|II)\b/g, '').trim().split(/\s+/), last = words[words.length - 1], first = words[0];
const q = s => JSON.stringify(s);
const shortName = short || last;

const body = `// ${name}'s map. The shape of this file is described in notes/BLUEPRINT.md, section 3.
const DATA={
 repo:"https://github.com/jayblah/corruptography",
 hubShort:${q(shortName)},
 possessive:"their", // his, her or their: "was courted through their family" (the sentence in the hub card)
 pageTitle:${q(`${name} Corruption Map`)}, // edit: the page title and the title shown when the page is shared; put the keywords first
 hub:${q(hub)},
 people:[], // names of people the text mentions who have no card here: set in bold, as card names are
 ingest:{ // whom the weekly digest looks up (ingest/ingest.js); add each person you add to the map
  donors:[{name:${q(`${last}, ${first}`)}}],
  lobbying:[]
 },
 description:${q(`Sourced map of ${name}'s money, power and conflicts of interest, each with dates and sources.`)}, // edit
 updates:[
 {"date":${q(today)},"items":[${q(`Started the ${name} map`)}]}
 ],
 edgeTypes:[["fam","Family"],["deal","Deals"],["gov","Government decisions"]], // how connections to the hub are grouped; edit to suit the map
 sections:[["fam"],["gov"],["money"]],
 govKinds:[
 {"key":"official","pill":"Government","menu":"Power","reach":"Government"},
 {"key":"contractor","pill":"Contracts","reach":"Contracts"}
 ],
 cats:{"fam":"Family","gov":"Government","money":"Money","center":${q(name)}},
 nodes:{
  ${q(hub)}:{"name":${q(name)},"cat":"center","sub":[],"wiki":${q(wiki)},"sources":[{"l":${q(`Wikipedia: ${name}`)},"u":${q(wiki)},"s":"ok"}]}
 },
 edges:[
 ],
 portraits:{
 },
 ent:{
 }
};

// Fill the defaults the slim records leave out, so the page sees complete nodes.
for (const [id, n] of Object.entries(DATA.nodes)) { n.id = id; n.sub ||= []; }
`;
fs.writeFileSync(dataFile, body);
const declog = require('../ingest/log.js'); // the map's decision log, where the leads the weekly digest shows are decided
fs.mkdirSync(declog.DIR, { recursive: true });
fs.writeFileSync(declog.fileFor(dataFile), declog.header(short || name));

// the person list (people.js may use either kind of line ending)
let people = fs.readFileSync('people.js', 'utf8');
const eol = eolOf(people);
const entry = ` { id: ${q(id).replace(/"/g, "'")}, name: ${q(name).replace(/"/g, "'")}, hub: ${q(hub).replace(/"/g, "'")}, pic: false, href: './${page}', data: '${dataFile}' },${eol}`;
const closing = new RegExp(`${eol}\];${eol}`);
if (!closing.test(people)) { fs.unlinkSync(dataFile); console.error('Could not find the end of the list in people.js; nothing was changed.'); process.exit(1); }
people = people.replace(closing, `${eol}${entry}];${eol}`);
fs.writeFileSync('people.js', people);
if (!fs.readFileSync('people.js', 'utf8').includes(`data: '${dataFile}'`)) { console.error('people.js was not updated.'); process.exit(1); }

const run = (cmd, args) => execFileSync(process.execPath, [cmd, ...args], { stdio: 'inherit' });
run('build-static.js', []);
run('sources-log.js', ['sync', '--claim', `The hub's Wikipedia page, a pointer only`, '--verified', `Scaffolded by new-map.js; open the page and the facts' own sources before adding cards`]);
console.log(`
Started the ${name} map: ${dataFile}, ${page} and an entry in people.js.
Next:
  1. Write the cards and connections in ${dataFile} (rules: CLAUDE.md section 1; each source goes in sources-log/ with node tools/sources-log.js sync).
  2. Edit the page title, description, groups (cats, sections), connection types (edgeTypes) and the ingest block.
  3. Add a portrait only if a free photo exists (notes/BLUEPRINT.md section 9).
  4. node tools/bump-version.js minor, node tools/build-static.js, node tools/check.js, then the smoke test (tests/smoke.html?p=${id}; it needs a few cards with connections) and tests/a11y.js.
  5. Add the map to the README only if it needs a mention; the file lists name no maps.`);
