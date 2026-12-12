// The sample map on the landing page. Everyone and everything in it is made up: it teaches how to read the real maps (the filter, badges, lines, off-screen pills, the details).
// It is not one of the maps in people.js, so the weekly digest, the source audit and the hook-editing file skip it. The shape of this file is described in notes/BLUEPRINT.md, section 3.
const DATA={
 repo:"https://github.com/jayblah/corruptography",
 hubShort:"Finch",
 possessive:"his", // his, her or their: "was courted through his family" (the sentence in the hub card)
 pageTitle:"Sample Map: How to Read a Corruptography Map", // the page title
 hub:"Finch",
 people:[],
 portraits:{}, // no photos: a card with no portrait shows initials
 description:"A made-up sample map that shows how to read the real ones: the filter, the badges, the lines, the pills for cards off screen, and the details.",
 updates:[
 {"date":"2026-12-12","items":["Added the sample map"]}
 ],
 edgeTypes:[["fam","Family"],["donor","Donors"],["foreign","Foreign money"],["pardon","Pardons"],["gov","In government, or placed there"]],
 sections:[["fam"],["gov"],["foreign"],["legal"],["money"]],
 govKinds:[
 {"key":"official","pill":"Government","menu":"Power","reach":"Government"},
 {"key":"contractor","pill":"Contracts","reach":"Contracts"}
 ],
 cats:{"fam":"Family","gov":"Government","money":"Money","foreign":"Foreign Money","legal":"Legal Favors","center":"Ambrose Finch"},
 nodes:{
  "Finch":{"name":"Ambrose Finch","cat":"center","sub":["Senator (made up)"],"cos":"Finch Strategies (made up)","totals":["{This map is made up.} Every person, company and gift in it is invented, to show how the real maps work.","{The sentence below is the filter.} Choose something in each blank and the cards that do not match fade away, and the count updates. On a real map the name is a menu that switches to another person's map.","The {Corruptograph} button opens every card and tie in one diagram. The search box above filters by name and by the words on a card, and the ? button explains the marks and lines."],"fund":"In this made-up example, Finch's campaign took $250,000 from Hollis Brandt in May 2023.","gov":{"kinds":["official"],"text":"A made-up senator. The Power section of a card tells what office the person holds and what it controls."},"sources":[
   {"l":"Example source: a news story, a court record or an official filing would be named here","u":"https://example.com/","s":"ok"}]},
  "Cora":{"family":true,"name":"Cora Finch","cat":"fam","role":"Daughter","sub":["Daughter of Ambrose Finch"],"hook":"Gold means family. The round badge at the foot of a card is a kind of money or power the card carries: this green coin is money. On a computer, hover over a badge to see its name.","fund":"In this made-up example, Harbor Light Capital paid Cora Finch $2,000,000 in consulting fees in March 2024, five months before her father's committee voted on a harbor bill.","cos":"Harbor Light Capital (made up)","sources":[
   {"l":"Example source: a filing that names the payer and the payee","u":"https://example.com/","s":"ok"}]},
  "Sorel":{"name":"Imani Sorel","cat":"gov","role":"Port Authority Chair","sub":["Chair, Port Authority (made up)"],"hook":"The blue columns mean a government job or contract. Tap a card to open its details: the money, the power, the companies, every connection with its date, and the sources.","gov":{"kinds":["official"],"text":"In this made-up example, Finch appointed Imani Sorel chair of the Port Authority in June 2024. The authority awards harbor contracts. A card's Power section says what the office controls."},"sources":[
   {"l":"Example source: a government record of the appointment","u":"https://example.com/","s":"ok"}]},
  "Tarek":{"name":"Prince Tarek of Vellora","cat":"foreign","role":"Foreign investor","sub":["Investor from Vellora (made up)"],"hook":"The light green globe means money from abroad. Amounts show in green and percentages in orange, so they are easy to find when you scan.","foreign":"In this made-up example, a fund run by Prince Tarek bought 49% of Harbor Light Capital in January 2024 for $40,000,000.","sources":[
   {"l":"Example source: a report on the purchase","u":"https://example.com/","s":"ok"}]},
  "Pike":{"name":"Desmond Pike","cat":"legal","role":"Pardoned executive","sub":["Former CEO, Northgate Shipping (made up)"],"hook":"The orange scales mean a favor from the law: a pardon, a dropped case or a rule eased. Sequence is not cause, so a card gives the dates and lets you judge.","pardon":"In this made-up example, Pike was convicted of fraud in 2021 and pardoned in April 2025, eleven months after Northgate Shipping gave $500,000 to a committee that backs Finch.","sources":[
   {"l":"Example source: the pardon record and the gift filing","u":"https://example.com/","s":"ok"}]},
  "Brandt":{"name":"Hollis Brandt","cat":"money","role":"Donor","sub":["Chairman, Brandt Marine (made up)"],"hook":"Every line ends in an arrow that points the way the money or favor runs. Brandt paid Finch, so the arrow points at Finch. A thick line is a close tie.","fund":"In this made-up example, Brandt gave Finch's campaign $250,000 in May 2023.","cos":"Brandt Marine (made up)","sources":[
   {"l":"Example source: a campaign finance filing","u":"https://example.com/","s":"ok"}]},
  "Kessler":{"name":"Walt Kessler","cat":"money","role":"Former campaign treasurer","sub":["Treasurer of Finch's 2022 campaign (made up)"],"hook":"A thin dashed line is a looser tie, such as a past job. A plain line with no arrow joins two people who deal with each other, like Kessler and Brandt.","fund":"In this made-up example, Kessler ran Finch's 2022 campaign accounts and later joined the board of Brandt Marine.","sources":[
   {"l":"Example source: a record of the board appointment","u":"https://example.com/","s":"ok"}]},
  "Whitfield":{"name":"Dot Whitfield","cat":"money","role":"Lobbyist","sub":["Lobbyist for Northgate Shipping (made up)"],"hook":"On a phone, press and hold a card; on a computer, hover. When a card it connects to has scrolled off screen, a pill names it at the top or bottom of the page. Tap the pill to open that card.","fund":"In this made-up example, Northgate Shipping paid Whitfield's firm $180,000 in 2024 to lobby the Port Authority.","sources":[
   {"l":"Example source: a lobbying disclosure","u":"https://example.com/","s":"ok"}]}
 },
 edges:[
  {"a":"Cora","b":"Finch","label":"Cora is Finch's daughter, and Harbor Light Capital paid her $2,000,000 in 2024.","kind":"strong","type":"fam"},
  {"a":"Finch","b":"Sorel","label":"Finch appointed Sorel chair of the Port Authority in June 2024.","kind":"normal","type":"gov"},
  {"a":"Tarek","b":"Cora","label":"Prince Tarek's fund bought 49% of Harbor Light Capital, which paid Cora, in January 2024.","kind":"normal","type":"foreign","flow":"via"},
  {"a":"Pike","b":"Finch","label":"Pike was pardoned in April 2025, eleven months after his company gave $500,000 to a committee that backs Finch.","kind":"normal","type":"pardon"},
  {"a":"Brandt","b":"Finch","label":"Brandt gave Finch's campaign $250,000 in May 2023.","kind":"strong","type":"donor","flow":"in"},
  {"a":"Kessler","b":"Finch","label":"Kessler was treasurer of Finch's 2022 campaign.","kind":"weak","type":"donor"},
  {"a":"Whitfield","b":"Finch","label":"Whitfield lobbied the Port Authority that Finch's appointee runs.","kind":"normal","type":"donor"},
  {"a":"Kessler","b":"Brandt","label":"Kessler joined the board of Brandt Marine in 2023.","kind":"plain"},
  {"a":"Whitfield","b":"Sorel","label":"Whitfield lobbied Sorel's Port Authority for Northgate Shipping in 2024.","kind":"normal"}
 ]
};

// Fill the defaults the slim records leave out, so the page sees complete nodes.
for (const [id, n] of Object.entries(DATA.nodes)) { n.id = id; n.sub ||= []; }
