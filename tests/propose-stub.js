// Loaded with node --require by tests/propose.js: a fake network for the proposal job, so a test makes no real request and knows every answer.
// People here are invented, except the shape of the records (the names are not anyone on a map).
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), body: null });
const fec = (id, date, amount, committee, over = {}) => ({ sub_id: id, contribution_receipt_date: date, contribution_receipt_amount: amount, committee: { name: committee }, committee_id: 'C' + id.slice(-8), memo_code: null, ...over });
const person = (name, city, state, zip, employer) => ({ contributor_name: name, contributor_city: city, contributor_state: state, contributor_zip: zip, contributor_employer: employer, contributor_occupation: 'ENTREPRENEUR' });

const CLEMENCY = `<main>
<h3>March 27, 2025 - 6 Pardons</h3><table><tr><td><a>Quentin Zebra Testperson</a></td></tr><tr><td>Trevor Milton</td></tr></table>
<h3>June 1, 2026 - 1 Pardon</h3><table><tr><td>Ada Lovelace Fakeman</td></tr><tr><td>Sam Twin</td></tr></table>
<h3>July 2, 2026 - 2 Pardons</h3><table><tr><td>Dana Dual</td></tr><tr><td>Rita Nobody&nbsp;</td></tr><tr><td>Bo Plain, fka Bo Smith</td></tr></table></main>`;

global.fetch = async (url, opts) => {
  url = String(url);
  if (url.includes('justice.gov/pardon')) return res(200, CLEMENCY);
  if (url.includes('api.open.fec.gov') && url.includes('/schedule_a/4')) { // one transaction by its id (a fec: lead)
    return res(200, { results: [{ ...fec('4999000000000001', '2024-10-10', 250000, 'ZEBRA PAC'), ...person('TESTPERSON, QUENTIN Z', 'AUSTIN', 'TX', '78701', 'ZEBRACORP INC') }] });
  }
  if (url.includes('api.open.fec.gov')) {
    const name = decodeURIComponent((url.match(/contributor_name=([^&]*)/) || [])[1] || '');
    const cycle = (url.match(/two_year_transaction_period=(\d+)/) || [])[1];
    if (cycle !== '2024') return res(200, { results: [] });
    if (name === 'TESTPERSON, QUENTIN') return res(200, { results: [
      { ...fec('4999000000000001', '2024-10-10', 250000, 'ZEBRA PAC'), ...person('TESTPERSON, QUENTIN Z', 'AUSTIN', 'TX', '78701', 'ZEBRACORP INC') },
      { ...fec('4999000000000002', '2024-09-18', 120000, 'FRIENDS OF TESTS'), ...person('TESTPERSON, QUENTIN Z.', 'AUSTN', 'TX', '78701', 'ZEBRACORP') },   // a typo in the city: the same person
      { ...fec('4999000000000003', '2024-10-10', 90000, 'STATE PARTY', { memo_code: 'X' }), ...person('TESTPERSON, QUENTIN Z', 'AUSTIN', 'TX', '78701', 'ZEBRACORP INC') }, // a memo item: left out
      { ...fec('4999000000000004', '2025-06-01', 50000, 'AFTER PAC'), ...person('TESTPERSON, QUENTIN Z', 'AUSTIN', 'TX', '78701', 'ZEBRACORP INC') },                      // after the grant
    ] });
    if (name === 'MILTON, TREVOR') return res(200, { results: [   // a person already on the Trump map, with the shape of the real records
      { ...fec('4010420251125925010', '2024-10-10', 920000, 'TRUMP 47 COMMITTEE, INC.'), ...person('MILTON, TREVOR R', 'PHEONIX', 'AZ', '85016', 'NIKOLA CORPORATION') },
      { ...fec('4111920241070334899', '2024-09-18', 750000, 'MAHA ALLIANCE'), ...person('MILTON, TREVOR R.', 'PHOENIX', 'AZ', '85016', 'SELF EMPLOYED') },
      { ...fec('4110820241067855284', '2024-09-05', 121300, 'KENNEDY VICTORY FUND 2024'), ...person('MILTON, TREVOR', 'PHOENIX', 'AZ', '85016', 'NONE') },
      { ...fec('4040220251183106010', '2024-10-10', 123900, 'REPUBLICAN NATIONAL COMMITTEE', { memo_code: 'X' }), ...person('MILTON, TREVOR R. MR.', 'PHOENIX', 'AZ', '85016', 'ENTREPRENEUR') },
    ] });
    if (name === 'DUAL, DANA') return res(200, { results: [   // two people with one name: the owner picks Washington
      { ...fec('4999000000000031', '2024-03-01', 80000, 'SEA PAC'), ...person('DUAL, DANA', 'SEATTLE', 'WA', '98101', 'DUOCORP') },
      { ...fec('4999000000000032', '2024-03-02', 40000, 'TAMPA PAC'), ...person('DUAL, DANA', 'TAMPA', 'FL', '33601', 'SELF EMPLOYED') },
    ] });
    if (name === 'FAKEMAN, ADA') return res(200, { results: [   // two people with one name
      { ...fec('4999000000000011', '2024-05-01', 60000, 'RED PAC'), ...person('FAKEMAN, ADA L', 'DENVER', 'CO', '80202', 'GREENCO') },
      { ...fec('4999000000000012', '2024-05-02', 70000, 'BLUE PAC'), ...person('FAKEMAN, ADA L', 'MIAMI', 'FL', '33101', 'SELF EMPLOYED') },
    ] });
    if (name === 'TWIN, SAM') return res(200, { results: [   // one person, but nothing independent ties the filings to the pardon
      { ...fec('4999000000000021', '2024-04-01', 30000, 'GREEN PAC'), ...person('TWIN, SAM', 'TULSA', 'OK', '74101', 'SELF EMPLOYED') },
    ] });
    return res(200, { results: [] });
  }
  if (url.startsWith('https://www.fec.gov/')) return res(200, '<html>FEC receipts</html>');
  if (url === 'https://example.test/zebracorp') return res(200, '<html><body>Quentin Testperson, founder of Zebracorp, was pardoned in March 2025.</body></html>');
  if (url === 'https://example.test/duocorp') return res(200, '<html><body>Dana Dual of Duocorp was pardoned.</body></html>');
  if (url === 'https://example.test/other') return res(200, '<html><body>Quentin Testperson opened a restaurant.</body></html>');
  return res(404, 'not found');
};
