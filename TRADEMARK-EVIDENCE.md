# Evidence of first use: Corruptography and Corruptograph

This file records when the names Corruptography and Corruptograph first appeared in the project and on the live site. It is a dated record, not legal advice and not a registration. Keep it current and keep the repository's history intact.

Compiled 2026-12-07 from the GitHub repository `jayblah/corruptography` and its GitHub Actions log.

## The marks

| Mark | Used for | Where it appears |
|---|---|---|
| Corruptography™ | The site: sourced maps of the money, power and relationships around powerful people | The page header, every page title, the share image |
| Corruptograph™ | The site's whole-map view of every card and link, a dot-and-line chart | The button on each map's first card, the chart's title, the help panel |

Live site: https://jayblah.github.io/corruptography/ (GitHub Pages, public). The repository is public: https://github.com/jayblah/corruptography

## Dates of first use

Times are UTC. GitHub's own timestamps (pull requests and Actions runs) are the stronger evidence, because they are set by GitHub's servers. A commit's author date can be edited by whoever makes it.

| Event | Date and time | Evidence |
|---|---|---|
| Repository created | 2026-11-11 16:18 | GitHub repository record |
| First commit | 2026-11-11 16:18 (10:18 CST) | commit `aa0730a4b1119df8155fa3e87fae29627a388d6d` |
| Site first published (GitHub Pages deploy, under an earlier name) | 2026-11-12 01:50 | "Deploy site" run for "Merge modernize: v1.48", success |
| **Corruptography™ first appears in the code** | 2026-11-14 14:50 | commit `4dbfd1a3a77277bf124a0ab57fa8958d3a7e2a82`, "site renamed Corruptography(TM)", merged in pull request #36 at 14:52 |
| **Corruptography™ first live on the site** | 2026-11-14 14:57 | First successful "Deploy site" run after that merge, run for pull request #37. The run for #36 itself failed. |
| **Corruptograph first appears in the code** | 2026-12-07 04:23 (committed 2026-12-06 22:23 CST) | commit `0240f7007a429c936f09044c3164adf0edb73eb3`, "Rename the Network to the Corruptograph", pull request #242 |
| **Corruptograph first live on the site** | 2026-12-07 04:25 | "Deploy site" run for pull request #242, success |
| **Corruptograph™ (with the mark) first appears** | 2026-12-08 02:19 | commit `a30d3ea52f744770a8160d761a5b053f4445a8e5`, pull request #257, merged 02:21 |
| **Corruptograph™ first live on the site** | 2026-12-08 02:21 | "Deploy site" run for pull request #257, success |

The visible feature that became the Corruptograph existed earlier under a plain name (the Network graph). The name Corruptograph dates from 2026-12-07.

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
