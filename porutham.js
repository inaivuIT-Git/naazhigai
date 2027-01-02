// பத்துப் பொருத்தம்: what Tamil tradition compares between two birth stars before a wedding. No DOM in here.
// Stars count from 0 (அசுவினி), signs from 0 (மேஷம்). Where books differ, the mark is ½ and the words say so.
import { SIGNS } from './chart.js';
import { STARS } from './panchang.js';

const YES = 1, HALF = 0.5, NO = 0;
// Dividing the count by 9 would also pass 17, 22 and 27, but the usual list leaves them out.
const DINAM = [2, 4, 6, 8, 9, 11, 13, 15, 18, 20, 24, 26], DINAM_SOME = [17, 22, 27];
// Both born under one star: these eight are called good, the next eleven middling, and the other eight are avoided.
const SAME_GOOD = [3, 5, 9, 12, 15, 21, 25, 26], SAME_HALF = [0, 2, 4, 6, 7, 10, 11, 13, 16, 19, 20];

const GANAM = ['தேவ', 'மனித', 'ராட்சச'];
const ganam = (star) => Number('012101002211020202211022110'[star]);
const YONI = { horse: 'குதிரை', elephant: 'யானை', goat: 'ஆடு', snake: 'பாம்பு', dog: 'நாய்', cat: 'பூனை', rat: 'எலி', cow: 'பசு', buffalo: 'எருமை', tiger: 'புலி', deer: 'மான்', monkey: 'குரங்கு', mongoose: 'கீரி', lion: 'சிங்கம்' };
const YONIS = ['horse', 'elephant', 'goat', 'snake', 'snake', 'dog', 'cat', 'goat', 'cat', 'rat', 'rat', 'cow', 'buffalo', 'tiger',
  'buffalo', 'tiger', 'deer', 'deer', 'dog', 'monkey', 'mongoose', 'monkey', 'lion', 'horse', 'lion', 'cow', 'elephant'];
const FOES = ['cow tiger', 'elephant lion', 'horse buffalo', 'dog deer', 'snake mongoose', 'monkey goat', 'cat rat'].map((p) => p.split(' '));

const LORDS = ['செவ்வாய்', 'சுக்கிரன்', 'புதன்', 'சந்திரன்', 'சூரியன்', 'புதன்', 'சுக்கிரன்', 'செவ்வாய்', 'குரு', 'சனி', 'சனி', 'குரு'];
// How each planet looks on the others. Any not named is neutral.
const VIEW = {
  சூரியன்: { friend: ['சந்திரன்', 'செவ்வாய்', 'குரு'], foe: ['சுக்கிரன்', 'சனி'] },
  சந்திரன்: { friend: ['சூரியன்', 'புதன்'], foe: [] },
  செவ்வாய்: { friend: ['சூரியன்', 'சந்திரன்', 'குரு'], foe: ['புதன்'] },
  புதன்: { friend: ['சூரியன்', 'சுக்கிரன்'], foe: ['சந்திரன்'] },
  குரு: { friend: ['சூரியன்', 'சந்திரன்', 'செவ்வாய்'], foe: ['புதன்', 'சுக்கிரன்'] },
  சுக்கிரன்: { friend: ['புதன்', 'சனி'], foe: ['சூரியன்', 'சந்திரன்'] },
  சனி: { friend: ['புதன்', 'சுக்கிரன்'], foe: ['சூரியன்', 'சந்திரன்', 'செவ்வாய்'] },
};
const view = (a, b) => (VIEW[a].friend.includes(b) ? 1 : VIEW[a].foe.includes(b) ? -1 : 0);

// The boy's signs drawn to each sign of the girl. `some` are in only part of the lists.
const VASIYAM = [
  { all: [4, 7] }, { all: [3, 6] }, { all: [5] }, { all: [7, 8] }, { all: [6], some: [9] }, { all: [2, 11], some: [1] },
  { all: [9], some: [5] }, { all: [3], some: [5] }, { all: [11] }, { all: [0, 10] }, { some: [0, 11] }, { all: [9] },
];
const RAJJU = ['பாத', 'தொடை', 'உதர', 'கண்ட', 'சிரசு']; // foot, thigh, belly, neck, head
const rajju = (star) => [0, 1, 2, 3, 4, 3, 2, 1, 0][star % 9];
const VEDHAI = [[0, 17], [1, 16], [2, 15], [3, 14], [5, 21], [6, 20], [7, 19], [8, 18], [9, 26], [10, 25], [11, 24], [12, 23], [4, 13], [4, 22], [13, 22]];

const either = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** girl and boy: { star, sign }. Ten of { title, about, aboutEn, mark (1, ½ or 0), ta, en, main }, and their total. */
export function porutham(girl, boy) {
  const count = ((boy.star - girl.star + 27) % 27) + 1, signs = ((boy.sign - girl.sign + 12) % 12) + 1, same = count === 1;
  const nth = `பெண் நட்சத்திரத்திலிருந்து ${count}ஆவது`, nthEn = `Number ${count}, counted from her star`;
  const list = [];
  const add = (title, about, aboutEn, [mark, ta, en], main = false) => list.push({ title, about, aboutEn, mark, ta, en, main });

  add('தினம்', 'உடல்நலம், அன்றாட ஒற்றுமை', 'Health and daily harmony',
    same ? (SAME_GOOD.includes(girl.star) ? [YES, `இருவரும் ${STARS[girl.star]}: ஒரே நட்சத்திரமாக இருக்க ஏற்றது`, 'The same star, one of eight that books call good to share']
      : SAME_HALF.includes(girl.star) ? [HALF, `இருவரும் ${STARS[girl.star]}: ஒரே நட்சத்திரமாக இருக்க மத்திமம்`, 'The same star, one that books call middling to share']
        : [NO, `இருவரும் ${STARS[girl.star]}: ஒரே நட்சத்திரமாக இருக்க ஏற்றதல்ல என்பார்கள்`, 'The same star, one that books advise against sharing'])
      : DINAM_SOME.includes(count) ? [HALF, `${nth}; நூல்கள் மாறுபடுகின்றன`, `${nthEn}. Books differ on it`]
        : [DINAM.includes(count) ? YES : NO, nth, nthEn]);

  const [g, b] = [ganam(girl.star), ganam(boy.star)], both = g === b ? `இருவரும் ${GANAM[g]} கணம்` : `பெண் ${GANAM[g]} கணம், ஆண் ${GANAM[b]} கணம்`;
  add('கணம்', 'குணமும் மனநிலையும்', 'Temperament',
    g === b ? (g === 2 ? [HALF, `${both}; நூல்கள் மாறுபடுகின்றன`, 'The same group, ராட்சச. Books differ on it'] : [YES, both, 'The same group'])
      : g === 2 || b === 2 ? [NO, both, 'Different groups, one of them ராட்சச'] : [HALF, `${both}; மத்திமம்`, 'Different groups, accepted as middling']);

  add('மகேந்திரம்', 'குழந்தைகள், குடும்ப வளர்ச்சி', 'Children and a growing family', [count % 3 === 1 && count > 1 ? YES : NO, nth, nthEn]);
  add('ஸ்திரீ தீர்க்கம்', 'மனைவியின் நலமும் செழிப்பும்', 'The wife’s wellbeing and prosperity',
    [count > 13 ? YES : count > 7 ? HALF : NO, count > 13 ? `${nth}; 13-க்கு மேல்` : count > 7 ? `${nth}; 7-க்கு மேல் இருந்தால் சிலர் ஏற்கிறார்கள்` : nth,
      count > 13 ? `${nthEn}, past 13` : count > 7 ? `${nthEn}. Some accept any past 7` : `${nthEn}, which is near`]);

  const [yg, yb] = [YONIS[girl.star], YONIS[boy.star]], foes = either(FOES, yg, yb);
  add('யோனி', 'நெருக்கம், அன்பு', 'Closeness and affection', yg === yb ? [YES, `இருவருக்கும் ${YONI[yg]}`, `The same animal, ${yg}`]
    : [foes ? NO : YES, `பெண்ணுக்கு ${YONI[yg]}, ஆணுக்கு ${YONI[yb]}: ${foes ? 'பகை' : 'பகை இல்லை'}`, `Hers is the ${yg}, his the ${yb}: ${foes ? 'natural enemies' : 'not enemies'}`]);

  const sign = signs === 1 ? 'இருவருக்கும் ஒரே ராசி' : `பெண் ராசியிலிருந்து ${signs}ஆவது`, signEn = signs === 1 ? 'The same sign' : `His sign is number ${signs} from hers`;
  const split = signs === 7 && [3, 4, 9, 10].includes(girl.sign); // கடகம்–மகரம், சிம்மம்–கும்பம்
  add('ராசி', 'இரு குடும்பங்களின் உறவு, வம்ச விருத்தி', 'Ties between the families, and descendants',
    split || [3, 4, 5].includes(signs) ? [HALF, `${sign}; நூல்கள் மாறுபடுகின்றன`, `${signEn}. Books differ on it`]
      : [[2, 6, 8, 12].includes(signs) ? NO : YES, sign, signEn]);

  const [lg, lb] = [LORDS[girl.sign], LORDS[boy.sign]], views = [view(lg, lb), view(lb, lg)];
  const low = Math.min(...views), high = Math.max(...views), lords = `${lg}, ${lb}`;
  add('ராசி அதிபதி', 'எண்ண ஒற்றுமை', 'Thinking alike', lg === lb ? [YES, `இருவருக்கும் ${lg}`, 'The same ruling planet']
    : high === 1 && low >= 0 ? [YES, `${lords}: நட்பு`, 'Their ruling planets are friendly']
      : low < 0 && high < 1 ? [NO, `${lords}: பகை`, 'Their ruling planets are not friendly']
        : low < 0 ? [HALF, `${lords}: ஒருபுறம் நட்பு, மறுபுறம் பகை`, 'One ruling planet is friendly, the other is not'] : [HALF, `${lords}: சமம்`, 'Their ruling planets are neutral']);

  const draws = (a, c, k) => VASIYAM[a][k]?.includes(c), vas = `பெண் ${SIGNS[girl.sign]}, ஆண் ${SIGNS[boy.sign]}`;
  add('வசியம்', 'ஒருவர்மீது ஒருவர் ஈர்ப்பு', 'Attraction', draws(girl.sign, boy.sign, 'all') ? [YES, `${vas}: வசிய ராசி`, 'Her sign draws his']
    : draws(girl.sign, boy.sign, 'some') ? [HALF, `${vas}: சில நூல்களில் மட்டும் வசியம்`, 'In only some of the lists']
      : draws(boy.sign, girl.sign, 'all') ? [HALF, `${vas}: ஆணின் ராசிக்கு மட்டும் வசியம்`, 'His sign draws hers, but not the other way']
        : [NO, `${vas}: வசியப் பட்டியலில் இல்லை`, 'Not in the list of signs drawn to each other']);

  const [rg, rb] = [rajju(girl.star), rajju(boy.star)];
  add('ரஜ்ஜு', 'நீண்ட மணவாழ்வு', 'A long married life', rg === rb ? [NO, `இருவருக்கும் ${RAJJU[rg]} ரஜ்ஜு`, 'Both stars are in the same group']
    : [YES, `பெண் ${RAJJU[rg]} ரஜ்ஜு, ஆண் ${RAJJU[rb]} ரஜ்ஜு: வெவ்வேறு`, 'The stars are in different groups'], true);
  const hit = either(VEDHAI, girl.star, boy.star);
  add('வேதை', 'தடைகள் இல்லாமை', 'Freedom from obstacles', [hit ? NO : YES, `${STARS[girl.star]}, ${STARS[boy.star]}: ${hit ? 'ஒன்றுக்கொன்று வேதை' : 'வேதை இல்லை'}`, hit ? 'These two stars are said to oppose each other' : 'These two stars do not oppose each other'], true);

  return { list, total: list.reduce((n, p) => n + p.mark, 0) };
}
