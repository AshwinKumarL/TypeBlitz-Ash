// Everyday English words for the Typing Test, so a result reflects general typing speed.
const COMMON = `
the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an
will my one all would there their what so up out if about who get which go me when make can like time no just him
know take people into year your good some could them see other than then now look only come its over think also back
after use two how our work first well way even new want because any these give day most us great between need large
under never same last long own while still such should through old much before right mean too where move world point
small place again house number part every country found answer school study learn plant cover food four state keep
eye let thought city tree cross farm hard start might story far sea draw left late run press close night real life
few north open seem together next white children begin walk example ease paper group always music those both mark
often letter until mile river car feet care second book carry took science eat room friend began idea fish mountain
stop once base hear horse cut sure watch color face wood main enough plain girl usual young ready above ever red
list though feel talk bird soon body dog family direct pose leave song measure door product black short class wind
question happen complete ship area half rock order fire south problem piece told knew pass since top whole king
space heard best hour better during hundred five remember step early hold west ground interest reach fast listen six
table travel less morning ten simple several toward war lay against pattern slow center love person money serve
appear road map rain rule govern pull cold notice voice unit power town fine certain fly fall lead cry dark machine
note wait plan figure star box noun field rest correct able pound done beauty drive stood contain front teach week
final gave green quick develop ocean warm free minute strong special mind behind clear tail produce fact street inch
nothing course stay wheel full force blue object decide surface deep moon island foot system busy test record boat
common gold possible plane dry wonder laugh thousand ago ran check game shape hot miss brought heat snow tire bring
yes distant fill east paint language among
`.trim().split(/\s+/);

export const TEST_LEVELS = [
  { id: 'standard', name: 'Standard', detail: 'Common words, lower case' },
  { id: 'pro', name: 'Pro', detail: 'Adds capitals and punctuation' },
  { id: 'expert', name: 'Expert', detail: 'Adds numbers as well' },
];

// Returns a function that yields an endless stream of words for one test.
export function createWordStream(level = 'standard', random = Math.random) {
  const pick = items => items[Math.floor(random() * items.length)];
  let last = '';
  let sentenceLeft = 0;
  return () => {
    let word;
    do { word = pick(COMMON); } while (word === last);
    last = word;
    if (level === 'standard') return word;

    if (level === 'expert' && random() < 0.12) word = String(Math.floor(random() * (random() < 0.5 ? 100 : 2100)));
    if (sentenceLeft === 0) {
      sentenceLeft = 5 + Math.floor(random() * 7);
      word = word[0].toUpperCase() + word.slice(1);
    }
    sentenceLeft--;
    if (sentenceLeft === 0) return word + pick(['.', '.', '.', '?', '!']);
    return random() < 0.1 ? word + ',' : word;
  };
}
