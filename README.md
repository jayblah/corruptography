# Corruptography

Sourced maps of the money, favors, and relationships around the people ruining our democracy. The aim is to tie people to corruption in politics and government, so money and the influence it buys come first: campaign giving, federal contracts, appointments and lobbying.

Live site: https://jayblah.github.io/corruptography/

## Status

This is a work in progress. It began as a map of Peter Thiel's network. The home page is a landing page that explains how to read a map and lists every map. Each person's map, the Donald Trump map (`data/trump.js`) included, is a page in `maps/`. Cards, figures and connections come from public records (FEC filings, USAspending, court and agency documents) and press reporting. Each person has their own map.

Expect change. Cards are added, merged and removed, badges and groups are renamed, and figures are corrected as better sources turn up. Each card lists its sources, and every dollar figure should cite one. The version in the footer opens a dated log of the content and sources that changed. Report an error from the link on any card.

## Using it

- Hover a card to trace its connections; click it to pin it and read the details. Choosing in the sentence on the main card spotlights the matching cards.
- The filter is a sentence in the first card: "[Person] [was given money] and these 12 people each got [a government contract]". The name is a menu: it switches to another person's map. The first blank holds what the person was given (or gave, on a map about someone who mostly pays): money, foreign money, or being courted through the family, which is the Family group (settlements count as money). The sentence counts the people who match. The second holds a pardon, a dropped case, regulatory relief (a rule eased, an approval, a license or tariff relief), a government post or a contract. Each blank takes one choice, and a card must fit every blank that has one. A choice appears only when the map has a matching card, and the page opens with both blanks on something. The maps cover money, power and corruption only. Set a blank to anything to take its filter off; the search box has its own clear button.
- The first card showing in each group carries the group's name as a tab, filtered or not. Relatives of the main person come first, under a Family tab. Party badges sit in the badge row of each card.
- The address bar mirrors the view, so any view can be shared, for example `#card=Yarvin`, `#filter=fund,gov:contractor` or `#q=greenland`.
- The Corruptograph button on the main card opens one diagram of every card and connection, with money drawn as green lines. On a phone it shows only the map: pinch to zoom, drag to move, and find its key in the help panel behind the `?` button. Shortcuts: `/` search, `?` help and legend, `o` the Corruptograph, `Esc` close. The Options button in the footer sets the theme, text size, compact cards, high contrast, reduced motion, whether details start collapsed, a side panel or a full window, plain figures, colour-blind friendly colours, readable text, hiding photos and remembering your filter, with a button to reset them all; all are saved in the browser.

## Files

- `index.html`, `landing.css`, `landing.js`: the landing page. It teaches how to read a map and lists the maps (the list is written into it by `build-static.js`). An old link with a `#card=` or `#filter=` goes on to the Trump map.
- `data/tutorial.js`: the sample map shown in a frame on the landing page. Everyone in it is made up, and its card text teaches how to read a map. It is not in `people.js`, so the digest, the source audit and the hook-editing file skip it; `build-static.js` builds `maps/tutorial.html` from it (not in the sitemap, marked noindex).
- `tools/map-shell.html`: the master shell of a map. Every map's page in `maps/` is generated from it by `build-static.js` (same shell, each person's data file, description, title and text copy). Open a page in a browser; no build or internet needed. The pages load the files below from the site's root, so keep them together.
- `people.js`: the one list of people with a map (name, hub card, portrait, page, data file). The name menu in the sentence reads it in the browser and `data-loader.js` reads it in Node, so adding a person starts here.
- `data/<id>.js`: the map content for each person (cards, connections, sources, Wikipedia names, summary facts). Edit content here.
- `app.js`: behaviour. Each detail block and filter choice is one entry in `facets.js`, which also names the standard badge it earns; kinds of government reach are in each data file's `govKinds`.
- `styles.css`: look and feel. Light/dark colours are defined once each with `light-dark()`; category text colours are checked for WCAG 2.1 AA contrast.
- `tools/sources-log.js`, `sources-log/`, `tools/source-tiers.js`: the audit trail for sources. `node tools/sources-log.js purge` is a dry run that lists every source below the top three tiers and the cards that would be left with none. Each map has its own file in `sources-log/`, which records every source added, removed or changed on a card, with the date, version, the claim it supports and how it was checked. `node tools/sources-log.js sync` records changes, `check` (run by check.js) fails when the data and the log disagree or a source comes from an aggregator, and `report` rebuilds the owner's private audit. `source-tiers.js` classes every site we cite and lists the aggregators.
- `tools/bump-version.js`: sets the version on every release (the rules for each part are in the script's header). It is also the `?v=` cache-busting suffix on the stylesheet and every script, so browsers never mix new and cached old files.
- Every card has a `hook` (one sentence, shown on the small card and first in the details). A card with a story carries a short `story` paragraph. `check.js` checks their shape.
- `tools/hooks-edit.js`: edit every card's text in one file. `node tools/hooks-edit.js export` writes `notes/hooks-edit.txt` (git-ignored). Each card has its name line, then `HOOK:` (the small card line) and `STORY:` (an optional paragraph in the details). Each map's section starts with its hub's block, which has a `HEADLINE:` line for the sentence under the hub's name (the figure to pick out goes in braces). Edit the text after each label, then `node tools/hooks-edit.js import` puts the changes in the data files. When a card is removed from a map, `node tools/hooks-edit.js prune` removes its block from the file and changes nothing else. A blank `story:` means no story, so write one to add it.
- `facets.js`: the kinds of fact a card can carry (key, label, colour, icon, heading, choice name). `app.js` builds the detail blocks, the badges (four standard ones) and the sentence's choices from it, and `data-loader.js` builds the text-copy field list from it.
- `tools/data-loader.js`: how the Node tools (`check.js`, `check-links.js`, `build-static.js`) read the data files.
- `img/`: portraits of the people on the maps (Wikimedia Commons, freely licensed; credits live in each data file under `portraits`). People without a free photo show initials.
- `tools/build-static.js`: `node tools/build-static.js` writes a plain-text copy of the whole map into every page in `maps/` (inside `<noscript>`) and the list of maps into `index.html` for search engines, social-media crawlers and visitors with JavaScript off. Rerun it after changing a data file; `node tools/check.js` fails if the copy is stale.
- `CHANGELOG.md`: every notable change, by version, in the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format. Versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
- `docs/TRADEMARK-EVIDENCE.md`: a dated record of when the names Corruptography and Corruptograph first appeared in the code and on the live site, with commits, pull requests and deploy times.
- `static/social.png`: the preview image shown when the site is shared. `node tools/make-social.js` redraws it: the name, the tagline (`TAGLINE` in `site.js`, now "They get billions. We get the bill.") and the Corruptograph.
- `static/robots.txt` and `static/sitemap.xml`: let search engines index every map. `node tools/build-static.js` writes the sitemap from the maps and the date of each one's latest update, and `node tools/check.js` fails if it is out of date. Every page also carries a canonical link and structured data (JSON-LD), built from its data file.

## Checks

- `node tools/check.js` validates every data file (every connection points at a real card, no duplicates, nothing orphaned, fields have the right shape, every source is in the sources log and none is an aggregator).
- `tests/smoke.html` loads the real page in a frame and exercises filters, search, pinning, the Corruptograph and the address bar on every map. Open it in a browser; the title becomes PASS or FAIL.
- `node tools/check-links.js` confirms every Wikipedia link still resolves.
- `node tools/make-portrait.js <cardId> "<Commons file>" cx cy zoom` makes a card's portrait from a freely licensed Wikimedia Commons image, after checking its licence.
- `ingest/propose.js`, `.github/workflows/propose.yml`, `tests/propose.js`: the proposal job. For each lead marked `add` in the decision log it pairs a pardon on the Justice Department's list with the person's FEC gifts and opens a draft pull request with a card patch or a new card, a connection and sources. It proposes only when the gifts come from one person and the employer on the filings is confirmed independently (in the card's text, or on a page named by `confirm:<url>` in the log line); when two people share the name, `state:XX` in the log line picks one; memo items are never counted; it writes no story and never merges.
- `ingest-log/<map>.txt` and `ingest/log.js`: the decision log. The weekly digest prints each new lead (a gift, a filing, a pardon) as a line to paste there with a decision (add, fold, skip or later); a lead with a decision is not listed again. `check.js` rejects a malformed line.
- `npm install && node tests/a11y.js` loads the real page in light and dark mode (home, a card pinned, a filter on, the help open) and fails on any script error, Content-Security-Policy violation or axe accessibility violation. `package.json` lists development tooling only; the site itself has no dependencies.
- `node tests/lighthouse.js` audits the site with Lighthouse on a throttled mobile profile and fails if Performance falls below 90, Accessibility below 100, Best Practices below 95 or SEO below 90, or if the page grows past the size limit (`MAX_TRANSFER_KB` in that file). (SEO tops out near 91 because the page's strict policy blocks Lighthouse's own robots.txt fetch; the file exists and is fine.)
- `.github/workflows/checks.yml` runs all of the above on GitHub (pull requests, and weekly with the link check).
- `.github/workflows/pages.yml` publishes the site, but only after every check passes. In the repository settings, Pages must use the source **GitHub Actions**.
- `.github/dependabot.yml` proposes weekly, grouped updates to the pinned GitHub Actions and the development tooling (only releases at least 14 days old). The actions in the workflows are pinned to exact commits.

## Weekly research digest

`.github/workflows/weekly-ingest.yml` runs every Monday (and on demand from the Actions tab) and opens an issue titled "Weekly research digest". `ingest/ingest.js` fills it from official sources for every map: federal contracts (USAspending.gov), political contributions (FEC), Senate lobbying filings, Justice Department clemency grants, insider and large-holder filings (SEC EDGAR), Wikipedia pages on the maps that changed since last week, source links that no longer resolve, and cards with no cited source. It never edits the map: someone reads the issue and makes any change by hand, with a source, in a pull request. Run it yourself with `npm run ingest`. Optional: add a `FEC_API_KEY` repository secret (free from api.data.gov); without one the shared demo key is used. Also optional: a `SEC_CONTACT` secret holding an email address, which the SEC requires in the User-Agent of automated requests. Without it the EDGAR step is skipped.

## Daily reading list

`.github/workflows/daily-leads.yml` runs every day and adds a comment to one open issue labelled `leads`. `ingest/leads.js` reads three sources for new posts: Heather Cox Richardson's newsletter, What the F*** Just Happened Today and the Democracy Defenders Fund newsroom. Each post is listed with the links it cites, marked by the kind of source they point to, and the people on a map that it names. It lists leads to read, not facts, and never edits a map. The first two are aggregators, so the site never cites them: it cites the outlet or record they link.

## Working on it

`main` is protected: change it through a pull request, which must pass the checks (data, browser test, accessibility, Lighthouse) before it can be merged. Merging publishes the site. After editing a data file, run `node tools/build-static.js` and `node tools/check.js`.

## Security

Every page carries a Content-Security-Policy: scripts and styles may come only from the site's own files plus, on a map, the single inline script (allowed by its hash), and nothing may be fetched from elsewhere. `node tools/check.js` verifies that hash, so changing that inline script means updating the hash in the meta tag. Inline `style="…"` attributes are not allowed; set properties from script instead.


## License

All rights reserved. The code is public to read, but it is not open source and no license is granted. See [LICENSE](LICENSE).
