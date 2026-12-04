// The kinds of fact a card can carry (facets). Each one is a badge on the card, a block in the card's details and, if it has a chip, a filter.
// Read by the page (app.js) and by the Node tools (data-loader.js builds TEXT_FIELDS from it), so a plain new kind of fact is one entry here.
//   key             the card field it reads, and the filter id
//   field, label    field: the card field when it is not the key (party); label: badge text, also the label in the text copy of the page
//   desc            the badge's description in the legend
//   color, icon     badge, block and chip styling (icon names are in app.js)
//   head            the heading of the block in the card's details (none: no block); headAlt: [field, heading] swaps the heading for a card with that field
//   chip, chipId    the filter's name; chipId when the filter has an id other than the key
//   badge: false    no badge on the small card (the block in the card's details stays). The map's cards and chips are about money and power; ideology lives in the details.
//   fallback        text for a block whose field is empty; commas: show a comma-separated field as a list
//   textLabel       the label in the plain-text copy of the page (none: not listed there)
// Facets that need code (power, party, views, faith) have their tests in app.js, under FACET_LOGIC.
const FACET_DEFS = [
 { key: 'fund', color: 'green', icon: 'fund', label: 'Money', desc: 'Money', head: 'Money', chip: 'Money', textLabel: 'Money' },
 { key: 'gov', color: 'navy', icon: 'official', label: 'Power', head: 'Power', lead: true },
 { key: 'gop', field: 'partyNote', color: 'red', icon: 'gop', label: 'Republican', desc: 'Republican', head: 'Party', chip: 'Republican', textLabel: 'Party' },
 { key: 'dem', field: 'partyNote', color: 'blue', icon: 'dem', label: 'Democrat', desc: 'Democrat', head: 'Party', chip: 'Democrat' },
 { key: 'views', color: 'gold', icon: 'views', label: 'Views', desc: 'Anti-democracy views', head: 'Views', headAlt: ['anti', 'Anti-Democracy'], fallback: 'Flagged as echoing these views', badge: false, textLabel: 'Views' },
 { key: 'faith', color: 'purple', icon: 'faith', label: 'Christian Nationalism', desc: 'Christian nationalist tie', head: 'Christian Nationalist Association', badge: false, textLabel: 'Christian Nationalism' },
 { key: 'cos', color: 'pink', icon: 'cos', label: 'Companies', desc: 'Companies listed', head: 'Companies / Projects', commas: true, textLabel: 'Companies' },
 { key: 'crypto', color: 'sky', icon: 'crypto', label: 'Crypto', desc: 'Crypto tie', head: 'Crypto', chip: 'Crypto', textLabel: 'Crypto' },
 { key: 'pardon', color: 'orange', icon: 'pardon', label: 'Pardon', desc: 'Pardon or commutation', head: 'Pardon', chip: 'Pardons', textLabel: 'Pardon' },
 { key: 'foreign', color: 'purple', icon: 'abroad', label: 'Foreign Money', desc: 'Money from a foreign government or its funds', head: 'Foreign Money', chip: 'Foreign Money', textLabel: 'Foreign Money' },
 { key: 'dropped', color: 'slate', icon: 'dropped', label: 'Case Dropped', desc: 'Prosecution dropped or investigation closed', head: 'Case Dropped', chip: 'Cases Dropped', textLabel: 'Case Dropped' },
 { key: 'settle', color: 'pink', icon: 'settle', label: 'Settlement', desc: 'Paid Trump or his library fund to settle a suit', head: 'Settlement', chip: 'Settlements', textLabel: 'Settlement' },
 { key: 'probes', color: 'slate', icon: 'official', label: 'Investigations', desc: 'Calls for an investigation', head: 'Calls for Investigation', badge: false, textLabel: 'Calls for Investigation' },
];
if (typeof module !== 'undefined') module.exports = FACET_DEFS;
