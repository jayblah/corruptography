// The kinds of fact a card can carry (facets). Each one is a badge on the card, a block in the card's details and, if it has a `choice`, a choice in the sentence.
// Read by the page (app.js) and by the Node tools (tools/data-loader.js builds TEXT_FIELDS from it), so a plain new kind of fact is one entry here.
//   key             the card field it reads, and the filter id
//   field, label    field: the card field when it is not the key (party); label: badge text, also the label in the text copy of the page
//   plural          the badge's name in the legend, which lists kinds and not one card's badge (default: label)
//   desc            the badge's description in the legend
//   color, icon     badge and block styling (icon names are in app.js)
//   head            the heading of the block in the card's details (none: no block)
//   choice, choiceId  the name of its choice in the sentence's blanks; choiceId when the choice has an id other than the key (Settlement has none: the Money choice matches it)
//   badge: false    no badge on the small card (the block in the card's details stays). Party and Companies are details only, and so are Calls for Investigation.
//   textLabel       the label in the plain-text copy of the page (none: not listed there)
//   detailRank      where its block goes in a card's details: 1, 2, 3 come first, in that order, and every kind without one follows in the order of this list
// Facets that need code (power, party) have their tests in app.js, under FACET_LOGIC.
const FACET_DEFS = [
 { key: 'fund', detailRank: 2, color: 'green', icon: 'fund', label: 'Money', desc: 'Money', head: 'Money', choice: 'Money', textLabel: 'Money' },
 { key: 'gov', color: 'blue', icon: 'official', label: 'Power', head: 'Power', lead: true },
 { key: 'gop', field: 'partyNote', color: 'red', icon: 'gop', label: 'Republican', badge: false, head: 'Party', textLabel: 'Party' },
 { key: 'dem', field: 'partyNote', color: 'blue', icon: 'dem', label: 'Democrat', badge: false, head: 'Party' },
 { key: 'cos', detailRank: 1, color: 'mute', icon: 'cos', label: 'Companies', badge: false, head: 'Companies / Projects', commas: true, textLabel: 'Companies' },
 { key: 'pardon', color: 'orange', icon: 'pardon', label: 'Pardon', plural: 'Pardons', desc: 'Pardon or commutation', head: 'Pardon', choice: 'Pardons', textLabel: 'Pardon' },
 { key: 'foreign', detailRank: 3, color: 'lime', icon: 'abroad', label: 'Foreign Money', desc: 'Money from a foreign government or its funds', head: 'Foreign Money', choice: 'Foreign Money', textLabel: 'Foreign Money' },
 { key: 'dropped', color: 'orange', icon: 'dropped', label: 'Case Dropped', plural: 'Cases Dropped', desc: 'Prosecution dropped or investigation closed', head: 'Case Dropped', choice: 'Cases Dropped', textLabel: 'Case Dropped' },
 { key: 'relief', color: 'blue', icon: 'relief', label: 'Regulatory Relief', desc: 'A rule eased, an approval, a license or tariff relief', head: 'Regulatory Relief', choice: 'Regulatory Relief', textLabel: 'Regulatory Relief' },
 { key: 'settle', color: 'green', icon: 'settle', label: 'Settlement', plural: 'Settlements', desc: 'Paid Trump or his library fund to settle a suit', head: 'Settlement', textLabel: 'Settlement' },
 { key: 'probes', color: 'mute', icon: 'official', label: 'Investigations', desc: 'Calls for an investigation', head: 'Calls for Investigation', badge: false, textLabel: 'Calls for Investigation' },
];
if (typeof module !== 'undefined') module.exports = FACET_DEFS;
