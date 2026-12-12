// The tutorial: the home page (index.html). A fictional map whose cards teach how to read a real one. Everyone and everything in it is invented.
// It is not one of the maps in people.js (TUTORIAL there), so the weekly digest, the source audit and the hook-editing file skip it. The shape of this file is described in notes/BLUEPRINT.md, section 3.
//
// Text markup used only here (app.js, rich()):
//   {{a|b}}          shows a on a computer and b on a touch screen, so a card gives the instructions that fit the device
//   [[line:kind]]    draws the legend's sample of a connection line inline: strong, normal, weak or plain
//   [[badge:kind]]   draws a badge as the key shows it inline: money, gov, foreign or legal
//   terms            the names of the parts of the page (badge, card, filter...): set in the accent colour wherever the text uses them
//   blanks           the word for a blank of the sentence, set in the dashed outline the blanks have
//   bold             words set in bold
// Keep the cards in reading order: on a phone they stack in one column, in the order of `sections` and then of the nodes below.
const DATA={
 repo:"https://github.com/jayblah/corruptography",
 hubShort:"Doe",
 possessive:"his", // his, her or their: "was courted through his family" (the sentence in the hub card)
 pageTitle:"Sourced Maps of Money and Power: How to Read One", // the page title
 hub:"Doe",
 people:[],
 portraits:{}, // no photos: a card with no portrait shows initials
 terms:["small cards","small card","hub","cards","card","badges","badge","filter","sentence","connections","connection","lines","arrows","arrow","pills","pill","details","legend","group","name menu","search box","Corruptograph™"],
 blanks:["blanks","blank"],
 bold:["phones","phone","computers","computer","tablet"],
 description:"Sourced maps of the money, favors and relationships around people in power. Start with this fictional tutorial map, then open a real one.",
 updates:[
 {"date":"2026-12-12","items":["Added the tutorial as the home page"]}
 ],
 edgeTypes:[["fam","Family"],["donor","Donors"],["foreign","Foreign money"],["pardon","Pardons"],["gov","In government, or placed there"]],
 sections:[["fam"],["gov"],["money"],["foreign"],["legal"]],
 govKinds:[
 {"key":"official","pill":"Government","menu":"Power","reach":"Government"},
 {"key":"contractor","pill":"Contracts","reach":"Contracts"}
 ],
 cats:{"fam":"Family","gov":"Government","money":"Money","foreign":"Foreign Money","legal":"Legal Favors","center":"John Doe"},
 nodes:{
  "Doe":{"name":"John Doe","cat":"center","sub":["President of Corruptopia"],"cos":"Doe Strategies (fictional)","totals":["{This page is a tutorial.} The people here are fictional. The sentence below is the filter: choose something in each blank to see which cards match.","Read the small cards in order. Each teaches you something.","The Corruptograph™ button opens every card and connection in one diagram. The search box above filters by name and by any word on a card."],"fund":"In this fictional example, Doe's campaign took $250,000 from Hollis Brandt in May 2023.","gov":{"kinds":["official"],"text":"The fictional President of Corruptopia. The Power section of a card tells what office the person holds and what it controls."},"sources":[
   {"l":"Example source: a news story, a court record or an official filing would be named here","u":"https://example.com/","s":"ok"}]},
  "Jane":{"family":true,"name":"Jane Doe","cat":"fam","role":"Daughter","sub":["Daughter of John Doe"],"hook":"Each small card is one person tied to John Doe. The tab above this one names its group: Family. The text under a name says how the person is tied to Doe.","fund":"In this fictional example, Harbor Light Capital paid Jane Doe $2,000,000 in consulting fees in March 2024, five months before her father signed a harbor bill.","cos":"Harbor Light Capital (fictional)","sources":[
   {"l":"Example source: a filing that names the payer and the payee","u":"https://example.com/","s":"ok"}]},
  "Jack":{"family":true,"name":"Jack Doe","cat":"fam","role":"Son","sub":["Son of John Doe"],"hook":"A badge at the foot of a card names a kind of money or power. This card's badge is [[badge:money]]. {{Hover over a badge to see its name|Open the legend, the ? button, to see every badge}}.","fund":"In this fictional example, Jack Doe's firm received a $75,000 consulting contract from Brandt Marine in 2023.","cos":"Doe & Doe Advisers (fictional)","sources":[
   {"l":"Example source: a contract record","u":"https://example.com/","s":"ok"}]},
  "Sorel":{"name":"Imani Sorel","cat":"gov","role":"Port Authority Chair","sub":["Chair, Port Authority (fictional)"],"hook":"This card's badge [[badge:gov]] marks a post or a contract. {{Click|Tap}} a card to open its details: the money, the power, the companies, every connection with its date, and the sources.","gov":{"kinds":["official"],"text":"In this fictional example, Doe appointed Imani Sorel chair of the Port Authority in June 2024. The authority awards harbor contracts. A card's Power section says what the office controls."},"sources":[
   {"l":"Example source: a government record of the appointment","u":"https://example.com/","s":"ok"}]},
  "Brandt":{"name":"Hollis Brandt","cat":"money","role":"Donor","sub":["Chairman, Brandt Marine (fictional)"],"hook":"A line joins this card to John Doe, and its arrow [[line:normal]] points the way the money runs: Brandt paid Doe, so it points at Doe. A thick line [[line:strong]] is a close tie. {{Hover over|Press and hold}} this card to draw its lines.","fund":"In this fictional example, Brandt gave Doe's campaign $250,000 in May 2023.","gov":{"kinds":["contractor"],"text":"In this fictional example, Brandt Marine won a $12,000,000 harbor dredging contract from the Port Authority in October 2024."},"cos":"Brandt Marine (fictional)","sources":[
   {"l":"Example source: a campaign finance filing","u":"https://example.com/","s":"ok"}]},
  "Kessler":{"name":"Walt Kessler","cat":"money","role":"Former Campaign Treasurer","sub":["Treasurer of Doe's 2022 campaign (fictional)"],"hook":"A thin dashed line [[line:weak]] is a looser tie, such as a past job. A plain line [[line:plain]] has no arrow: it joins two people who deal with each other, like Kessler and Brandt.","fund":"In this fictional example, Kessler ran Doe's 2022 campaign accounts and later joined the board of Brandt Marine.","sources":[
   {"l":"Example source: a record of the board appointment","u":"https://example.com/","s":"ok"}]},
  "Tarek":{"name":"Prince Tarek of Vellora","cat":"foreign","role":"Foreign Investor","sub":["Investor from Vellora (fictional)"],"hook":"This card's badge [[badge:foreign]] means money from abroad. Amounts show in green and percentages in orange, so they are easy to find.","foreign":"In this fictional example, a fund run by Prince Tarek bought 49% of Harbor Light Capital in January 2024 for $40,000,000.","sources":[
   {"l":"Example source: a report on the purchase","u":"https://example.com/","s":"ok"}]},
  "Pike":{"name":"Desmond Pike","cat":"legal","role":"Pardoned Executive","sub":["Former CEO, Northgate Shipping (fictional)"],"hook":"This card's badge [[badge:legal]] means a favor from the law, such as a pardon or a dropped case.","pardon":"In this fictional example, Pike was convicted of fraud in 2021 and pardoned in April 2025, eleven months after Northgate Shipping gave $500,000 to a committee that backs Doe.","sources":[
   {"l":"Example source: the pardon record and the gift filing","u":"https://example.com/","s":"ok"}]},
  "Whitfield":{"name":"Dot Whitfield","cat":"legal","role":"Lobbyist","sub":["Lobbyist for Northgate Shipping (fictional)"],"hook":"{{Hover over|Press and hold}} a card when its connections have scrolled off screen, and pills at the top or bottom of the page name them, with arrows for the way each tie runs. {{Click|Tap}} a pill to open that card.","relief":"In this fictional example, the Port Authority eased a dock rule for Northgate Shipping in September 2024, after Whitfield's firm lobbied it for $180,000.","sources":[
   {"l":"Example source: a lobbying disclosure and the rule change","u":"https://example.com/","s":"ok"}]}
 },
 edges:[
  {"a":"Jane","b":"Doe","label":"Jane is Doe's daughter, and Harbor Light Capital paid her $2,000,000 in 2024.","kind":"strong","type":"fam"},
  {"a":"Jack","b":"Doe","label":"Jack is Doe's son, and Brandt Marine hired his firm in 2023.","kind":"strong","type":"fam"},
  {"a":"Doe","b":"Sorel","label":"Doe appointed Sorel chair of the Port Authority in June 2024.","kind":"normal","type":"gov"},
  {"a":"Brandt","b":"Doe","label":"Brandt gave Doe's campaign $250,000 in May 2023.","kind":"strong","type":"donor","flow":"in"},
  {"a":"Kessler","b":"Doe","label":"Kessler was treasurer of Doe's 2022 campaign.","kind":"weak","type":"donor"},
  {"a":"Tarek","b":"Jane","label":"Prince Tarek's fund bought 49% of Harbor Light Capital, which paid Jane, in January 2024.","kind":"normal","type":"foreign","flow":"via"},
  {"a":"Pike","b":"Doe","label":"Pike was pardoned in April 2025, eleven months after his company gave $500,000 to a committee that backs Doe.","kind":"normal","type":"pardon"},
  {"a":"Whitfield","b":"Doe","label":"Whitfield lobbied the Port Authority that Doe's appointee runs.","kind":"normal","type":"donor"},
  {"a":"Kessler","b":"Brandt","label":"Kessler joined the board of Brandt Marine in 2023.","kind":"plain"},
  {"a":"Brandt","b":"Sorel","label":"Brandt Marine won a $12,000,000 dredging contract from Sorel's Port Authority in October 2024.","kind":"normal"},
  {"a":"Brandt","b":"Jack","label":"Brandt Marine hired Jack's firm for $75,000 in 2023.","kind":"normal"},
  {"a":"Whitfield","b":"Sorel","label":"Whitfield lobbied Sorel's Port Authority for Northgate Shipping in 2024.","kind":"normal"}
 ]
};

// Fill the defaults the slim records leave out, so the page sees complete nodes.
for (const [id, n] of Object.entries(DATA.nodes)) { n.id = id; n.sub ||= []; }
