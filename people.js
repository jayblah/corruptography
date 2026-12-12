// The people the site has a map for, in the order the name menu lists them. Each entry is one page with its own data file.
// Read by the page (the name menu) and by the Node tools (tools/data-loader.js builds PAGES from it), so a new person is added here once.
// id: short name used in the address; name: shown in the name menu; hub: the card id of that person in their data file; pic: img/<hub>.webp exists (else initials);
// href: the map's page (every map is a page in maps/; the home page, index.html, is the landing page that explains the site and lists them); data: the data file that page loads.
const DIRECTORY = [
 { id: 'trump', name: 'Donald Trump', hub: 'Trump', pic: true, href: './maps/trump.html', data: 'data/trump.js' },
 { id: 'trumpjr', name: 'Donald Trump Jr.', hub: 'TrumpJr', pic: true, href: './maps/trumpjr.html', data: 'data/trumpjr.js' },
 { id: 'erictrump', name: 'Eric Trump', hub: 'EricTrump', pic: true, href: './maps/erictrump.html', data: 'data/erictrump.js' },
 { id: 'thiel', name: 'Peter Thiel', hub: 'T', pic: true, href: './maps/thiel.html', data: 'data/thiel.js' },
 { id: 'kushner', name: 'Jared Kushner', hub: 'Kushner', pic: true, href: './maps/kushner.html', data: 'data/kushner.js' },
 { id: 'lutnick', name: 'Howard Lutnick', hub: 'Lutnick', pic: true, href: './maps/lutnick.html', data: 'data/lutnick.js' },
 { id: 'ellison', name: 'Larry Ellison', hub: 'LarryEllison', pic: true, href: './maps/ellison.html', data: 'data/ellison.js' },
 { id: 'musk', name: 'Elon Musk', hub: 'Musk', pic: true, href: './maps/musk.html', data: 'data/musk.js' },
];
if (typeof module !== 'undefined') module.exports = DIRECTORY;
