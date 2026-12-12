// Words the site says about itself, in one place, so changing one changes it everywhere.
// Read by the Node tools only (build-static.js writes it into the home page, make-social.js draws it on the share image); the browser never loads this file.
//
// TAGLINE: the line at the top of the home page and on the share image. The word in braces is the figure, shown in the money green, the way a headline marks its {$ amounts}.
// It has two sentences: the first holds the {figure}, the second is the rest. After changing it, run node tools/build-static.js (the home page) and node tools/make-social.js (the share image).
const TAGLINE = 'They get {billions}. You get the bill.';

// The pieces of the TAGLINE: the words before the figure, the figure, the full stop after it, and the second sentence.
function taglineParts(text = TAGLINE) {
  const m = text.match(/^(.*?)\s*\{([^}]+)\}(\S*)\s+(.+)$/);
  if (!m) throw new Error('TAGLINE must look like "They get {billions}. You get the bill."');
  return { before: m[1], figure: m[2], after: m[3], rest: m[4] };
}

// The home page (index.html) is a made-up map, data/tutorial.js, whose cards teach how to read a map (TUTORIAL in people.js). It is built and checked for its shape like a map,
// but it needs no sources, and the digest, the source audit and the hook-editing file skip it. The intro above its hub is INTRO here.
const TUTORIAL = { html: 'index.html', data: 'data/tutorial.js' };
const INTRO = 'Each map follows the money around one powerful person: who paid them, what the payer got, and where a government decision followed. Every claim has a source you can open.';

module.exports = { TAGLINE, taglineParts, TUTORIAL, INTRO };
