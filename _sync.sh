#!/bin/bash
# usage: _sync.sh <branch> <version>
# Merges origin/main into the branch, resolves the generated pages by rebuilding, refuses to commit with conflict markers, pushes.
set -u
B="$1"; V="$2"
cd /c/Development/corruptography
git fetch -q origin
git checkout -q "$B" || exit 1
git merge origin/main --no-edit 2>&1 | grep -E "CONFLICT|Merge made|Already"
CONF=$(git diff --name-only --diff-filter=U)
for f in $CONF; do
  case "$f" in
    *.html) git checkout --ours "$f" ;;
    *) echo "REAL CONFLICT in $f"; exit 2 ;;
  esac
done
node bump-version.js "$V" >/dev/null 2>&1
node build-static.js >/dev/null
if grep -l "^<<<<<<<\|^>>>>>>>" *.html *.js 2>/dev/null; then echo "MARKERS FOUND"; exit 3; fi
node check.js 2>&1 | tail -6
git add -A
git commit -q -m "Sync with main (generated pages rebuilt)" 2>/dev/null
git push -q 2>&1 | tail -1
git log -1 --format=%h
