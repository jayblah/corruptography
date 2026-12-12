// Words the site says about itself, in one place, so changing one changes it everywhere.
// Read by the Node tools only (build-static.js writes it into the landing page, make-social.js draws it on the share image); the browser never loads this file.
//
// TAGLINE: the line at the top of the landing page and on the share image. The word in braces is the figure, shown in the money green, the way a headline marks its {$ amounts}.
// It has two sentences: the first holds the {figure}, the second is the rest. After changing it, run node tools/build-static.js (the landing page) and node tools/make-social.js (the share image).
const TAGLINE = 'They get {billions}. We get the bill.';

// The pieces of the TAGLINE: the words before the figure, the figure, the full stop after it, and the second sentence.
function taglineParts(text = TAGLINE) {
  const m = text.match(/^(.*?)\s*\{([^}]+)\}(\S*)\s+(.+)$/);
  if (!m) throw new Error('TAGLINE must look like "They get {billions}. We get the bill."');
  return { before: m[1], figure: m[2], after: m[3], rest: m[4] };
}

module.exports = { TAGLINE, taglineParts };
