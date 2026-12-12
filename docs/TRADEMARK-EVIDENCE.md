# Evidence of first use: Corruptography and Corruptograph

This file records when the names Corruptography and Corruptograph first appeared in the project and on the live site. It is a dated record, not legal advice and not a registration. Keep it current and keep the repository's history intact.

Compiled 2026-12-07 from the GitHub repository `jayblah/corruptography` and its GitHub Actions log.

## The marks

| Mark | Used for | Where it appears |
|---|---|---|
| Corruptography™ | The site: sourced maps of the money, power and relationships around powerful people | The page header, every page title, the share image (where the icon stands in for the "a") |
| Corruptograph™ | The site's whole-map view of every card and link, a dot-and-line chart | The button on each map's first card, the chart's title, the help panel |

Live site: https://jayblah.github.io/corruptography/ (GitHub Pages, public). The repository is public: https://github.com/jayblah/corruptography

## Dates of first use

Times are UTC. GitHub's own timestamps (pull requests and Actions runs) are the stronger evidence, because they are set by GitHub's servers. A commit's author date can be edited by whoever makes it.

| Event | Date and time | Evidence |
|---|---|---|
| Repository created | 2026-11-11 16:18 | GitHub repository record |
| First commit | 2026-11-11 16:18 (10:18 CST) | commit `32fe94f6d96532c363bbf825a88565ca95ea90ee` |
| Site first published (GitHub Pages deploy, under an earlier name) | 2026-11-12 01:50 | "Deploy site" run for "Merge modernize: v1.48", success |
| **Corruptography™ first appears in the code** | 2026-11-14 14:50 | commit `da7420a9a1a438b4229de15a4334ffb83f719a4b`, "site renamed Corruptography(TM)", merged in pull request #36 at 14:52 |
| **Corruptography™ first live on the site** | 2026-11-14 14:57 | First successful "Deploy site" run after that merge, run for pull request #37. The run for #36 itself failed. |
| **Corruptograph first appears in the code** | 2026-12-07 04:23 (committed 2026-12-06 22:23 CST) | commit `ae8cfa534c51b91cfa5a72535a6f506f822f71dc`, "Rename the Network to the Corruptograph", pull request #242 |
| **Corruptograph first live on the site** | 2026-12-07 04:25 | "Deploy site" run for pull request #242, success |
| **Corruptograph™ (with the mark) first appears** | 2026-12-08 02:19 | commit `4edf96439d9b029b8086905b080fc4965b511ffe`, pull request #257, merged 02:21 |
| **Corruptograph™ first live on the site** | 2026-12-08 02:21 | "Deploy site" run for pull request #257, success |

The visible feature that became the Corruptograph existed earlier under a plain name (the Network graph). The name Corruptograph dates from 2026-12-07.

## The icon

The Corruptograph icon is a small drawing of three dots joined by lines: one dot above two, with a line from the top dot to each of the others and a line between those two. It marks the Corruptograph button and, from the share image onward, stands in for the letter "a" in the name Corruptography™ (tilted a little to the left).

| Event | Date and time | Evidence |
|---|---|---|
| Icon first appears in the code | 2026-12-02 22:14 CST (2026-12-03 04:14 UTC) | commit `40cc5478612df13f339f4205e47bd781dd2276f2`, "add an overview of the whole network (every card as a dot, every link as a line)", author Jay R. |
| Icon on the Corruptograph button of each hub card | 2026-12-05 22:25 CST (2026-12-06 04:25 UTC) | commit `9912e0bffd3ae568ca6c88cfd0318723d575845b` |
| Icon used as the "a" in the name Corruptography™ (the share image) | 2026-12-11 04:35 UTC (merged 04:33) | "Deploy site" run for pull request #311, success |
| Icon used as the "a" in the name Corruptography™ in the site's header | 2026-12-11 04:46 UTC (merged 04:44) | "Deploy site" run for pull request #312, success |

Origin: the repository records no outside icon library, licence or credit for this drawing, and no source for it is recorded. The owner should confirm that it was drawn for this project (or name its source, and whether that source's licence needs a notice). This is a record of dates and provenance, not legal advice. Before filing for a mark that includes the icon, include the icon in the trademark search: three-dot network symbols are common.

## How to check it

From a clone of the repository:

- `git log --reverse --format='%H %cI %s' | head -1` shows the first commit.
- `git log --reverse -S'Corruptography™' --format='%H %cI %s' | head -1` shows the first commit with the mark on the site's name.
- `git log --reverse -G'Corruptograph([^y]|$)' --format='%H %cI %s' | head -1` shows the first commit with the word Corruptograph. The pattern skips Corruptography, which contains the same letters.
- `gh run list --workflow "Deploy site"` lists the deploys. `gh api repos/jayblah/corruptography/actions/workflows/415374649/runs?head_sha=<commit>` shows one deploy with its timestamp.

## Gaps and to do

- The Internet Archive (Wayback Machine) has no capture of the site as of 2026-12-07. Request one at https://web.archive.org/save for the home page and each map, and add the capture links below. A capture is dated by a third party, which makes it the best proof of how the mark looked on a given day.
- Keep dated screenshots of the page with the marks on them, and any press, posts or messages that mention either name.
- Search the USPTO trademark database (https://tmsearch.uspto.gov) for Corruptography, Corruptograph and the near spellings Cryptography and Cryptograph before relying on these dates or filing. A web search on 2026-12-07 found no trademark record for either name, and one registered mark, CRYPTOGRAPH (serial 88359566, music and digital media), one letter from Corruptograph.
- The version number still starts with 0 because the site has not been announced yet. Use in commerce means use the public can see. The deploys above are public on GitHub Pages, but note the date the site is first announced or shared, and add it here.
- This file records dates only, with no personal details.

## Wayback captures

(none yet)

## History rewrite on 2026-12-12

An email address was removed from the commit metadata, which changed every commit id. Commit dates, contents, messages, pull request numbers and tag names did not change. The commit ids in this file were replaced with the new ones. The old ones, for the commits named above, were:

| Old id (first 10) | New id (first 10) |
|---|---|
| `aa0730a4b1` | `32fe94f6d9` |
| `4dbfd1a3a7` | `da7420a9a1` |
| `0240f7007a` | `ae8cfa534c` |
| `a30d3ea52f` | `4edf96439d` |
| `1021916f5d` | `40cc547861` |
| `68c869a255` | `9912e0bffd` |
