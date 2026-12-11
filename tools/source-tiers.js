// How each site we cite is classed, for the source audit and the audit trail (sources-log.js).
// A source's tier comes from the outlet, not the story. Tier 10 is not allowed as a source at all: an aggregator rewrites or republishes other
// outlets, so cite the original (or the primary record behind it). check.js fails on any source from a tier 10 site.
const T = {
  GOV: '1 Official record',
  NEWS: '2 News organisation',
  INV: '3 Investigative, fact-check or specialist news',
  TRADE: '4 Trade or industry press',
  ADV: '5 Advocacy, watchdog or opinion-led',
  ORG: '6 Organisation or company own page',
  WIKI: '7 Wikipedia (tertiary)',
  SYN: '8 Syndication copy (check the original)',
  REVIEW: '9 Needs your review',
  AGG: '10 Aggregator (not allowed as a source)',
};
// domain suffix -> [tier, outlet, note]
const D = {};
const add = (tier, list) => list.forEach(([dom, name, note = '']) => { D[dom] = [tier, name, note]; });

add(T.GOV, [
  ['justice.gov', 'US Justice Department', ''], ['fec.gov', 'Federal Election Commission', ''], ['docquery.fec.gov', 'Federal Election Commission', ''],
  ['sec.gov', 'Securities and Exchange Commission', ''], ['usaspending.gov', 'USAspending.gov', ''], ['congress.gov', 'Congress.gov / CRS', ''],
  ['presidency.ucsb.edu', 'American Presidency Project (statements archive)', ''], ['nysd.uscourts.gov', 'US District Court, SDNY', ''],
  ['docs.justia.com', 'Court filing (Justia)', ''], ['banking.senate.gov', 'US Senate committee', ''], ['finance.senate.gov', 'US Senate committee', ''],
  ['warren.senate.gov', 'Sen. Warren (official site)', 'A senator\'s own letters and releases. Official, but one member\'s position.'],
  ['merkley.senate.gov', 'Sen. Merkley (official site)', 'A senator\'s own letters and releases.'], ['blumenthal.senate.gov', 'Sen. Blumenthal (official site)', 'A senator\'s own letters and releases.'],
  ['warner.senate.gov', 'Sen. Warner (official site)', 'A senator\'s own letters and releases.'],
  ['chinaselectcommittee.house.gov', 'House Select Committee on the CCP', 'The committee\'s own releases (majority staff). Official, attributed on the cards.'],
  ['democrats-judiciary.house.gov', 'House Judiciary Committee Democrats', 'Minority-party committee staff. A real record of the letters, but partisan. Attributed on the cards.'],
  ['oversightdemocrats.house.gov', 'House Oversight Committee Democrats', 'Minority-party committee staff. A real record of the letters, but partisan.'],
  ['democrats-foreignaffairs.house.gov', 'House Foreign Affairs Committee Democrats', 'Minority-party committee staff.'],
  ['huffman.house.gov', 'Rep. Huffman (official site)', 'One member\'s release.'],
  ['cphpost.dk', 'Copenhagen Post', ''],
]);
D['cphpost.dk'] = [T.NEWS, 'Copenhagen Post', 'Small English-language Danish paper.'];

add(T.NEWS, [
  ['reuters.com', 'Reuters'], ['nytimes.com', 'The New York Times'], ['wsj.com', 'The Wall Street Journal'], ['washingtonpost.com', 'The Washington Post'],
  ['bloomberg.com', 'Bloomberg'], ['cnn.com', 'CNN'], ['nbcnews.com', 'NBC News'], ['msnbc.com', 'MSNBC'], ['ms.now', 'MS NOW (formerly MSNBC)', 'Opinion pieces carry a view; check each.'],
  ['cbsnews.com', 'CBS News'], ['abcnews.com', 'ABC News'], ['goodmorningamerica.com', 'ABC News (Good Morning America)'], ['npr.org', 'NPR'], ['text.npr.org', 'NPR'], ['kpbs.org', 'KPBS (NPR member station)'],
  ['wbez.org', 'WBEZ (NPR member station)'], ['opb.org', 'OPB (NPR/PBS member)'], ['pbs.org', 'PBS'], ['bbc.com', 'BBC'], ['aljazeera.com', 'Al Jazeera', 'State-funded (Qatar). Reliable on facts; check anything about Qatar.'],
  ['cnbc.com', 'CNBC'], ['fortune.com', 'Fortune'], ['axios.com', 'Axios'], ['politico.com', 'Politico'], ['thehill.com', 'The Hill'], ['theatlantic.com', 'The Atlantic'],
  ['newyorker.com', 'The New Yorker'], ['time.com', 'Time'], ['usatoday.com', 'USA Today'], ['bostonglobe.com', 'The Boston Globe'], ['seattletimes.com', 'The Seattle Times'],
  ['theglobeandmail.com', 'The Globe and Mail'], ['irishtimes.com', 'The Irish Times'], ['businessinsider.com', 'Business Insider'], ['theverge.com', 'The Verge'],
  ['wired.com', 'Wired'], ['techcrunch.com', 'TechCrunch'], ['variety.com', 'Variety'], ['hollywoodreporter.com', 'The Hollywood Reporter'], ['rollingstone.com', 'Rolling Stone'],
  ['vanityfair.com', 'Vanity Fair'], ['france24.com', 'France 24'], ['cbc.ca', 'CBC'], ['globalnews.ca', 'Global News (Canada)'], ['jpost.com', 'The Jerusalem Post'],
  ['timesofisrael.com', 'The Times of Israel'], ['jta.org', 'Jewish Telegraphic Agency'], ['forbes.com', 'Forbes', 'Mixed: staff reporting and unvetted contributor posts. Check the byline of each.'],
  ['newsweek.com', 'Newsweek', 'Mixed quality; much of it aggregates. Prefer the original.'], ['chicago.suntimes.com', 'Chicago Sun-Times'], ['ksat.com', 'KSAT (San Antonio TV)'],
  ['wbir.com', 'WBIR (Knoxville TV)'], ['kesq.com', 'KESQ (Palm Springs TV)'], ['kunc.org', 'KUNC (NPR member station)'], ['kunr.org', 'KUNR (NPR member station)'], ['wmra.org', 'WMRA (NPR member station)'],
  ['deseret.com', 'Deseret News'], ['buffalonews.com', 'The Buffalo News'], ['detroitnews.com', 'The Detroit News'], ['union-bulletin.com', 'Walla Walla Union-Bulletin'], ['laist.com', 'LAist (public radio)'],
  ['kqed.org', 'KQED (public media)'], ['claimsjournal.com', 'Claims Journal (carries the AP)', 'Used for an AP story.'], ['buzzfeednews.com', 'BuzzFeed News (closed 2023)'],
  ['bylinetimes.com', 'Byline Times', 'UK investigative outlet with a clear editorial line.'], ['meduza.io', 'Meduza'], ['legrandcontinent.eu', 'Le Grand Continent'], ['notesfrompoland.com', 'Notes from Poland'],
  ['arabnews.pk', 'Arab News Pakistan', 'Saudi-owned; check anything about Saudi Arabia.'], ['asiatimes.com', 'Asia Times'], ['middleeasteye.net', 'Middle East Eye', 'Editorial line on the region; check each.'],
  ['cnbc.com', 'CNBC'],
]);

add(T.INV, [
  ['donation.watch', 'Donation Watch', "Campaign-finance database built on FEC filings. Ruled reputable by the owner (2026-12-09) and the first place to look for a political gift; it is a database, not an aggregator of outlets. Our bot gets 403, so it is flagged blocked. Cite the FEC record alongside it."],
  ['propublica.org', 'ProPublica', 'Nonprofit investigative newsroom.'], ['projects.propublica.org', 'ProPublica (DOGE tracker)', 'Nonprofit investigative newsroom.'],
  ['factcheck.org', 'FactCheck.org'], ['politifact.com', 'PolitiFact'], ['snopes.com', 'Snopes'], ['lawfaremedia.org', 'Lawfare', 'Legal analysis; analysis pieces carry a view.'],
  ['justsecurity.org', 'Just Security', 'Legal analysis; analysis pieces carry a view.'], ['courthousenews.com', 'Courthouse News Service'], ['spotlightpa.org', 'Spotlight PA'],
  ['tennesseelookout.com', 'Tennessee Lookout (States Newsroom)'], ['nashvillebanner.com', 'The Nashville Banner'], ['philanthropy.com', 'The Chronicle of Philanthropy'], ['statnews.com', 'STAT'],
  ['cyberscoop.com', 'CyberScoop'], ['cybersecuritydive.com', 'Cybersecurity Dive'], ['nextgov.com', 'Nextgov/FCW'], ['fedscoop.com', 'FedScoop'], ['breakingdefense.com', 'Breaking Defense'],
  ['insidedefense.com', 'Inside Defense'], ['govciomedia.com', 'GovCIO Media'], ['news.bgov.com', 'Bloomberg Government'], ['executivegov.com', 'ExecutiveGov'], ['bankingdive.com', 'Banking Dive'],
  ['technologyreview.com', 'MIT Technology Review'], ['techpolicy.press', 'Tech Policy Press', 'Nonprofit outlet; used here for a hearing transcript.'], ['theconversation.com', 'The Conversation', 'Academic authors; signed pieces.'],
  ['aip.org', 'American Institute of Physics (FYI)'], ['themarkup.org', 'The Markup'], ['platformer.news', 'Platformer', 'Independent newsletter by a veteran tech reporter.'],
  // Moved up from advocacy and trade press on 2026-12-10 (the owner's decision after the purge dry run): newsrooms that do their own reporting in a field. Tier 3 already holds CyberScoop, STAT and Breaking Defense.
  ['motherjones.com', 'Mother Jones', 'Reporting magazine with a progressive line; does original investigations.'], ['theintercept.com', 'The Intercept', 'Investigative outlet with a progressive line.'],
  ['talkingpointsmemo.com', 'Talking Points Memo', 'Progressive outlet with original reporting.'],
  ['coindesk.com', 'CoinDesk', 'Crypto news desk with its own reporting.'], ['theblock.co', 'The Block', 'Crypto news desk with its own reporting.'], ['decrypt.co', 'Decrypt', 'Crypto news desk with its own reporting.'],
  ['dlnews.com', 'DL News', 'Crypto and finance news desk with its own reporting.'],
  ['deadline.com', 'Deadline', 'Entertainment business news (Penske Media); breaks deal and merger stories.'], ['thewrap.com', 'TheWrap', 'Entertainment business news with its own reporting.'],
  ['sportico.com', 'Sportico', 'Sports business news (Penske Media).'], ['therealdeal.com', 'The Real Deal', 'Real estate news with its own reporting.'],
]);

add(T.TRADE, [
  ['cointelegraph.com', 'Cointelegraph', 'Crypto trade press; promotional pieces exist.'],
  ['cryptobriefing.com', 'Crypto Briefing', 'Crypto trade press; lower tier.'], ['beincrypto.com', 'BeInCrypto', 'Crypto trade press; lower tier.'], ['bitcoinist.com', 'Bitcoinist', 'Crypto trade press; lower tier.'],
  ['cryptotimes.io', 'The Crypto Times', 'Crypto trade press; lower tier.'], ['news.bitcoin.com', 'Bitcoin.com News', 'Crypto trade press; owned by Roger Ver\'s former company.'], ['crypto.news', 'Crypto.news', 'Lower tier.'],
  ['coininsider.org', 'CoinInsider', 'Lower tier.'], ['fintechweekly.com', 'FinTech Weekly'], ['benzinga.com', 'Benzinga', 'Market news aggregator; prefer the original report.'],
  ['bisnow.com', 'Bisnow'], ['dealroom.co', 'Dealroom', 'Deals data and news.'], ['pitchbook.com', 'PitchBook'],
  ['investmentnews.com', 'InvestmentNews'], ['pionline.com', 'Pensions & Investments'], ['calcalistech.com', 'Calcalist / CTech'], ['technode.global', 'TechNode Global'], ['theregister.com', 'The Register'],
  ['fastcompany.com', 'Fast Company'], ['athletechnews.com', 'Athletech News'], ['publishersweekly.com', 'Publishers Weekly'], ['kirkusreviews.com', 'Kirkus Reviews'], ['stocktitan.net', 'Stock Titan', 'Aggregates SEC filings; check the filing itself.'],
  ['hoteliermiddleeast.com', 'Hotelier Middle East'], ['tribalbusinessnews.com', 'Tribal Business News'], ['connectingregion.com', 'Connecting Region'], ['sfstandard.com', 'The San Francisco Standard'],
  ['unusualwhales.com', 'Unusual Whales', 'Market data site; the cited item is a CNN relay. Check the original.'],
]);
D['unusualwhales.com'] = [T.SYN, 'Unusual Whales (relaying CNN)', 'Cites the CNN report. Prefer the CNN link.'];

add(T.ADV, [
  ['citizensforethics.org', 'CREW (Citizens for Responsibility and Ethics in Washington)', 'Nonpartisan-branded ethics watchdog. Documents its findings; one-sided by mission. On your approved list.'],
  ['campaignlegal.org', 'Campaign Legal Center', 'Nonpartisan-branded campaign-finance watchdog. One-sided by mission.'], ['citizen.org', 'Public Citizen', 'Progressive advocacy group; its data work is sourced to USAspending.'],
  ['therevolvingdoorproject.org', 'Revolving Door Project', 'Progressive watchdog.'], ['democracynow.org', 'Democracy Now!', 'Independent progressive news program. Original interviews and reporting, with a clear editorial line. On your approved list.'],
  
  ['commondreams.org', 'Common Dreams', 'Progressive advocacy site that mostly republishes; prefer the original.'], ['jacobin.com', 'Jacobin', 'Socialist magazine; opinion-led.'],
  ['thedailybeast.com', 'The Daily Beast', 'Mixed reporting and opinion.'], ['huffpost.com', 'HuffPost', 'Mixed reporting and opinion.'], 
  ['thebulwark.com', 'The Bulwark', 'Anti-Trump conservative outlet; opinion-led.'], ['newrepublic.com', 'The New Republic', 'Opinion magazine.'], ['foxnews.com', 'Fox News', 'Conservative; news desk and opinion differ. Used for reporting on events.'],
  ['washingtontimes.com', 'The Washington Times', 'Conservative paper; news desk reliable on events.'], ['townhall.com', 'Townhall', 'Conservative opinion site.'], ['christianitytoday.com', 'Christianity Today'], ['ncronline.org', 'National Catholic Reporter'],
  ['interfaithamerica.org', 'Interfaith America'], ['reason.com', 'Reason', 'Libertarian magazine.'], ['cato-unbound.org', 'Cato Unbound', 'Think-tank essays.'], ['mercatus.org', 'Mercatus Center', 'Think tank.'],
  ['americanaffairsjournal.org', 'American Affairs', 'Journal with a policy line.'], ['palladiummag.com', 'Palladium', 'Policy magazine with a line.'], ['marginalrevolution.com', 'Marginal Revolution', 'Economists\' blog.'],
  ['nybooks.com', 'The New York Review of Books', 'Review essays.'], ['freakonomics.com', 'Freakonomics', 'Podcast.'], ['airmail.news', 'Airmail', 'Newsletter.'], ['riabiz.com', 'RIABiz', 'Trade publication for advisers.'],
]);
D['riabiz.com'] = [T.TRADE, 'RIABiz', 'Trade publication for financial advisers.'];
D['airmail.news'] = [T.TRADE, 'Airmail', 'Weekly magazine.'];

add(T.ORG, [
  ['trump.com', 'The Trump Organization', 'Its own press page.'], ['ea.com', 'Electronic Arts', 'Its own announcement.'], ['a16z.com', 'Andreessen Horowitz', 'Its own page.'], ['foundersfund.com', 'Founders Fund', 'Its own page.'],
  ['vulcanelements.com', 'Vulcan Elements', 'Its own page.'], ['pronomos.vc', 'Pronomos Capital', 'Its own page.'], ['prospera.co', 'Próspera', 'Its own page.'], ['seasteading.org', 'Seasteading Institute', 'Its own page.'],
  ['ziadelchaar.com', 'Ziad El Chaar (personal site)', 'Its own page.'], ['prnewswire.com', 'PR Newswire', 'A company press release.'], ['businesswire.com', 'Business Wire', 'A company press release.'], ['qia.qa', 'Qatar Investment Authority', 'Its own page.'],
  ['blog.garrytan.com', 'Garry Tan (personal blog)', 'His own words.'], ['johnchandlerburnham.com', 'John Chandler Burnham (personal site)', 'Personal site.'],
]);

add(T.SYN, [['yahoo.com', 'Yahoo News (syndicated)', ''], ['finance.yahoo.com', 'Yahoo Finance (syndicated)', ''], ['ca.finance.yahoo.com', 'Yahoo Finance Canada (syndicated)', ''], ['uk.news.yahoo.com', 'Yahoo UK (syndicated)', ''],
  ['news.yahoo.com', 'Yahoo News (syndicated)', ''], ['ca.style.yahoo.com', 'Yahoo Style (syndicated)', ''], ['aol.com', 'AOL (syndicated)', ''], ['ca.billboard.com', 'Billboard', 'Music trade magazine with original reporting.'],
  ['en.wikipedia.org', 'Wikipedia', '']]);
D['ca.billboard.com'] = [T.TRADE, 'Billboard', 'Music trade magazine with original reporting.'];
D['en.wikipedia.org'] = [T.WIKI, 'Wikipedia', 'Used to point at a page and at the sources it cites. The card should also cite Wikipedia\'s own source for any claim about a living person.'];

add(T.REVIEW, [
  ['x.com', 'X (social post)', 'A social post. Fine only for a person\'s own words (it is the primary record of what they said).'], ['youtube.com', 'YouTube (video)', 'A video. Fine only as the primary record of what was said.'],
  ['podcasts.apple.com', 'Apple Podcasts', 'A podcast episode. Fine only as the primary record of what was said.'], ['medium.com', 'Medium (blog)', 'A blog platform. Not acceptable alone.'],
  ['geopolitika.ru', 'Geopolitika.ru', 'Russian site tied to a political ideologue. Used as the record of his own writing.'], ['shekhovtsov.substack.com', 'Substack newsletter (Shekhovtsov)', 'A researcher\'s newsletter. Not acceptable alone.'],
  ['ibtimes.co.uk', 'International Business Times UK', 'Mixed quality; often rewrites other outlets. Prefer the original.'], ['econotimes.com', 'EconoTimes', 'Aggregator that rewrites wire stories. Prefer the original.'],
]);

D['qz.com'] = [T.NEWS, 'Quartz', 'Business news site.'];
D['yourstory.com'] = [T.TRADE, 'YourStory', 'Indian startup news site.'];
D['prasad.dyson.cornell.edu'] = [T.ORG, 'Cornell University (faculty page)', 'An academic\'s own page.'];
D['documentcloud.org'] = [T.ORG, 'DocumentCloud (document host)', 'Hosts a primary document (a brochure). Check who uploaded it.'];
D['newstracs.com'] = [T.REVIEW, 'NewsTRACS', 'Publisher unclear to me; it is a research roundup, not a newsroom. Please check.'];

// Sites the owner has ruled aggregators (2026-12-06 and later). Add a site here and move its entry out of the tiers above.
const AGGREGATORS = [
  ['ibtimes.co.uk', 'International Business Times UK', 'Aggregator. Cite the outlet or record it rewrites.'], ['econotimes.com', 'EconoTimes', 'Aggregator. Cite the outlet it rewrites.'],
  ['news.bitcoin.com', 'Bitcoin.com News', 'Aggregator.'], ['cryptobriefing.com', 'Crypto Briefing', 'Aggregator.'], ['beincrypto.com', 'BeInCrypto', 'Aggregator.'], ['bitcoinist.com', 'Bitcoinist', 'Aggregator.'],
  ['cryptotimes.io', 'The Crypto Times', 'Aggregator.'], ['crypto.news', 'Crypto.news', 'Aggregator.'], ['coininsider.org', 'CoinInsider', 'Aggregator.'], ['benzinga.com', 'Benzinga', 'Aggregator of market news.'],
  ['stocktitan.net', 'Stock Titan', 'Aggregator of filings and press releases. Cite the filing or the company\'s own release.'], ['unusualwhales.com', 'Unusual Whales', 'Aggregator. Cite the outlet it relays.'],
  ['fintechweekly.com', 'FinTech Weekly', 'Aggregator.'], ['commondreams.org', 'Common Dreams', 'Republisher. Cite the outlet or group it republishes.'],
  ['whatthefuckjusthappenedtoday.com', 'What the F*** Just Happened Today', "Aggregator (ruled 2026-12-08, the owner's exception, as for Heather Cox Richardson): a daily list of the day's news that links high-tier reporting. A good place to find stories, but cite the outlet or record it links, never the site."],
  ['heathercoxrichardson.substack.com', 'Heather Cox Richardson (Letters from an American)', 'Aggregator (ruled 2026-12-07): a commentary newsletter that gathers other outlets\' reporting. A good place to find stories, but cite the outlet or record she links, never the newsletter.'],
];
AGGREGATORS.forEach(([dom, name, note]) => { D[dom] = [T.AGG, name, note]; });

D['sanjuandailystar.com'] = [T.SYN, 'San Juan Daily Star (carrying the New York Times)', 'A syndicated copy of a New York Times story, with its byline. Prefer nytimes.com when it opens.'];
D['adn.com'] = [T.SYN, 'Anchorage Daily News (carrying the Washington Post)', 'A copy of a Washington Post story, with its byline. Prefer washingtonpost.com when it opens.'];
D['staradvertiser.com'] = [T.SYN, 'Honolulu Star-Advertiser (carrying Reuters)', 'A copy of a Reuters story, with its byline. Prefer reuters.com when it opens.'];
D['whbl.com'] = [T.SYN, 'WHBL (radio site carrying the Reuters wire)', 'A copy of a Reuters story. Prefer reuters.com when it opens.'];
D['investing.com'] = [T.SYN, 'Investing.com (carrying the Reuters wire)', 'A copy of a wire story.'];
D['globenewswire.com'] = [T.ORG, 'GlobeNewswire (company press release)', "A company's own release."];
D['blog.newlimit.com'] = [T.ORG, 'NewLimit (company blog)', "The company's own announcement."];
D['cryptoinamerica.com'] = [T.REVIEW, 'Crypto In America (Substack newsletter by journalist Eleanor Terrett)', "A reporter's own newsletter with original reporting (the White House confirmed to it). Not a newsroom, so I flag it for you."];
D['democracydefendersfund.org'] = [T.ADV, 'Democracy Defenders Fund', 'A litigant: it files cases against the administration on corruption and ethics. Cite its own filings (a complaint, a memo) as the record of what it alleged, and the court record or the outlet for any fact.'];
D['independent.co.uk'] = [T.NEWS, 'The Independent', 'UK national newspaper.'];
D['nypost.com'] = [T.NEWS, 'New York Post', 'A tabloid with a conservative line; news desk reporting.'];
D['gvwire.com'] = [T.SYN, 'GV Wire (carrying a New York Times article)', 'A local site carrying the Times article with its byline. Prefer nytimes.com if it opens.'];
const host = u => { try { return new URL(u).hostname.replace(/^www\./, '').replace(/^edition\./, '').replace(/^m\./, ''); } catch { return '?'; } };
const lookup = h => D[h] || D[h.split('.').slice(-2).join('.')] || null;
const tierOf = u => { const h = host(u), info = lookup(h); return { domain: h, tier: info ? info[0] : T.REVIEW, outlet: info ? info[1] : h + ' (not classified)', note: info ? info[2] : 'Not yet classified. Please review.' }; };
const OK_TIERS = new Set([T.GOV, T.NEWS, T.INV]);

// every site that has been classed, for the audit: [domain, tier, outlet, note]
const classed = () => Object.entries(D).map(([dom, [tier, outlet, note]]) => [dom, tier, outlet, note]);

module.exports = { T, tierOf, OK_TIERS, classed };
