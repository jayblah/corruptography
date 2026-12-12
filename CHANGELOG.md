# Changelog

All notable changes to Corruptography are recorded here. The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html). The major version stays 0 until the site is public.

Changes before 0.53.0 were not recorded in this format.

## [Unreleased]

## [0.58.1] - 2026-12-12

### Changed

- The image shown when the site is shared uses a large version of the site's icon (the hub with four evenly spaced coloured dots, with no box around it) beside the name and tagline, in place of the Corruptograph™ diagram.
- The site's icon (the favicon) has its four dots evenly spaced and in the colours of the groups on the cards: money green, government blue, legal favors orange and foreign money lime.

## [0.58.0] - 2026-12-12

### Changed

- The tagline is "They get billions. You get the bill." The share image follows.
- The tutorial's hub text is rewritten as three short paragraphs, and the word "blank" in it has the dashed outline of the sentence's blanks.
- The number of cards that match in the filter's sentence is bold, on every map.
- The tutorial's hub is John Doe, President of Corruptopia. Its text says "fictional" instead of "made up", and its roles are in Title Case.
- The tutorial's cards name their own badge ("This card's badge marks a post or a contract") and draw it, and draw the sample lines, inline in the text, as the key and the legend do. The "Sequence is not cause" sentence is gone from Desmond Pike's card.

## [0.57.1] - 2026-12-12

### Changed

- The intro's sentence under the tagline wraps with the window instead of at a fixed width.

## [0.57.0] - 2026-12-12

### Changed

- The home page is the tutorial: a made-up map (John Doe and a handful of invented people) under a short intro. The hub text teaches the filter, the name menu, the Corruptograph™ button and the search box, and the small cards teach, in order, the groups, badges, the details, arrows, line thickness, dashed and plain lines, and the pills for cards off screen. The text shows the instructions that fit the device (computer or touch), and the names of the parts of the page are in the accent colour.
- The tutorial is first in the name menu, as "John Doe (tutorial)". A new Options choice, "Hide the tutorial in the name menu", removes it.
- A badge on a card names itself at once when the pointer rests on it, instead of after the browser's delay.
- The Corruptograph™ now carries its ™ everywhere it appears, including the text copy of each page and the Options.
- An old link to a card of the Trump map on the home address (#card=...) goes on to the Trump map.

### Removed

- The landing page's list of maps, its how-to text, its "Open the Trump map" button and the sample-map frame. The help panel keeps only the legend.

## [0.56.0] - 2026-12-12

### Added

- A sample map on the landing page, in a frame under the introduction. Everyone in it is made up. It works exactly like a real map, and its hub text and small-card text teach the filter, the Corruptograph, the search box, the badges, the arrows, the dashed and plain lines, the details, and the pills for cards off screen.

## [0.55.2] - 2026-12-12

### Changed

- The word "billions" in the landing page's tagline is in the money green, as on the share image.
- The tagline is one constant, TAGLINE in site.js. The landing page and the share image are built from it.

## [0.55.1] - 2026-12-12

### Changed

- The ? button in the header is a bare mark like the one in the Corruptograph window, with a soft circle on hover.
- The Corruptograph starts with fewer names on a small screen (about five on a phone, up from about 17 on the Trump map), rising to all of them by 3x zoom. A large screen still starts with a quarter.

## [0.55.0] - 2026-12-12

### Added

- A landing page at the home address. It explains how to read a map (the cards, the filter, connections, details and sources, the Corruptograph, and how the maps use the word corruption) and lists every map with its portrait and headline.
- A landing-page accessibility check in the test suite, and the landing page in the Lighthouse audit.

### Changed

- The Trump map moved from the home address to maps/trump.html, like every other map. Old links with a #card= or #filter= part go on to it, and the old trump.html address still redirects.
- The help panel (the ? button) now holds only the legend. A link in it leads to the landing page.
- A map's page is built from tools/map-shell.html instead of index.html.

## [0.54.1] - 2026-12-12

### Changed

- Commit ids changed when an email address was removed from the commit metadata. The trademark evidence file now lists the new ids and the old ones. Dates, contents, pull request numbers and tag names are unchanged.

## [0.54.0] - 2026-12-12

### Changed

- The page itself now scrolls, not an inner box. On a phone, pull down to refresh works and the browser's address bar folds away. The header and badge key stay at the top and the footer at the bottom, and the off-screen pill strips and the Back to top button sit between them.
- A window over the page (a card, the help, the Corruptograph) holds the page still behind it.

## [0.53.5] - 2026-12-12

### Fixed

- On a touch screen, holding a second card while another is held now keeps the second card's off-screen pills and lines after the finger lifts. They used to appear and then vanish.
- A tap on an off-screen pill straight after a hold is no longer swallowed, and a long press on a pill no longer opens the browser menu.

### Added

- A touch test (tests/touch.js) that sends real touch events: hold, hold another card, swipe, tap elsewhere, swipe along the strip and tap a pill.

## [0.53.4] - 2026-12-11

### Added

- Git tags for versions 0.53.0 to 0.53.3, and compare links at the foot of this file.

## [0.53.3] - 2026-12-11

### Changed

- The trademark sign beside the title is larger on a phone.
- Foreign Money sits next to Money in the badge key and on cards.

### Fixed

- On a touch screen, the pills for off-screen connections stay while you scroll, and clear only on a tap elsewhere.
- Tapping an off-screen pill opens that person's card instead of the card behind it.

## [0.53.2] - 2026-12-11

### Changed

- Removed outlet and source names from the Musk, Eric Trump, Lutnick and Ellison hub headlines, Melania Trump's hook and one hook on the Thiel map. The sources stay in the details.
- The Trump hub headline now says the figure counts only the money visible in public records.

### Fixed

- A typo in the Trump hub headline.

## [0.53.1] - 2026-12-11

### Added

- An all-rights-reserved LICENSE and a License section in the README. The repository is public to read but is not open source.

## [0.53.0] - 2026-12-11

### Changed

- Version numbers are now plain MAJOR.MINOR.PATCH (0.53.0, 0.53.1) with no zero padding, as Semantic Versioning requires. A patch adds one; a minor resets the patch to 0.
- This changelog is now a tracked file in the repository, in the Keep a Changelog format.

[Unreleased]: https://github.com/jayblah/corruptography/compare/v0.58.1...HEAD
[0.58.1]: https://github.com/jayblah/corruptography/compare/v0.58.0...v0.58.1
[0.58.0]: https://github.com/jayblah/corruptography/compare/v0.57.1...v0.58.0
[0.57.1]: https://github.com/jayblah/corruptography/compare/v0.57.0...v0.57.1
[0.57.0]: https://github.com/jayblah/corruptography/compare/v0.56.0...v0.57.0
[0.56.0]: https://github.com/jayblah/corruptography/compare/v0.55.2...v0.56.0
[0.55.2]: https://github.com/jayblah/corruptography/compare/v0.55.1...v0.55.2
[0.55.1]: https://github.com/jayblah/corruptography/compare/v0.55.0...v0.55.1
[0.55.0]: https://github.com/jayblah/corruptography/compare/v0.54.1...v0.55.0
[0.54.1]: https://github.com/jayblah/corruptography/compare/v0.54.0...v0.54.1
[0.54.0]: https://github.com/jayblah/corruptography/compare/v0.53.5...v0.54.0
[0.53.5]: https://github.com/jayblah/corruptography/compare/v0.53.4...v0.53.5
[0.53.4]: https://github.com/jayblah/corruptography/compare/v0.53.3...v0.53.4
[0.53.3]: https://github.com/jayblah/corruptography/compare/v0.53.2...v0.53.3
[0.53.2]: https://github.com/jayblah/corruptography/compare/v0.53.1...v0.53.2
[0.53.1]: https://github.com/jayblah/corruptography/compare/v0.53.0...v0.53.1
[0.53.0]: https://github.com/jayblah/corruptography/releases/tag/v0.53.0
