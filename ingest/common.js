// What the weekly digest (ingest.js) and the daily reading list (leads.js) share: the name the project gives itself on the web, and a fetch that wears it.
const UA = 'corruptography-research/1.0 (+https://github.com/jayblah/corruptography)';
const get = async (url, opts = {}) => fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(25000) });
module.exports = { UA, get };
