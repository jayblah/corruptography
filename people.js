// The people the site has a map for, in the order the picker lists them. Each entry is one page with its own data file.
// id: short name used in the address; name: shown in the picker; hub: the card id of that person in their data file; pic: img/<hub>.webp exists (else initials); href: the page.
const DIRECTORY = [
 { id: 'trump', name: 'Donald Trump', hub: 'Trump', pic: true, href: './' },
 { id: 'thiel', name: 'Peter Thiel', hub: 'T', pic: true, href: './thiel.html' },
];
